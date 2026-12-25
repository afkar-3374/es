-- No DDL or writes to the production table. The copy disappears at transaction end.
begin;
create temporary table zity_rehearsal (like public.es_state including constraints) on commit drop;
insert into zity_rehearsal select * from public.es_state where id=1;
do $$
begin
  if not exists (select 1 from pg_class where oid='public.es_state'::regclass and relrowsecurity)
    or has_table_privilege('anon','public.es_state','select,insert,update,delete')
    or has_table_privilege('authenticated','public.es_state','select,insert,update,delete')
    or not has_table_privilege('service_role','public.es_state','select')
    or not has_table_privilege('service_role','public.es_state','update')
  then raise exception 'Town access checks failed'; end if;
  if not exists (select 1 from storage.buckets where id='es-media' and not public
    and file_size_limit=65536 and allowed_mime_types=array['image/jpeg'])
  then raise exception 'Town media policy mismatch'; end if;
  if not exists (select 1 from zity_rehearsal a join public.es_state b using(id)
    where a.rev=b.rev and a.doc=b.doc and a.doc ? 'sealed')
  then raise exception 'Missing or inconsistent sealed snapshot'; end if;
end $$;
select rev, 'verified' as copy_and_access from zity_rehearsal;
rollback;
