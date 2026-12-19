# FilaCerta — protótipo com login, API e PostgreSQL (Neon) para o Render

Node/Express serve o front-end (`public/`) e uma API (`/api`) que grava no PostgreSQL. Login padrão de demonstração: **admin / admin**.

## 1. Banco no Neon
1. Crie um projeto em neon.tech.
2. No **SQL Editor**, cole e execute o conteúdo de `schema.sql` (ou rode `DATABASE_URL="..." npm run db:init`).
3. Em **Connect**, copie a string de conexão (use a versão *pooled*, com `-pooler` no host). Ela termina com `?sslmode=require`.

## 2. Hospedar no Render
1. Suba esta pasta para um repositório no GitHub.
2. No Render: **New → Blueprint** (usa o `render.yaml`) ou **New → Web Service** com Build `npm install` e Start `npm start`.
3. Defina as variáveis de ambiente:
   - `DATABASE_URL` — a string do Neon
   - `JWT_SECRET` — texto longo e aleatório (o Blueprint gera sozinho)
   - `NODE_ENV=production`
4. Após o deploy, abra a URL do serviço e entre com admin / admin.

O plano gratuito do Render "dorme" após inatividade e o Neon também suspende o compute; o primeiro acesso pode levar alguns segundos (o pool tem timeout de 15 s para isso).

## Rodar localmente
```
cp .env.example .env   # preencha DATABASE_URL
npm install
npm run db:init
export $(grep -v '^#' .env | xargs) && npm start
```
Abra http://localhost:3000.

## Segurança (antes de usar de verdade)
- Troque a senha do admin: `update users set password_hash = crypt('NOVA_SENHA', gen_salt('bf', 10)) where username='admin';`
- `admin/admin` serve apenas para a demonstração. Não há limite de tentativas de login.
- O estado de cada usuário é salvo inteiro a cada alteração (simples para o protótipo, não para alto volume).
- O WhatsApp continua simulado.
