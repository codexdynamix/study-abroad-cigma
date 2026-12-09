alter table inquiries
  add column if not exists visitor_session_id text not null default '',
  add column if not exists next_followup_at timestamptz,
  add column if not exists checklist jsonb not null default '{}'::jsonb;

create index if not exists idx_inquiries_status on inquiries (status);
create index if not exists idx_inquiries_followup on inquiries (next_followup_at);
create index if not exists idx_inquiries_visitor_sid on inquiries (visitor_session_id);

create table if not exists lead_activities (
  id bigserial primary key,
  inquiry_id bigint not null references inquiries(id) on delete cascade,
  actor_name text not null default 'Admin',
  activity_type text not null default 'note',
  summary text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_lead_activities_inquiry on lead_activities (inquiry_id, created_at desc);

create table if not exists admin_advisors (
  id bigserial primary key,
  name text not null,
  email text not null unique,
  role text not null default 'advisor',
  password_hash text not null,
  salt text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table admin_sessions
  add column if not exists advisor_id bigint,
  add column if not exists advisor_name text not null default 'Master Admin',
  add column if not exists advisor_role text not null default 'admin';

create table if not exists audit_logs (
  id bigserial primary key,
  actor_name text not null,
  action text not null,
  target text not null default '',
  detail text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created_at on audit_logs (created_at desc);
