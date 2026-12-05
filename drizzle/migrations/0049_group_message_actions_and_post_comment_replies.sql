ALTER TABLE public.group_chat_messages
  ADD COLUMN IF NOT EXISTS edited_at timestamptz,
  ADD COLUMN IF NOT EXISTS reactions jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS reply_to uuid REFERENCES public.group_chat_messages(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS group_chat_messages_reply_to_idx ON public.group_chat_messages (reply_to);

GRANT INSERT (reply_to) ON public.group_chat_messages TO authenticated;

CREATE OR REPLACE FUNCTION public.group_message_reply_check()
RETURNS trigger LANGUAGE plpgsql SET search_path TO ''
AS $$
begin
  if new.reply_to is not null and not exists (
    select 1 from public.group_chat_messages o where o.id = new.reply_to and o.group_id = new.group_id
  ) then
    raise exception 'group_bad_reply';
  end if;
  return new;
end;
$$;
DROP TRIGGER IF EXISTS group_chat_messages_reply_check ON public.group_chat_messages;
CREATE TRIGGER group_chat_messages_reply_check BEFORE INSERT ON public.group_chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.group_message_reply_check();

CREATE OR REPLACE FUNCTION public.group_message_edit(_id uuid, _body text)
RETURNS public.group_chat_messages
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
declare me uuid := auth.uid(); t text := btrim(coalesce(_body, '')); r public.group_chat_messages;
begin
  if me is null then raise exception 'group_not_signed_in'; end if;
  if t = '' then raise exception 'group_empty'; end if;
  if char_length(t) > 2000 then raise exception 'group_too_long'; end if;
  if public.active_timeout_tier(me) >= 2 then raise exception 'timed_out'; end if;
  update public.group_chat_messages m
     set body = t, edited_at = case when m.body = t then m.edited_at else now() end
   where m.id = _id and m.sender_id = me and m.deleted_at is null
     and public.can_access_group(m.group_id, me)
  returning m.* into r;
  if r.id is null then raise exception 'group_not_yours'; end if;
  return r;
end;
$$;

CREATE OR REPLACE FUNCTION public.group_message_react(_id uuid, _emoji text)
RETURNS public.group_chat_messages
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
declare me uuid := auth.uid(); e text := nullif(btrim(coalesce(_emoji, '')), ''); r public.group_chat_messages;
begin
  if me is null then raise exception 'group_not_signed_in'; end if;
  if e is not null and e <> all (array['👍','❤️','😂','😮','😢','🔥']) then raise exception 'group_bad_reaction'; end if;
  update public.group_chat_messages m
     set reactions = case when e is null then m.reactions - me::text
                          else m.reactions || jsonb_build_object(me::text, e) end
   where m.id = _id and m.deleted_at is null and public.can_access_group(m.group_id, me)
  returning m.* into r;
  if r.id is null then raise exception 'group_not_found'; end if;
  return r;
end;
$$;

REVOKE ALL ON FUNCTION public.group_message_edit(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.group_message_react(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.group_message_edit(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.group_message_react(uuid, text) TO authenticated;

ALTER TABLE public.community_post_comments
  ADD COLUMN IF NOT EXISTS parent_id uuid REFERENCES public.community_post_comments(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS community_post_comments_parent_idx ON public.community_post_comments (parent_id);

CREATE OR REPLACE FUNCTION public.community_post_comment_parent_check()
RETURNS trigger LANGUAGE plpgsql SET search_path TO ''
AS $$
declare p public.community_post_comments;
begin
  if new.parent_id is null then return new; end if;
  select * into p from public.community_post_comments c where c.id = new.parent_id;
  if p.id is null or p.post_id <> new.post_id then raise exception 'post_bad_reply'; end if;
  -- Replies stay one level deep: a reply to a reply joins the same thread.
  if p.parent_id is not null then new.parent_id := p.parent_id; end if;
  return new;
end;
$$;
DROP TRIGGER IF EXISTS community_post_comments_parent_check ON public.community_post_comments;
CREATE TRIGGER community_post_comments_parent_check BEFORE INSERT ON public.community_post_comments
  FOR EACH ROW EXECUTE FUNCTION public.community_post_comment_parent_check();