create or replace function public.communication_send_admin_message(p_conversation_id uuid,p_content text,p_reply_to_message_id uuid default null)
returns public.admin_messages language plpgsql security definer set search_path=''
as $function$
declare v_user uuid:=auth.uid(); v_conversation public.admin_conversations%rowtype; v_message public.admin_messages%rowtype; v_recipient uuid;
begin
 if v_user is null then raise exception 'Authentication is required'; end if;
 if p_conversation_id is null or length(trim(coalesce(p_content,'')))=0 then raise exception 'A conversation and message are required'; end if;
 if length(trim(p_content))>5000 then raise exception 'Message is too long'; end if;
 select * into v_conversation from public.admin_conversations where id=p_conversation_id;
 if not found then raise exception 'Conversation not found'; end if;
 if v_conversation.user_id=v_user then v_recipient:=v_conversation.admin_id;
 elsif private.is_admin_or_owner() and v_conversation.admin_id=v_user then v_recipient:=v_conversation.user_id;
 else raise exception 'You do not have access to this conversation'; end if;
 if p_reply_to_message_id is not null and not exists(select 1 from public.admin_messages m where m.id=p_reply_to_message_id and m.conversation_id=p_conversation_id) then raise exception 'Reply target is not in this conversation'; end if;
 insert into public.admin_messages(conversation_id,sender_id,recipient_id,content,reply_to_message_id)
 values(p_conversation_id,v_user,v_recipient,trim(p_content),p_reply_to_message_id) returning * into v_message;
 update public.admin_conversations set updated_at=now() where id=p_conversation_id;
 return v_message;
end;
$function$;
revoke all on function public.communication_send_admin_message(uuid,text,uuid) from public,anon;
grant execute on function public.communication_send_admin_message(uuid,text,uuid) to authenticated;