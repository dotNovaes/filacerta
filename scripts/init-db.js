// Uso: DATABASE_URL="postgres://..." npm run db:init
const fs = require("fs"), path = require("path"), { Client } = require("pg");
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL, ssl: /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL || "") ? false : { rejectUnauthorized: true } });
  await c.connect();
  await c.query(fs.readFileSync(path.join(__dirname, "..", "schema.sql"), "utf8"));
  await c.end();
  console.log("Esquema aplicado.");
})().catch((e) => { console.error(e.message); process.exit(1); });
