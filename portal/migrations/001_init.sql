create table if not exists jobs (
  id text primary key,
  name text not null,
  client_name text not null default '',
  address text not null default '',
  phone text not null default '',
  status text not null default 'active',
  scope_summary text not null default '',
  notes text not null default '',
  is_sample boolean not null default false,
  created_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_jobs_status on jobs (status);
create index if not exists idx_jobs_updated_at on jobs (updated_at desc);

create table if not exists native_files (
  id text primary key,
  job_id text references jobs(id) on delete set null,
  filename text not null,
  original_ext text not null default '',
  mime_type text not null default 'application/octet-stream',
  size_bytes bigint not null default 0,
  category text not null default 'other',
  tags text not null default '',
  description text not null default '',
  extracted_text text not null default '',
  extraction_status text not null default 'none',
  preview_json text not null default '',
  upload_complete boolean not null default true,
  is_sample boolean not null default false,
  uploaded_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_native_files_job_id on native_files (job_id);
create index if not exists idx_native_files_category on native_files (category);
create index if not exists idx_native_files_created_at on native_files (created_at desc);

create table if not exists file_chunks (
  file_id text not null references native_files(id) on delete cascade,
  chunk_index integer not null,
  data_base64 text not null,
  primary key (file_id, chunk_index)
);

create table if not exists measurements (
  id text primary key,
  job_id text not null references jobs(id) on delete cascade,
  area text not null default '',
  label text not null,
  value text not null,
  unit text not null default '',
  category text not null default 'dimensions',
  notes text not null default '',
  source_file_id text references native_files(id) on delete set null,
  is_sample boolean not null default false,
  created_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_measurements_job_id on measurements (job_id);
create index if not exists idx_measurements_area on measurements (area);

create table if not exists bot_threads (
  id text primary key,
  title text not null,
  job_id text references jobs(id) on delete set null,
  created_by text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_bot_threads_updated_at on bot_threads (updated_at desc);

create table if not exists bot_messages (
  id text primary key,
  thread_id text not null references bot_threads(id) on delete cascade,
  role text not null,
  content text not null,
  citations_json text not null default '[]',
  engine text not null default 'smart-search',
  created_at timestamptz not null default now()
);

create index if not exists idx_bot_messages_thread_id on bot_messages (thread_id, created_at asc);
