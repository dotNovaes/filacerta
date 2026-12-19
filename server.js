const express = require("express");
const path = require("path");
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");

const PROD = process.env.NODE_ENV === "production";
const PORT = process.env.PORT || 3000; // o Render define PORT
if (!process.env.DATABASE_URL) { console.error("Defina DATABASE_URL (string de conexão do Neon)."); process.exit(1); }
const JWT_SECRET = process.env.JWT_SECRET || (PROD ? null : "dev-secret");
if (!JWT_SECRET) { console.error("Defina JWT_SECRET."); process.exit(1); }

// Neon exige SSL. Pool pequeno + timeout alto por causa do "cold start" do Neon.
const local = /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL);
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: local ? false : { rejectUnauthorized: true },
  max: 5, idleTimeoutMillis: 30000, connectionTimeoutMillis: 15000,
});
pool.on("error", (e) => console.error("Erro no pool (conexão ociosa derrubada):", e.message));

const int = (v) => (Number.isFinite(+v) ? Math.trunc(+v) : 0);
const num = (v) => (Number.isFinite(+v) ? +v : 0);
const str = (v) => String(v ?? "").slice(0, 2000);
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error(e); res.status(500).json({ error: "Erro interno" }); });

const app = express();
app.set("trust proxy", 1); // atrás do proxy do Render (necessário para cookie secure)
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());

app.get("/healthz", (_, res) => res.send("ok"));

app.post("/api/login", wrap(async (req, res) => {
  const { username, password } = req.body || {};
  const r = await pool.query("select id, password_hash from users where username = $1", [str(username)]);
  const u = r.rows[0];
  if (!u || !(await bcrypt.compare(str(password), u.password_hash)))
    return res.status(401).json({ error: "Usuário ou senha inválidos" });
  const token = jwt.sign({ uid: u.id }, JWT_SECRET, { expiresIn: "12h" });
  res.cookie("fc_token", token, { httpOnly: true, sameSite: "lax", secure: PROD, maxAge: 12 * 3600 * 1000 });
  res.json({ ok: true });
}));

app.post("/api/logout", (_, res) => { res.clearCookie("fc_token"); res.json({ ok: true }); });

function auth(req, res, next) {
  try { req.uid = jwt.verify(req.cookies.fc_token, JWT_SECRET).uid; next(); }
  catch { res.status(401).json({ error: "Não autenticado" }); }
}

app.get("/api/state", auth, wrap(async (req, res) => {
  const u = req.uid;
  const [s, c, m, o, i] = await Promise.all([
    pool.query("select cur, si, seq from app_state where user_id=$1", [u]),
    pool.query("select id, name, since::float8 as since, done, from_idx from chats where user_id=$1 order by pos", [u]),
    pool.query("select chat_id, text, me from messages where user_id=$1 order by chat_id, pos", [u]),
    pool.query("select id, n, chat_id, cli, addr, pay, troco::float8 as troco, total::float8 as total, st, told, dirty, at_time, end_time, from_idx from orders where user_id=$1 order by n", [u]),
    pool.query("select oi.order_id, oi.name, oi.price::float8 as price, oi.q, oi.ob from order_items oi join orders o on o.id=oi.order_id where o.user_id=$1 order by oi.order_id, oi.pos", [u]),
  ]);
  const st = s.rows[0] || { cur: null, si: 0, seq: 1 };
  const msgs = {}; m.rows.forEach((r) => (msgs[r.chat_id] ||= []).push({ t: r.text, me: r.me }));
  const items = {}; i.rows.forEach((r) => (items[r.order_id] ||= []).push({ name: r.name, price: r.price, q: r.q, ob: r.ob || "" }));
  res.json({
    cur: st.cur == null ? null : Number(st.cur), si: st.si, seq: st.seq,
    chats: c.rows.map((r) => ({ id: Number(r.id), n: r.name, ms: msgs[r.id] || [], since: r.since, done: r.done, from: r.from_idx })),
    orders: o.rows.map((r) => {
      const it = items[r.id] || [];
      const x = { n: r.n, cid: Number(r.chat_id), cli: r.cli, items: it, obs: it.filter((a) => a.ob).map((a) => a.ob),
        addr: r.addr || "", pay: r.pay, troco: r.troco, total: r.total, st: r.st, told: r.told, dirty: r.dirty, at: r.at_time, from: r.from_idx };
      if (r.end_time) x.end = r.end_time;
      return x;
    }),
  });
}));

// Salva o estado inteiro do usuário numa transação (adequado para o protótipo).
app.put("/api/state", auth, wrap(async (req, res) => {
  const u = req.uid, b = req.body || {};
  const chats = Array.isArray(b.chats) ? b.chats : [], orders = Array.isArray(b.orders) ? b.orders : [];
  const cl = await pool.connect();
  try {
    await cl.query("begin");
    await cl.query("delete from orders where user_id=$1", [u]);
    await cl.query("delete from chats where user_id=$1", [u]);
    await cl.query(
      `insert into app_state(user_id,cur,si,seq) values($1,$2,$3,$4)
       on conflict(user_id) do update set cur=$2, si=$3, seq=$4, updated_at=now()`,
      [u, b.cur == null ? null : String(b.cur), int(b.si), int(b.seq) || 1]);
    for (const [k, c] of chats.entries()) {
      await cl.query("insert into chats(user_id,id,pos,name,since,done,from_idx) values($1,$2,$3,$4,$5,$6,$7)",
        [u, String(c.id), k, str(c.n), Math.round(num(c.since)) || Date.now(), !!c.done, int(c.from)]);
      const ms = Array.isArray(c.ms) ? c.ms : [];
      if (ms.length) await cl.query(
        "insert into messages(user_id,chat_id,pos,text,me) select $1,$2,* from unnest($3::int[],$4::text[],$5::bool[])",
        [u, String(c.id), ms.map((_, j) => j), ms.map((x) => str(x.t)), ms.map((x) => !!x.me)]);
    }
    for (const o of orders) {
      const r = await cl.query(
        `insert into orders(user_id,n,chat_id,cli,addr,pay,troco,total,st,told,dirty,at_time,end_time,from_idx)
         values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) returning id`,
        [u, int(o.n), String(o.cid), str(o.cli), str(o.addr), str(o.pay), o.troco == null ? null : num(o.troco), num(o.total),
         Math.min(4, Math.max(0, int(o.st))), !!o.told, !!o.dirty, str(o.at), o.end ? str(o.end) : null, int(o.from)]);
      const it = Array.isArray(o.items) ? o.items : [];
      if (it.length) await cl.query(
        "insert into order_items(order_id,pos,name,price,q,ob) select $1,* from unnest($2::int[],$3::text[],$4::numeric[],$5::int[],$6::text[])",
        [r.rows[0].id, it.map((_, j) => j), it.map((x) => str(x.name)), it.map((x) => num(x.price)), it.map((x) => Math.max(1, int(x.q))), it.map((x) => str(x.ob))]);
    }
    await cl.query("commit");
    res.json({ ok: true });
  } catch (e) { await cl.query("rollback").catch(() => {}); throw e; }
  finally { cl.release(); }
}));

app.delete("/api/state", auth, wrap(async (req, res) => {
  await pool.query("delete from orders where user_id=$1", [req.uid]);
  await pool.query("delete from chats where user_id=$1", [req.uid]);
  await pool.query("delete from app_state where user_id=$1", [req.uid]);
  res.json({ ok: true });
}));

app.use(express.static(path.join(__dirname, "public")));

async function ensureAdmin() {
  const user = process.env.ADMIN_USER || "admin", pass = process.env.ADMIN_PASSWORD || "admin";
  await pool.query("insert into users(username,password_hash) values($1,$2) on conflict(username) do nothing", [user, await bcrypt.hash(pass, 10)]);
}

app.listen(PORT, "0.0.0.0", () => {
  console.log("FilaCerta na porta " + PORT);
  ensureAdmin().catch((e) => console.error("Não consegui garantir o usuário admin. O schema.sql já foi executado no Neon?", e.message));
});
