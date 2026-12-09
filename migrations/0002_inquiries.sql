create table if not exists inquiries (
  id bigserial primary key,
  reference_code text not null unique,
  destination text not null,
  program_id text not null default '',
  program_title text not null default '',
  intake_plan text not null,
  preferred_channel text not null default 'email',
  contact_handle text not null default '',
  questions text not null,
  created_at timestamptz not null default now()
);
