-- One saved list per person and tab. Clients can read their own rows, and write
-- only through save_shelf, which refuses to replace a revision they have not seen.
create table public.shelves (
  user_id uuid not null references auth.users (id) on delete cascade,
  medium text not null check (medium in ('movies', 'shows', 'music')),
  revision integer not null default 1,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 8388608),
  updated_at timestamptz not null default now(),
  primary key (user_id, medium)
);

alter table public.shelves enable row level security;
revoke all on public.shelves from anon, authenticated;
grant select on public.shelves to authenticated;

create policy "Read own shelves" on public.shelves
  for select to authenticated using ((select auth.uid()) = user_id);

-- Returns saved = true with the new revision, or saved = false with the current
-- row so the caller can merge and try again. Revision 0 means "no row yet".
create function public.save_shelf(p_medium text, p_revision integer, p_data jsonb)
returns table (saved boolean, revision integer, data jsonb)
language plpgsql security definer set search_path = ''
as $$
declare
  v_owner uuid := auth.uid();
  v_revision integer;
begin
  if v_owner is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;

  if p_revision = 0 then
    insert into public.shelves as s (user_id, medium, data)
    values (v_owner, p_medium, p_data)
    on conflict (user_id, medium) do nothing
    returning s.revision into v_revision;
  else
    update public.shelves as s
    set data = p_data, revision = s.revision + 1, updated_at = now()
    where s.user_id = v_owner and s.medium = p_medium and s.revision = p_revision
    returning s.revision into v_revision;
  end if;

  if v_revision is not null then
    return query select true, v_revision, null::jsonb;
  else
    return query select false, s.revision, s.data from public.shelves as s
      where s.user_id = v_owner and s.medium = p_medium;
  end if;
end;
$$;

-- Removes the login itself. Saved lists go with it through the foreign key.
create function public.delete_account()
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function public.save_shelf(text, integer, jsonb) from public, anon;
revoke execute on function public.delete_account() from public, anon;
grant execute on function public.save_shelf(text, integer, jsonb) to authenticated;
grant execute on function public.delete_account() to authenticated;
