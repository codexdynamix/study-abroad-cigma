create table if not exists site_config (
  section_key text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table inquiries
  add column if not exists lead_name text not null default '',
  add column if not exists country_of_origin text not null default '',
  add column if not exists status text not null default 'new',
  add column if not exists priority text not null default 'normal',
  add column if not exists assigned_advisor text not null default '',
  add column if not exists internal_notes text not null default '',
  add column if not exists updated_at timestamptz not null default now();

create table if not exists visitor_logs (
  id bigserial primary key,
  session_id text not null,
  path text not null default '/',
  event_type text not null default 'page_view',
  event_label text not null default '',
  country_filter text not null default '',
  referrer text not null default '',
  viewport_width integer not null default 0,
  user_agent text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_visitor_logs_created_at on visitor_logs (created_at desc);
create index if not exists idx_visitor_logs_event_type on visitor_logs (event_type);

create table if not exists admin_credentials (
  id integer primary key default 1,
  password_hash text not null,
  salt text not null,
  updated_at timestamptz not null default now()
);

create table if not exists admin_sessions (
  token_hash text primary key,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
