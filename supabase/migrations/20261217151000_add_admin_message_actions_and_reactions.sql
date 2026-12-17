alter table public.admin_messages
 add column if not exists reply_to_message_id uuid null references public.admin_messages(id) on delete set null,
 add column if not exists forwarded_from_message_id uuid null references public.direct_messages(id) on delete set null,
 add column if not exists edited_at timestamptz null;
create table if not exists public.admin_message_reactions (
 id uuid primary key default gen_random_uuid(),
 message_id uuid not null references public.admin_messages(id) on delete cascade,
 conversation_id uuid not null references public.admin_conversations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 reaction text not null check(char_length(reaction) between 1 and 16),
 created_at timestamptz not null default now(),
 unique(message_id,user_id,reaction)
);
create index if not exists admin_message_reactions_message_idx on public.admin_message_reactions(message_id);
alter table public.admin_message_reactions enable row level security;
drop policy if exists admin_message_reactions_select_participant on public.admin_message_reactions;
create policy admin_message_reactions_select_participant on public.admin_message_reactions for select to authenticated
using(exists(select 1 from public.admin_conversations c where c.id=admin_message_reactions.conversation_id and (c.user_id=(select auth.uid()) or c.admin_id=(select auth.uid()))));
drop policy if exists admin_message_reactions_insert_participant on public.admin_message_reactions;
create policy admin_message_reactions_insert_participant on public.admin_message_reactions for insert to authenticated
with check(user_id=(select auth.uid()) and exists(select 1 from public.admin_messages m join public.admin_conversations c on c.id=m.conversation_id where m.id=admin_message_reactions.message_id and c.id=admin_message_reactions.conversation_id and (c.user_id=(select auth.uid()) or c.admin_id=(select auth.uid()))));
drop policy if exists admin_message_reactions_delete_self on public.admin_message_reactions;
create policy admin_message_reactions_delete_self on public.admin_message_reactions for delete to authenticated using(user_id=(select auth.uid()));
create table if not exists public.admin_message_hidden_for (
 message_id uuid not null references public.admin_messages(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 hidden_at timestamptz not null default now(),
 primary key(message_id,user_id)
);
alter table public.admin_message_hidden_for enable row level security;
drop policy if exists admin_message_hidden_select_self on public.admin_message_hidden_for;
create policy admin_message_hidden_select_self on public.admin_message_hidden_for for select to authenticated using(user_id=(select auth.uid()));
drop policy if exists admin_message_hidden_insert_participant on public.admin_message_hidden_for;
create policy admin_message_hidden_insert_participant on public.admin_message_hidden_for for insert to authenticated
with check(user_id=(select auth.uid()) and exists(select 1 from public.admin_messages m join public.admin_conversations c on c.id=m.conversation_id where m.id=admin_message_hidden_for.message_id and (c.user_id=(select auth.uid()) or c.admin_id=(select auth.uid()))));
drop policy if exists admin_message_hidden_delete_self on public.admin_message_hidden_for;
create policy admin_message_hidden_delete_self on public.admin_message_hidden_for for delete to authenticated using(user_id=(select auth.uid()));
grant select,insert,delete on public.admin_message_reactions to authenticated;
grant select,insert,delete on public.admin_message_hidden_for to authenticated;
drop policy if exists admin_messages_delete_own on public.admin_messages;
create policy admin_messages_delete_own on public.admin_messages for delete to authenticated
using(sender_id=(select auth.uid()) and exists(select 1 from public.admin_conversations c where c.id=admin_messages.conversation_id and (c.user_id=(select auth.uid()) or c.admin_id=(select auth.uid()))));