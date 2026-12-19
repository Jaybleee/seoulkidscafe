begin;
create schema if not exists week_private;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
revoke all on schema week_private from public, anon, authenticated;

create table if not exists week_private.family (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now()
);
create table if not exists week_private.device (
 user_id uuid primary key references auth.users(id) on delete cascade,
 family_id uuid not null references week_private.family(id) on delete cascade
);
create index if not exists week_family_devices_idx on week_private.device(family_id);
create table if not exists week_private.invite (
 token_hash bytea primary key,
 family_id uuid not null references week_private.family(id) on delete cascade,
 expires_at timestamptz not null
);
create index if not exists week_invite_family_idx on week_private.invite(family_id);
create table if not exists week_private.favorite (
 family_id uuid not null references week_private.family(id) on delete cascade,
 kind text not null check (kind in ('place','event')),
 favorite_id text not null check (char_length(favorite_id) between 1 and 160 and favorite_id !~ '[[:cntrl:]]'),
 saved_at timestamptz not null default now(),
 primary key (family_id,kind,favorite_id)
);
alter table week_private.family enable row level security;
alter table week_private.device enable row level security;
alter table week_private.invite enable row level security;
alter table week_private.favorite enable row level security;
revoke all on all tables in schema week_private from public, anon, authenticated;

create or replace function week_private.snapshot(family_id_arg uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'connected', family_id_arg is not null,
    'devices', (select count(*) from week_private.device d where d.family_id=family_id_arg),
    'items', coalesce((select jsonb_agg(jsonb_build_object('kind',f.kind,'id',f.favorite_id) order by f.saved_at,f.favorite_id)
       from week_private.favorite f where f.family_id=family_id_arg),'[]'::jsonb)
  )
$$;
revoke all on function week_private.snapshot(uuid) from public,anon,authenticated;

create or replace function public.week_family_read()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select week_private.snapshot((select d.family_id from week_private.device d where d.user_id=auth.uid()))
$$;
create or replace function public.week_family_create()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare u uuid:=auth.uid(); f uuid;
begin
 if u is null then raise exception 'not_authenticated'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text,411));
 select d.family_id into f from week_private.device d where d.user_id=u;
 if f is null then
  insert into week_private.family default values returning id into f;
  insert into week_private.device values (u,f);
 end if;
 return week_private.snapshot(f);
end
$$;
create or replace function public.week_family_invite()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare f uuid; raw_token text; deadline timestamptz;
begin
 select d.family_id into f from week_private.device d where d.user_id=auth.uid();
 if f is null then raise exception 'not_connected'; end if;
 -- Serialize invitations, joins, leaves and writes for this family.
 perform 1 from week_private.family h where h.id=f for update;
 if not found or not exists(select 1 from week_private.device d where d.user_id=auth.uid() and d.family_id=f) then
  raise exception 'not_connected';
 end if;
 if (select count(*) from week_private.device d where d.family_id=f)>=8 then raise exception 'too_many_devices'; end if;
 delete from week_private.invite i where i.family_id=f;
 raw_token:=encode(extensions.gen_random_bytes(32),'hex');
 deadline:=now()+interval '24 hours';
 insert into week_private.invite values (extensions.digest(raw_token,'sha256'),f,deadline);
 return jsonb_build_object('token',raw_token,'expires_at',deadline);
end
$$;
create or replace function public.week_family_join(token text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare u uuid:=auth.uid(); f uuid; h bytea;
begin
 if u is null then raise exception 'not_authenticated'; end if;
 if token is null or token !~ '^[0-9a-f]{64}$' then raise exception 'invalid_invite'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text,411));
 if exists(select 1 from week_private.device d where d.user_id=u) then raise exception 'already_connected'; end if;
 h:=extensions.digest(token,'sha256');
 select i.family_id into f from week_private.invite i where i.token_hash=h and i.expires_at>now();
 if f is null then raise exception 'invalid_invite'; end if;
 perform 1 from week_private.family fam where fam.id=f for update;
 if not found then raise exception 'invalid_invite'; end if;
 if (select count(*) from week_private.device d where d.family_id=f)>=8 then raise exception 'too_many_devices'; end if;
 delete from week_private.invite i where i.token_hash=h and i.family_id=f and i.expires_at>now();
 if not found then raise exception 'invalid_invite'; end if;
 insert into week_private.device values(u,f);
 return week_private.snapshot(f);
end
$$;
create or replace function public.week_family_set(item_kind text, item_id text, is_saved boolean)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare f uuid;
begin
 if item_kind is null or item_kind not in ('place','event') or item_id is null or char_length(item_id) not between 1 and 160 or item_id ~ '[[:cntrl:]]' or is_saved is null then raise exception 'invalid_item'; end if;
 select d.family_id into f from week_private.device d where d.user_id=auth.uid();
 if f is null then raise exception 'not_connected'; end if;
 perform 1 from week_private.family fam where fam.id=f for update;
 if not found or not exists(select 1 from week_private.device d where d.user_id=auth.uid() and d.family_id=f) then
  raise exception 'not_connected';
 end if;
 if is_saved then
  if (select count(*) from week_private.favorite a where a.family_id=f)>=2000 then raise exception 'too_many_items'; end if;
  insert into week_private.favorite(family_id,kind,favorite_id) values(f,item_kind,item_id) on conflict do nothing;
 else
  delete from week_private.favorite a where a.family_id=f and a.kind=item_kind and a.favorite_id=item_id;
 end if;
 return week_private.snapshot(f);
end
$$;
create or replace function public.week_family_import(items jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare f uuid;
begin
 if jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items)>1000 then raise exception 'invalid_items'; end if;
 select d.family_id into f from week_private.device d where d.user_id=auth.uid();
 if f is null then raise exception 'not_connected'; end if;
 perform 1 from week_private.family fam where fam.id=f for update;
 if not found or not exists(select 1 from week_private.device d where d.user_id=auth.uid() and d.family_id=f) then
  raise exception 'not_connected';
 end if;
 if (select count(*) from week_private.favorite a where a.family_id=f)+jsonb_array_length(items)>2000 then raise exception 'too_many_items'; end if;
 insert into week_private.favorite(family_id,kind,favorite_id)
 select f,x->>'kind',x->>'id' from jsonb_array_elements(items) as entries(x)
 where x->>'kind' in ('place','event') and char_length(x->>'id') between 1 and 160 and (x->>'id') !~ '[[:cntrl:]]' on conflict do nothing;
 return week_private.snapshot(f);
end
$$;
create or replace function public.week_family_leave()
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare u uuid:=auth.uid(); f uuid;
begin
 if u is null then raise exception 'not_authenticated'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text,411));
 select d.family_id into f from week_private.device d where d.user_id=u;
 if f is not null then
  perform 1 from week_private.family fam where fam.id=f for update;
  delete from week_private.device d where d.user_id=u and d.family_id=f;
  delete from week_private.invite i where i.family_id=f;
  delete from week_private.family fam where fam.id=f and not exists(select 1 from week_private.device d where d.family_id=f);
 end if;
 return week_private.snapshot(null);
end
$$;
revoke all on function public.week_family_read(),public.week_family_create(),public.week_family_invite(),public.week_family_join(text),public.week_family_set(text,text,boolean),public.week_family_import(jsonb),public.week_family_leave() from public,anon;
grant execute on function public.week_family_read(),public.week_family_create(),public.week_family_invite(),public.week_family_join(text),public.week_family_set(text,text,boolean),public.week_family_import(jsonb),public.week_family_leave() to authenticated;
commit;
