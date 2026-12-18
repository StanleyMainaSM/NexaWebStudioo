-- Avelixa private group messaging foundation.
-- This migration is committed to the feature branch for review only.
-- It is NOT applied to the live Supabase database by this change.

-- Restrict existing direct-message edits to read receipts only. Participants may
-- read a thread, but cannot rewrite the sender, content, or conversation link.
revoke update on table public.direct_messages from authenticated;
grant update (read_at) on table public.direct_messages to authenticated;

create table if not exists public.group_conversations (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 80),
  description text,
  avatar_url text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);

create table if not exists public.group_conversation_members (
  conversation_id uuid not null references public.group_conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member'
    check (role = any (array['owner'::text, 'admin'::text, 'member'::text])),
  added_by uuid references public.profiles(id) on delete set null,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (conversation_id, user_id)
);

create table if not exists public.group_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.group_conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete restrict,
  content text not null check (length(trim(content)) between 1 and 5000),
  created_at timestamptz not null default now()
);

create index if not exists group_members_user_active_idx
  on public.group_conversation_members(user_id, conversation_id)
  where left_at is null;

create index if not exists group_messages_conversation_created_idx
  on public.group_messages(conversation_id, created_at desc);

create or replace function private.is_group_member(
  p_conversation_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.group_conversation_members m
    where m.conversation_id = p_conversation_id
      and m.user_id = p_user_id
      and m.left_at is null
  );
$function$;

create or replace function private.is_group_admin(
  p_conversation_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.group_conversation_members m
    where m.conversation_id = p_conversation_id
      and m.user_id = p_user_id
      and m.left_at is null
      and m.role in ('owner', 'admin')
  );
$function$;

revoke all on function private.is_group_member(uuid, uuid) from public, anon;
revoke all on function private.is_group_admin(uuid, uuid) from public, anon;
grant execute on function private.is_group_member(uuid, uuid) to authenticated;
grant execute on function private.is_group_admin(uuid, uuid) to authenticated;

alter table public.group_conversations enable row level security;
alter table public.group_conversation_members enable row level security;
alter table public.group_messages enable row level security;

revoke all on table public.group_conversations from anon, authenticated;
revoke all on table public.group_conversation_members from anon, authenticated;
revoke all on table public.group_messages from anon, authenticated;

grant select on table public.group_conversations to authenticated;
grant update (title, description, avatar_url) on table public.group_conversations to authenticated;
grant select on table public.group_conversation_members to authenticated;
grant select, insert on table public.group_messages to authenticated;

drop policy if exists group_conversations_select_members on public.group_conversations;
create policy group_conversations_select_members
on public.group_conversations
for select
to authenticated
using (private.is_group_member(id, (select auth.uid())));

drop policy if exists group_conversations_update_admins on public.group_conversations;
create policy group_conversations_update_admins
on public.group_conversations
for update
to authenticated
using (private.is_group_admin(id, (select auth.uid())))
with check (private.is_group_admin(id, (select auth.uid())));

drop policy if exists group_members_select_members on public.group_conversation_members;
create policy group_members_select_members
on public.group_conversation_members
for select
to authenticated
using (private.is_group_member(conversation_id, (select auth.uid())));

drop policy if exists group_messages_select_members on public.group_messages;
create policy group_messages_select_members
on public.group_messages
for select
to authenticated
using (private.is_group_member(conversation_id, (select auth.uid())));

drop policy if exists group_messages_insert_members on public.group_messages;
create policy group_messages_insert_members
on public.group_messages
for insert
to authenticated
with check (
  sender_id = (select auth.uid())
  and private.is_group_member(conversation_id, (select auth.uid()))
);

create or replace function public.create_group_conversation(
  p_title text,
  p_member_ids uuid[],
  p_description text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_conversation_id uuid;
  v_member uuid;
  v_count integer := 0;
begin
  if v_user is null then
    raise exception 'Authentication is required';
  end if;
  if length(trim(coalesce(p_title, ''))) not between 1 and 80 then
    raise exception 'Group name must be between 1 and 80 characters';
  end if;
  if coalesce(array_length(p_member_ids, 1), 0) < 2
     or coalesce(array_length(p_member_ids, 1), 0) > 49 then
    raise exception 'Choose between 2 and 49 other members';
  end if;

  insert into public.group_conversations(title, description, created_by)
  values (trim(p_title), nullif(trim(coalesce(p_description, '')), ''), v_user)
  returning id into v_conversation_id;

  insert into public.group_conversation_members(conversation_id, user_id, role, added_by)
  values (v_conversation_id, v_user, 'owner', v_user);

  for v_member in
    select distinct x
    from unnest(p_member_ids) as x
    where x is not null and x <> v_user
  loop
    if not public.communication_can_contact(v_member) then
      raise exception 'A selected user is unavailable for communication';
    end if;
    if not exists (select 1 from public.user_roles r where r.user_id = v_member) then
      raise exception 'A selected user is not an active Avelixa member';
    end if;
    insert into public.group_conversation_members(conversation_id, user_id, role, added_by)
    values (v_conversation_id, v_member, 'member', v_user)
    on conflict (conversation_id, user_id)
    do update set left_at = null, role = 'member', added_by = v_user, joined_at = now();
    v_count := v_count + 1;
  end loop;

  if v_count < 2 then
    raise exception 'A group needs at least two other members';
  end if;
  return v_conversation_id;
end;
$function$;

create or replace function public.add_group_conversation_members(
  p_conversation_id uuid,
  p_member_ids uuid[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_member uuid;
begin
  if v_user is null then
    raise exception 'Authentication is required';
  end if;
  if not private.is_group_admin(p_conversation_id, v_user) then
    raise exception 'Only group admins can add members';
  end if;
  if coalesce(array_length(p_member_ids, 1), 0) < 1
     or coalesce(array_length(p_member_ids, 1), 0) > 49 then
    raise exception 'Choose between 1 and 49 members';
  end if;

  for v_member in
    select distinct x
    from unnest(p_member_ids) as x
    where x is not null
  loop
    if not public.communication_can_contact(v_member) then
      raise exception 'A selected user is unavailable for communication';
    end if;
    if not exists (select 1 from public.user_roles r where r.user_id = v_member) then
      raise exception 'A selected user is not an active Avelixa member';
    end if;
    insert into public.group_conversation_members(conversation_id, user_id, role, added_by)
    values (p_conversation_id, v_member, 'member', v_user)
    on conflict (conversation_id, user_id)
    do update set left_at = null, role = 'member', added_by = v_user, joined_at = now();
  end loop;
end;
$function$;

create or replace function public.send_group_message(
  p_conversation_id uuid,
  p_content text
)
returns public.group_messages
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_message public.group_messages%rowtype;
begin
  if v_user is null then
    raise exception 'Authentication is required';
  end if;
  if not private.is_group_member(p_conversation_id, v_user) then
    raise exception 'You are not a member of this group';
  end if;
  if length(trim(coalesce(p_content, ''))) not between 1 and 5000 then
    raise exception 'Message must be between 1 and 5000 characters';
  end if;

  insert into public.group_messages(conversation_id, sender_id, content)
  values (p_conversation_id, v_user, trim(p_content))
  returning * into v_message;

  update public.group_conversations
  set updated_at = now(), last_message_at = now()
  where id = p_conversation_id;

  return v_message;
end;
$function$;

revoke all on function public.create_group_conversation(text, uuid[], text) from public, anon;
revoke all on function public.add_group_conversation_members(uuid, uuid[]) from public, anon;
revoke all on function public.send_group_message(uuid, text) from public, anon;
grant execute on function public.create_group_conversation(text, uuid[], text) to authenticated;
grant execute on function public.add_group_conversation_members(uuid, uuid[]) to authenticated;
grant execute on function public.send_group_message(uuid, text) to authenticated;

do $publication$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'group_messages'
  ) then
    alter publication supabase_realtime add table public.group_messages;
  end if;
end
$publication$;
