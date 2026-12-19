const MENU=[["X-Burguer",22,["x-burguer","xburguer","x burguer","hamburguer","hambúrguer"]],["X-Bacon",26,["x-bacon","xbacon","x bacon"]],["X-Tudo",32,["x-tudo","xtudo","x tudo"]],["Batata frita",14,["batata"]],["Refrigerante lata",6,["refri","coca","guaraná","guarana"]],["Suco",8,["suco"]],["Pastel",9,["pastel"]],["Açaí 500ml",18,["açaí","acai"]]];
const NUM={um:1,uma:1,dois:2,duas:2,"três":3,tres:3,quatro:4,cinco:5};const FEE=5;
const SAMPLES=[
 {n:"Joana",ms:["Boa noite!","quero 2 x-bacon sem cebola e uma batata","e 2 coca","Rua Castro Alves, 120, Kalilândia","pago no pix"]},
 {n:"Seu Antônio",ms:["🎤 Áudio (0:24) — transcrito: me vê um x-tudo e um suco de laranja","entrega na Av. Getúlio Vargas 800, ap 12","dinheiro, troco pra 50"]},
 {n:"Carla",ms:["oi tem açaí?","quero 1 açaí sem granola","Travessa São José, 45, Tomba","cartão na maquininha"]},
 {n:"Joana (outra)",ms:["3 pastel e 1 refri","rua Sales Barbosa 33","pix"]}];
let chats=[],orders=[],cur=null,si=0,seq=1;
const $=id=>document.getElementById(id);const brl=v=>"R$ "+v.toFixed(2).replace(".",",");
function addChat(s){const c={id:Date.now()+Math.random(),n:s.n,ms:[],since:Date.now(),done:false};chats.push(c);cur=c.id;
 s.ms.forEach((t,i)=>setTimeout(()=>{c.ms.push({t,me:false});c.since=Date.now();render()},i*700));render()}
function parse(text){const low=text.toLowerCase();const items=[],obs=[];
 for(const line of low.split(/\n|,| e (?=\d|um|uma|dois|duas)/)){for(const[name,price,al]of MENU){const a=al.find(x=>line.includes(x));if(!a)continue;
  const m=line.match(/(\d+|um|uma|dois|duas|três|tres|quatro|cinco)\s*(?:x\s)?[^\d]*$/.source&&new RegExp("(\\d+|um|uma|dois|duas|três|tres|quatro|cinco)\\s+(?:"+a.replace(/[-]/g,"\\-")+")"));
  const q=m?(+m[1]||NUM[m[1]]):1;const ob=(line.match(/sem [a-zçãéí]+/g)||[]).join(", ");
  items.push({name,price,q,ob});if(ob)obs.push(ob)}}
 const addr=(text.split("\n").find(l=>/\b(rua|av\.?|avenida|travessa|tv\.?)\b/i.test(l))||"").replace(/^.*?(?=(rua|av|avenida|travessa|tv)\b)/i,"");
 let pay="Não informado",troco=null;if(/pix/.test(low))pay="Pix";else if(/cart|maquin/.test(low))pay="Cartão na entrega";else if(/dinheiro|troco/.test(low)){pay="Dinheiro";const t=low.match(/troco\s*(?:pra|para|de)?\s*(\d+)/);if(t)troco=+t[1]}
 return{items,obs,addr,pay,troco}}
function toast(t){const el=$("toast");el.textContent=t;el.classList.add("on");clearTimeout(toast.h);toast.h=setTimeout(()=>el.classList.remove("on"),4000)}
function gen(){const c=chats.find(x=>x.id==cur);if(!c)return;
 const act=orders.find(o=>o.cid==c.id&&o.st<4);if(act){toast(`Esta conversa já tem a comanda #${act.n} em andamento. Use “Editar” nela para incluir itens.`);return}
 const fresh=c.ms.slice(c.from||0).filter(m=>!m.me);if(!fresh.length){toast("Nenhuma mensagem nova do cliente desde a última comanda.");return}
 const txt=fresh.map(m=>m.t).join("\n");const p=parse(txt);
 if(!p.items.length){toast("Nenhum item do cardápio encontrado nas mensagens novas.");return}
 const sub=p.items.reduce((s,i)=>s+i.price*i.q,0),total=sub+FEE;
 orders.push({n:seq++,cid:c.id,from:c.from||0,told:false,cli:c.n,...p,total,st:0,at:new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})});
 c.ms.push({t:`✅ Pedido #${seq-1} confirmado!\n${p.items.map(i=>i.q+"x "+i.name).join("\n")}\nTotal ${brl(total)} (entrega ${brl(FEE)})${p.troco?"\nTroco: "+brl(p.troco-total):""}\nPrevisão: 40 min`,me:true});c.done=true;c.from=c.ms.length;render()}
function alertMsg(c,t){c.ms.push({t:"⚠️ FilaCerta: "+t,me:true});render()}
const COLS=["Novos","Na chapa","Pronto","Saiu p/ entrega"];
function render(){const now=Date.now();
 $("tabs").innerHTML=chats.map(c=>{const late=!c.done&&now-c.since>20000&&!c.ms.some(m=>m.me);return`<button class="tab ${c.id==cur?"on":""} ${late?"late":""}" onclick="cur=${c.id};render()">${c.n}${late?" · sem resposta":""}${c.done?" ✓":""}</button>`}).join("")||'<span class="empty">Toque em “+ Cliente simulado” para receber mensagens.</span>';
 const c=chats.find(x=>x.id==cur);$("msgs").innerHTML=c?c.ms.map(m=>`<div class="m ${m.me?"me":""} ${m.t.startsWith("🎤")?"audio":""}">${esc(m.t)}</div>`).join(""):"";$("msgs").scrollTop=1e6;
 $("board").innerHTML=COLS.map((h,i)=>{const os=orders.filter(o=>o.st==i);return`<div class="col"><h2>${h}<span>${os.length}</span></h2>${os.map(card).join("")||'<div class="empty">Nada aqui.</div>'}</div>`}).join("");
 const h=orders.filter(o=>o.st==4);$("histSum").textContent=`Histórico de pedidos concluídos (${h.length}) · ${brl(h.reduce((s,o)=>s+o.total,0))}`;
 $("hist").innerHTML=h.length?'<div class="hrow h"><span>Pedido</span><span>Cliente</span><span class="it">Itens</span><span>Total</span></div>'+h.slice().reverse().map(o=>`<div class="hrow"><span>#${o.n}</span><span>${esc(o.cli)}<br><small>${o.at} → ${o.end}</small></span><span class="it">${o.items.map(i=>i.q+"x "+i.name).join(", ")}</span><span>${brl(o.total)}</span></div>`).join(""):'<div class="hrow"><span></span><span class="empty" style="grid-column:2/-1">Pedidos concluídos aparecem aqui.</span></div>'}
function card(o){return`<div class="t"><b>#${o.n} ${esc(o.cli)}</b> <small style="display:inline">${o.at}</small><ul>${o.items.map(i=>`<li>${i.q}x ${i.name}${i.ob?` <span class="obs">${i.ob}</span>`:""}</li>`).join("")}</ul>
 ${o.dirty?'<small style="color:var(--red)">⚠ Alteração ainda não avisada ao cliente</small>':''}<small>📍 ${esc(o.addr||"Endereço não informado")}</small><small>💳 ${o.pay}${o.troco?" · troco "+brl(o.troco-o.total):""} · <strong>${brl(o.total)}</strong></small>
 <div class="acts"><button class="b" onclick="edit(${o.n})">Editar</button><button class="b" onclick="show(${o.n})">Comanda</button>${o.st<3?`<button class="b go" onclick="mv(${o.n})">${["Para a chapa","Marcar pronto","Despachar"][o.st]}</button>`:o.told?`<button class="b go" onclick="mv(${o.n})">Concluir</button>`:`<button class="b go" onclick="tell(${o.n})">Avisar cliente</button>`}</div>${o.st==3&&o.told?'<small>✓ Cliente avisado</small>':''}</div>`}
function tell(n){const o=orders.find(x=>x.n==n),c=chats.find(x=>x.id==o.cid);if(c)c.ms.push({t:`🛵 Seu pedido #${o.n} saiu para entrega! Chega em cerca de 20 min.\nPagamento: ${o.pay}${o.troco?" (troco de "+brl(o.troco-o.total)+" com o motoboy)":""}`,me:true});o.told=true;render()}
let edN=null,delAsk=false;
function edit(n){edN=n;delAsk=false;renderEd();$("ed").showModal()}
function recalc(o){o.total=o.items.reduce((s,i)=>s+i.price*i.q,0)+FEE;o.obs=o.items.filter(i=>i.ob).map(i=>i.ob);o.dirty=true}
function notify(){const o=orders.find(x=>x.n==edN),c=chats.find(x=>x.id==o.cid);if(c)c.ms.push({t:`✏️ Seu pedido #${o.n} foi atualizado:\n${o.items.map(i=>i.q+"x "+i.name+(i.ob?" ("+i.ob+")":"")).join("\n")}\nNovo total: ${brl(o.total)}${o.troco?"\nTroco: "+brl(o.troco-o.total):""}`,me:true});o.dirty=false;renderEd();render()}
function renderEd(){const o=orders.find(x=>x.n==edN);if(!o){$("ed").close();return}
 $("edBody").innerHTML=`<h3>Editar #${o.n}</h3><p>${esc(o.cli)}</p>${o.items.map((i,k)=>`<div class="erow"><span>${i.name}${i.ob?` <span class="obs">${esc(i.ob)}</span>`:""}</span><button class="b" onclick="chq(${k},-1)" aria-label="Diminuir">−</button><span>${i.q}</span><button class="b" onclick="chq(${k},1)" aria-label="Aumentar">+</button></div>`).join("")||'<p class="empty">Sem itens.</p>'}
 <div class="eadd"><select id="ePro" aria-label="Produto">${MENU.map((m,k)=>`<option value="${k}">${m[0]} – ${brl(m[1])}</option>`).join("")}</select><input id="eQ" type="number" min="1" value="1" aria-label="Quantidade"><input id="eOb" placeholder="Observação (ex.: sem cebola)"><button class="b go" onclick="addItem()">Adicionar produto</button></div>
 <p><strong>Total: ${brl(o.total)}</strong> <small>(inclui entrega ${brl(FEE)})</small></p>
 <p><button class="b go" style="width:100%" ${o.dirty?"":"disabled"} onclick="notify()">${o.dirty?"Avisar cliente da alteração":"Cliente já está com a versão atual"}</button></p>
 <div class="acts2">${delAsk?`<span>Apagar a comanda #${o.n}?</span><button class="b del" onclick="del()">Sim, apagar</button><button class="b" onclick="delAsk=false;renderEd()">Cancelar</button>`:`<button class="b del" onclick="delAsk=true;renderEd()">Apagar comanda</button><button class="b" onclick="$('ed').close()">Fechar</button>`}</div>`}
function chq(k,d){const o=orders.find(x=>x.n==edN);o.items[k].q+=d;if(o.items[k].q<1)o.items.splice(k,1);recalc(o);renderEd();render()}
function addItem(){const o=orders.find(x=>x.n==edN),m=MENU[$("ePro").value],q=Math.max(1,+$("eQ").value||1),ob=$("eOb").value.trim().toLowerCase();o.items.push({name:m[0],price:m[1],q,ob});recalc(o);renderEd();render()}
function del(){const o=orders.find(x=>x.n==edN),c=chats.find(x=>x.id==o.cid);if(c){c.from=o.from;c.done=false}orders=orders.filter(x=>x.n!=edN);$("ed").close();render();toast(`Comanda #${o.n} apagada. A conversa pode gerar uma nova comanda.`)}
function mv(n){const o=orders.find(x=>x.n==n);o.st++;if(o.st==4)o.end=new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"});render()}
function show(n){const o=orders.find(x=>x.n==n);$("cmd").innerHTML=`<h3>COMANDA #${o.n}</h3><p>${o.at} – ${esc(o.cli)}</p>${o.items.map(i=>`<div style="display:flex;justify-content:space-between;gap:10px"><span>${i.q}x ${i.name}<br><small style="color:var(--muted)">${i.q} × ${brl(i.price)}</small>${i.ob?`<br><span class="obs">${esc(i.ob.toUpperCase())}</span>`:""}</span><strong>${brl(i.q*i.price)}</strong></div>`).join("")}<div style="display:flex;justify-content:space-between;border-top:2px dashed var(--ink);margin-top:8px;padding-top:6px"><span>Entrega</span><span>${brl(FEE)}</span></div><div style="display:flex;justify-content:space-between;font-weight:700"><span>Total</span><span>${brl(o.total)}</span></div><p><small>${esc(o.addr)}</small></p>`;$("dlg").showModal()}
function esc(s){return String(s).replace(/[&<>"]/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[ch]))}
function send(me){const c=chats.find(x=>x.id==cur),v=$("txt").value.trim();if(!c||!v)return;c.ms.push({t:v,me});if(!me){c.since=Date.now();c.done=false}$("txt").value="";render()}
$("send").onclick=()=>send(true);$("asCli").onclick=()=>send(false);$("txt").onkeydown=e=>{if(e.key=="Enter")send(true)};
$("gen").onclick=gen;$("newCli").onclick=()=>addChat(SAMPLES[si++%SAMPLES.length]);
/* Sincronização com a API (Postgres no Neon) */
let ready=false,saveT,last="";
async function api(p,o={}){const r=await fetch(p,{credentials:"same-origin",headers:{"Content-Type":"application/json"},...o});if(r.status===401){showLogin();throw new Error("não autenticado")}if(!r.ok)throw new Error("HTTP "+r.status);return r.json()}
const snap=()=>JSON.stringify({chats,orders,cur,si,seq});
function save(){if(!ready)return;const s=snap();if(s===last)return;clearTimeout(saveT);saveT=setTimeout(()=>api("/api/state",{method:"PUT",body:s}).then(()=>{last=s}).catch(()=>{}),800)}
const _render=render;render=function(){_render();save()};
function showLogin(){ready=false;$("login").hidden=false;$("lp").focus()}
async function start(){try{const d=await api("/api/state");$("login").hidden=true;if(d.chats.length){({chats,orders,cur,si,seq}=d)}else addChat(SAMPLES[si++]);last=snap();ready=true;render()}catch(e){}}
$("lf").onsubmit=async e=>{e.preventDefault();$("le").textContent="";try{const r=await fetch("/api/login",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify({username:$("lu").value,password:$("lp").value})});if(!r.ok)throw 0;$("lp").value="";start()}catch(x){$("le").textContent="Usuário ou senha inválidos."}};
$("logout").onclick=async()=>{ready=false;await fetch("/api/logout",{method:"POST",credentials:"same-origin"});location.reload()};
$("reset").onclick=async()=>{try{await api("/api/state",{method:"DELETE"})}catch(e){}ready=false;location.reload()};
setInterval(render,5000);start();
