alter table public.direct_messages
  add column if not exists reply_to_message_id uuid null references public.direct_messages(id) on delete set null,
  add column if not exists forwarded_from_message_id uuid null references public.direct_messages(id) on delete set null,
  add column if not exists edited_at timestamptz null;
create index if not exists direct_messages_reply_to_idx on public.direct_messages(reply_to_message_id);
create index if not exists direct_messages_forwarded_from_idx on public.direct_messages(forwarded_from_message_id);
drop policy if exists direct_messages_update_own_content on public.direct_messages;
create policy direct_messages_update_own_content on public.direct_messages for update to authenticated
using (sender_id=(select auth.uid())) with check (sender_id=(select auth.uid()));
create table if not exists public.direct_message_reactions (
 id uuid primary key default gen_random_uuid(),
 message_id uuid not null references public.direct_messages(id) on delete cascade,
 conversation_id uuid not null references public.direct_conversations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 reaction text not null check(char_length(reaction) between 1 and 16),
 created_at timestamptz not null default now(),
 unique(message_id,user_id,reaction)
);
create index if not exists direct_message_reactions_message_idx on public.direct_message_reactions(message_id);
alter table public.direct_message_reactions enable row level security;
drop policy if exists direct_message_reactions_select_participant on public.direct_message_reactions;
create policy direct_message_reactions_select_participant on public.direct_message_reactions for select to authenticated
using(user_id=(select auth.uid()) or exists(select 1 from public.direct_conversation_participants p where p.conversation_id=direct_message_reactions.conversation_id and p.user_id=(select auth.uid())));
drop policy if exists direct_message_reactions_insert_self on public.direct_message_reactions;
create policy direct_message_reactions_insert_self on public.direct_message_reactions for insert to authenticated
with check(user_id=(select auth.uid()) and exists(select 1 from public.direct_messages m join public.direct_conversation_participants p on p.conversation_id=m.conversation_id where m.id=direct_message_reactions.message_id and m.conversation_id=direct_message_reactions.conversation_id and p.user_id=(select auth.uid())));
drop policy if exists direct_message_reactions_delete_self on public.direct_message_reactions;
create policy direct_message_reactions_delete_self on public.direct_message_reactions for delete to authenticated using(user_id=(select auth.uid()));
create table if not exists public.direct_message_hidden_for (
 message_id uuid not null references public.direct_messages(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 hidden_at timestamptz not null default now(),
 primary key(message_id,user_id)
);
alter table public.direct_message_hidden_for enable row level security;
drop policy if exists direct_message_hidden_select_self on public.direct_message_hidden_for;
create policy direct_message_hidden_select_self on public.direct_message_hidden_for for select to authenticated using(user_id=(select auth.uid()));
drop policy if exists direct_message_hidden_insert_self on public.direct_message_hidden_for;
create policy direct_message_hidden_insert_self on public.direct_message_hidden_for for insert to authenticated
with check(user_id=(select auth.uid()) and exists(select 1 from public.direct_messages m join public.direct_conversation_participants p on p.conversation_id=m.conversation_id where m.id=direct_message_hidden_for.message_id and p.user_id=(select auth.uid())));
drop policy if exists direct_message_hidden_delete_self on public.direct_message_hidden_for;
create policy direct_message_hidden_delete_self on public.direct_message_hidden_for for delete to authenticated using(user_id=(select auth.uid()));
grant select,insert,delete on public.direct_message_reactions to authenticated;
grant select,insert,delete on public.direct_message_hidden_for to authenticated;
grant update(content,edited_at) on public.direct_messages to authenticated;
create or replace function private.guard_direct_message_updates()
returns trigger language plpgsql security invoker set search_path=''
as $$
begin
 if new.sender_id<>old.sender_id or new.conversation_id<>old.conversation_id or new.created_at<>old.created_at or new.id<>old.id or new.reply_to_message_id is distinct from old.reply_to_message_id or new.forwarded_from_message_id is distinct from old.forwarded_from_message_id then
  raise exception 'Message identity and metadata cannot be changed';
 end if;
 if new.content is distinct from old.content or new.edited_at is distinct from old.edited_at then
  if old.sender_id<>(select auth.uid()) then raise exception 'Only the sender can edit message content'; end if;
 end if;
 if new.read_at is distinct from old.read_at and not exists(select 1 from public.direct_conversation_participants p where p.conversation_id=old.conversation_id and p.user_id=(select auth.uid())) then
  raise exception 'Only conversation participants can update read status';
 end if;
 return new;
end;
$$;
drop trigger if exists guard_direct_message_updates on public.direct_messages;
create trigger guard_direct_message_updates before update on public.direct_messages for each row execute function private.guard_direct_message_updates();