-- FilaCerta · esquema PostgreSQL (Neon). Execute no SQL Editor do Neon ou com `npm run db:init`.
create extension if not exists pgcrypto;

create table if not exists users (
  id serial primary key,
  username text unique not null,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists app_state (
  user_id int primary key references users(id) on delete cascade,
  cur text, si int not null default 0, seq int not null default 1,
  updated_at timestamptz not null default now()
);

create table if not exists chats (
  user_id int not null references users(id) on delete cascade,
  id text not null, pos int not null default 0, name text not null,
  since bigint not null, done boolean not null default false, from_idx int not null default 0,
  primary key (user_id, id)
);

create table if not exists messages (
  user_id int not null, chat_id text not null, pos int not null,
  text text not null, me boolean not null default false,
  primary key (user_id, chat_id, pos),
  foreign key (user_id, chat_id) references chats (user_id, id) on delete cascade
);

-- st: 0 Novos, 1 Na chapa, 2 Pronto, 3 Saiu p/ entrega, 4 Concluído (histórico)
create table if not exists orders (
  id serial primary key,
  user_id int not null references users(id) on delete cascade,
  n int not null, chat_id text, cli text not null, addr text, pay text,
  troco numeric(10,2), total numeric(10,2) not null,
  st smallint not null default 0 check (st between 0 and 4),
  told boolean not null default false, dirty boolean not null default false,
  at_time text, end_time text, from_idx int not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, n)
);

create table if not exists order_items (
  order_id int not null references orders(id) on delete cascade,
  pos int not null, name text not null, price numeric(10,2) not null,
  q int not null check (q > 0), ob text,
  primary key (order_id, pos)
);

create index if not exists orders_user_st on orders (user_id, st);

-- usuário de demonstração: admin / admin (troque em produção)
insert into users (username, password_hash)
values ('admin', crypt('admin', gen_salt('bf', 10)))
on conflict (username) do nothing;
