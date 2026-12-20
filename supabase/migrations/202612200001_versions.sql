create schema if not exists uipick_private;
revoke all on schema uipick_private from public;
create table uipick_private.versions (
  owner_key text not null,
  version_id uuid not null,
  saved_at timestamptz not null default now(),
  label text not null check (length(label) between 1 and 80),
  design jsonb not null check (jsonb_typeof(design) = 'object'),
  primary key(owner_key, version_id)
);
alter table uipick_private.versions enable row level security;
create index versions_recent on uipick_private.versions(owner_key, saved_at desc);
