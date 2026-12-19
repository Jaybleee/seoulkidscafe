begin;

create table if not exists week_private.family_book (
 family_id uuid not null references week_private.family(id) on delete cascade,
 book_key text not null,
 title text not null,
 author text not null,
 isbn text not null,
 meta jsonb not null default '{}'::jsonb,
 saved_at timestamptz not null default now(),
 primary key (family_id, book_key)
);
alter table week_private.family_book enable row level security;
revoke all on week_private.family_book from public, anon, authenticated;

create or replace function week_private.books_snapshot(f uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
 select jsonb_build_object(
  'connected', f is not null,
  'devices', (select count(*) from week_private.device d where d.family_id=f),
  'items', coalesce((
    select jsonb_agg(jsonb_build_object('title',b.title,'author',b.author,'isbn',b.isbn) || b.meta
       order by b.saved_at,b.book_key)
    from week_private.family_book b where b.family_id=f
  ),'[]'::jsonb)
 )
$$;
revoke all on function week_private.books_snapshot(uuid) from public, anon, authenticated;

create or replace function public.week_family_books_read()
returns jsonb language sql stable security definer set search_path = ''
as $$
 select week_private.books_snapshot((select d.family_id from week_private.device d where d.user_id=auth.uid()))
$$;

create or replace function public.week_family_books_set(
 book_title text, book_author text, book_isbn text, is_saved boolean,
 book_meta jsonb default '{}'::jsonb, replace_existing boolean default false
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
 f uuid;
 t text;
 a text;
 i text;
 k text;
 canonical_finish text;
begin
 select d.family_id into f from week_private.device d where d.user_id=auth.uid();
 if f is null then raise exception 'not_connected'; end if;
 -- Serialize with existing family leave/join/write RPCs and recheck membership.
 perform 1 from week_private.family fam where fam.id=f for update;
 if not found or not exists(select 1 from week_private.device d where d.user_id=auth.uid() and d.family_id=f) then
  raise exception 'not_connected';
 end if;
 if length(coalesce(book_title,''))>300 or length(coalesce(book_author,''))>200
    or length(coalesce(book_isbn,''))>32 or is_saved is null or replace_existing is null
    or coalesce(book_title,'') ~ '[[:cntrl:]]' or coalesce(book_author,'') ~ '[[:cntrl:]]' then
  raise exception 'invalid_book';
 end if;
 t := btrim(regexp_replace(coalesce(book_title,''),'[[:space:]]+',' ','g'));
 a := btrim(regexp_replace(coalesce(book_author,''),'[[:space:]]+',' ','g'));
 i := upper(regexp_replace(coalesce(book_isbn,''),'[ -]','','g'));
 if t='' or (i<>'' and i !~ '^([0-9]{13}|[0-9]{9}[0-9X])$') then
  raise exception 'invalid_book';
 end if;
 k := case when i<>'' then 'isbn:'||i
           else 'title:'||jsonb_build_array(lower(t),lower(a))::text end;
 if not is_saved then
  delete from week_private.family_book b where b.family_id=f and b.book_key=k;
  return week_private.books_snapshot(f);
 end if;
 if jsonb_typeof(book_meta) is distinct from 'object' or octet_length(book_meta::text)>5000
    or (book_meta-ARRAY['stage','owned','finish','note']) <> '{}'::jsonb then
  raise exception 'invalid_book_meta';
 end if;
 if (book_meta ? 'stage' and (jsonb_typeof(book_meta->'stage')<>'string' or book_meta->>'stage' not in ('want','reading','done')))
    or (book_meta ? 'owned' and jsonb_typeof(book_meta->'owned')<>'boolean')
    or (book_meta ? 'note' and (jsonb_typeof(book_meta->'note')<>'string' or length(book_meta->>'note')>1000
         or replace(book_meta->>'note',chr(10),'') ~ '[[:cntrl:]]')) then
  raise exception 'invalid_book_meta';
 end if;
 if book_meta ? 'finish' then
  if jsonb_typeof(book_meta->'finish')<>'string' or book_meta->>'finish' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
   raise exception 'invalid_book_meta';
  end if;
  begin
   canonical_finish := to_char((book_meta->>'finish')::date,'YYYY-MM-DD');
  exception when datetime_field_overflow or invalid_datetime_format then
   raise exception 'invalid_book_meta';
  end;
  if canonical_finish <> book_meta->>'finish' then raise exception 'invalid_book_meta'; end if;
 end if;
 if not exists(select 1 from week_private.family_book b where b.family_id=f and b.book_key=k)
    and (select count(*) from week_private.family_book b where b.family_id=f)>=1000 then
  raise exception 'too_many_books';
 end if;
 insert into week_private.family_book(family_id,book_key,title,author,isbn,meta) values(f,k,t,a,i,book_meta)
 on conflict (family_id,book_key) do update
 set title=excluded.title, author=excluded.author, isbn=excluded.isbn, meta=excluded.meta
 where replace_existing;
 return week_private.books_snapshot(f);
end
$$;
revoke all on function public.week_family_books_read(),public.week_family_books_set(text,text,text,boolean,jsonb,boolean) from public, anon;
grant execute on function public.week_family_books_read(),public.week_family_books_set(text,text,text,boolean,jsonb,boolean) to authenticated;

commit;
