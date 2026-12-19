begin;

-- Existing families keep their saved items and get an optional private display name.
alter table week_private.family add column if not exists display_name text
 check (display_name is null or (char_length(display_name) between 1 and 24 and display_name !~ '[[:cntrl:]]'));

create or replace function week_private.snapshot(family_id_arg uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
 select jsonb_build_object(
   'connected', family_id_arg is not null,
   'name', (select h.display_name from week_private.family h where h.id=family_id_arg),
   'devices', (select count(*) from week_private.device d where d.family_id=family_id_arg),
   'items', coalesce((select jsonb_agg(jsonb_build_object('kind',f.kind,'id',f.favorite_id) order by f.saved_at,f.favorite_id)
       from week_private.favorite f where f.family_id=family_id_arg),'[]'::jsonb)
 )
$$;
revoke all on function week_private.snapshot(uuid) from public,anon,authenticated;

create or replace function public.week_family_rename(new_name text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare f uuid; cleaned text:=btrim(new_name);
begin
 if new_name is null or char_length(cleaned)>24 or new_name ~ '[[:cntrl:]]' then raise exception 'invalid_family_name'; end if;
 select d.family_id into f from week_private.device d where d.user_id=auth.uid();
 if f is null then raise exception 'not_connected'; end if;
 perform 1 from week_private.family h where h.id=f for update;
 if not found or not exists(select 1 from week_private.device d where d.user_id=auth.uid() and d.family_id=f) then
  raise exception 'not_connected';
 end if;
 update week_private.family set display_name=nullif(cleaned,'') where id=f;
 return week_private.snapshot(f);
end
$$;
revoke all on function public.week_family_rename(text) from public,anon;
grant execute on function public.week_family_rename(text) to authenticated;
notify pgrst, 'reload schema';
commit;
