create table if not exists public.authorized_access (
  email text primary key,
  product_id text not null,
  updated_at timestamptz not null default now()
);
alter table public.authorized_access enable row level security;
-- No public policies: only the server (service role) reads/writes this table.
