create table if not exists auth_sessions (
  token_hash text primary key,
  label text not null default 'Cwenar Team',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists idx_auth_sessions_expires_at on auth_sessions (expires_at);
