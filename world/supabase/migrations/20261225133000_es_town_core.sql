-- Optional cloud mode. Apply to a dedicated ES Town project.
create table if not exists public.es_state (
 id integer primary key check (id = 1),
 rev bigint not null default 0,
 doc jsonb
);
alter table public.es_state enable row level security;
revoke all on public.es_state from public, anon, authenticated;
grant select,update on public.es_state to service_role;
insert into public.es_state(id) values (1) on conflict do nothing;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('es-media','es-media',false,65536,array['image/jpeg']) on conflict do nothing;
