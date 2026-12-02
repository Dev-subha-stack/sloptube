ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN ('comment','reply','like','subscribe','bug','share','slop_plus_gift','timeout','ticket','application'));

ALTER TABLE public.custom_roles DROP CONSTRAINT IF EXISTS custom_roles_permissions_check;
ALTER TABLE public.custom_roles ADD CONSTRAINT custom_roles_permissions_check
  CHECK (permissions <@ ARRAY['view_users','ban_users','edit_usernames','manage_videos','manage_comments','manage_reports','manage_bugs','manage_suggestions','manage_words','view_log','read_messages','post_announcements','timeout_users','view_private_videos','view_alt_accounts','manage_tickets','manage_applications']::text[]);

ALTER TABLE public.custom_roles DROP CONSTRAINT IF EXISTS custom_roles_icon_emoji_check;
ALTER TABLE public.custom_roles ADD CONSTRAINT custom_roles_icon_emoji_check CHECK (icon_emoji IS NULL OR char_length(icon_emoji) <= 16);
ALTER TABLE public.custom_roles DROP CONSTRAINT IF EXISTS custom_roles_icon_image_check;
ALTER TABLE public.custom_roles ADD CONSTRAINT custom_roles_icon_image_check
  CHECK (icon_image_path IS NULL OR icon_image_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9]{1,16}\.(png|jpg|jpeg|webp|gif)$');

CREATE OR REPLACE FUNCTION public.slop_plus_tenure_label(p_since timestamptz)
RETURNS text LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT CASE
    WHEN p_since IS NULL THEN 'Slop+'
    WHEN now() - p_since >= interval '365 days' THEN 'Slop+ 1Y'
    WHEN now() - p_since >= interval '180 days' THEN 'Slop+ 6M'
    WHEN now() - p_since >= interval '90 days' THEN 'Slop+ 3M'
    WHEN now() - p_since >= interval '30 days' THEN 'Slop+ 1M'
    ELSE 'Slop+'
  END;
$$;

-- Tier 2+ cannot comment
CREATE OR REPLACE FUNCTION public.comments_writer()
RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in' using errcode = 'P0001'; end if;
  if public.active_timeout_tier(me) >= 2 then raise exception 'timed_out' using errcode = 'P0001'; end if;
  if not public.comments_flag_on(me) then raise exception 'comments_off' using errcode = 'P0001'; end if;
  return me;
end;
$$;

CREATE OR REPLACE FUNCTION public.timeout_blocks_writing()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND public.active_timeout_tier(auth.uid()) >= 2 THEN
    RAISE EXCEPTION 'timed_out' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS community_posts_timeout ON public.community_posts;
CREATE TRIGGER community_posts_timeout BEFORE INSERT ON public.community_posts FOR EACH ROW EXECUTE FUNCTION public.timeout_blocks_writing();
DROP TRIGGER IF EXISTS community_post_comments_timeout ON public.community_post_comments;
CREATE TRIGGER community_post_comments_timeout BEFORE INSERT ON public.community_post_comments FOR EACH ROW EXECUTE FUNCTION public.timeout_blocks_writing();

-- The owner can never be timed out
CREATE OR REPLACE FUNCTION public.user_timeouts_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM auth.users u WHERE u.id = NEW.user_id AND lower(u.email) = public.owner_email()) THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS user_timeouts_guard_before ON public.user_timeouts;
CREATE TRIGGER user_timeouts_guard_before BEFORE INSERT ON public.user_timeouts FOR EACH ROW EXECUTE FUNCTION public.user_timeouts_guard();

-- Group chats: narrow what the browser may write
REVOKE INSERT, UPDATE ON public.group_chats FROM authenticated;
GRANT INSERT (name, theme_color, owner_id, kind, avatar_path) ON public.group_chats TO authenticated;
GRANT UPDATE (name, theme_color, avatar_path, updated_at) ON public.group_chats TO authenticated;
ALTER TABLE public.group_chats DROP CONSTRAINT IF EXISTS group_chats_avatar_check;
ALTER TABLE public.group_chats ADD CONSTRAINT group_chats_avatar_check
  CHECK (avatar_path IS NULL OR avatar_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9]{1,16}\.(png|jpg|jpeg|webp|gif)$');

DROP POLICY IF EXISTS "Managers add group members" ON public.group_chat_members;
CREATE POLICY "Managers add group members" ON public.group_chat_members FOR INSERT TO authenticated
  WITH CHECK (
    public.can_manage_group(group_id, (SELECT auth.uid()))
    AND EXISTS (SELECT 1 FROM public.group_chats g WHERE g.id = group_id AND g.kind = 'user')
    AND (role <> 'owner' OR user_id = (SELECT auth.uid()))
  );
REVOKE UPDATE ON public.group_chat_members FROM authenticated;
DROP POLICY IF EXISTS "Managers update group members" ON public.group_chat_members;

REVOKE INSERT, UPDATE ON public.group_chat_messages FROM authenticated;
GRANT INSERT (group_id, sender_id, body) ON public.group_chat_messages TO authenticated;
GRANT UPDATE (deleted_at) ON public.group_chat_messages TO authenticated;

-- Group pictures: only inside your own folder
DROP POLICY IF EXISTS "Authenticated upload group avatars" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated update group avatars" ON storage.objects;
CREATE POLICY "Upload group pictures to own folder" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'group-avatars' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

-- Tickets
REVOKE INSERT, UPDATE ON public.support_tickets FROM authenticated;
GRANT INSERT (user_id, subject) ON public.support_tickets TO authenticated;
GRANT UPDATE (status, updated_at) ON public.support_tickets TO authenticated;
REVOKE INSERT ON public.support_ticket_messages FROM authenticated;
GRANT INSERT (ticket_id, author_id, body) ON public.support_ticket_messages TO authenticated;

CREATE OR REPLACE FUNCTION public.support_ticket_message_stamp()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE owner_id uuid;
BEGIN
  SELECT t.user_id INTO owner_id FROM public.support_tickets t WHERE t.id = NEW.ticket_id;
  NEW.is_staff_reply := (owner_id IS DISTINCT FROM NEW.author_id);
  UPDATE public.support_tickets
     SET status = CASE WHEN NEW.is_staff_reply THEN 'answered' ELSE 'open' END, updated_at = now()
   WHERE id = NEW.ticket_id AND status <> 'closed';
  IF NEW.is_staff_reply AND owner_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, type, message, actor_id, read)
    VALUES (owner_id, 'ticket', 'Staff replied to your support ticket.', NEW.author_id, false);
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS support_ticket_message_stamp_before ON public.support_ticket_messages;
CREATE TRIGGER support_ticket_message_stamp_before BEFORE INSERT ON public.support_ticket_messages FOR EACH ROW EXECUTE FUNCTION public.support_ticket_message_stamp();

-- Applications
REVOKE INSERT, UPDATE ON public.staff_applications FROM authenticated;
GRANT INSERT (applicant_id, answers) ON public.staff_applications TO authenticated;
GRANT UPDATE (status, reviewer_id, reviewer_notes, reviewed_at) ON public.staff_applications TO authenticated;
DROP POLICY IF EXISTS "Users submit own applications" ON public.staff_applications;
CREATE POLICY "Users submit own applications" ON public.staff_applications FOR INSERT TO authenticated
  WITH CHECK (
    applicant_id = (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.staff_application_config c WHERE c.enabled AND c.mode = 'native')
    AND NOT EXISTS (SELECT 1 FROM public.staff_applications a WHERE a.applicant_id = (SELECT auth.uid()) AND a.status = 'pending')
  );
REVOKE UPDATE ON public.staff_application_config FROM authenticated;
GRANT UPDATE (enabled, mode, google_form_url, title, description, questions, updated_at) ON public.staff_application_config TO authenticated;
ALTER TABLE public.staff_application_config DROP CONSTRAINT IF EXISTS staff_application_config_form_check;
ALTER TABLE public.staff_application_config ADD CONSTRAINT staff_application_config_form_check
  CHECK (google_form_url IS NULL OR google_form_url ~ '^https://(docs\.google\.com/forms/|forms\.gle/)');

CREATE OR REPLACE FUNCTION public.staff_application_notify()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('approved','rejected') THEN
    INSERT INTO public.notifications (user_id, type, message, actor_id, read)
    VALUES (NEW.applicant_id, 'application', 'Your staff application was ' || NEW.status || '.', NEW.reviewer_id, false);
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS staff_application_notify_after ON public.staff_applications;
CREATE TRIGGER staff_application_notify_after AFTER UPDATE ON public.staff_applications FOR EACH ROW EXECUTE FUNCTION public.staff_application_notify();

-- Announcement media path shape
ALTER TABLE public.announcements DROP CONSTRAINT IF EXISTS announcements_media_check;
ALTER TABLE public.announcements ADD CONSTRAINT announcements_media_check
  CHECK (media_path IS NULL OR media_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9]{1,16}\.(png|jpg|jpeg|mp4)$');

-- Linked-account signals are written only by the server
CREATE OR REPLACE FUNCTION public.record_access_signal(p_user_id uuid, p_ip_hash text, p_device_hash text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO public.user_access_signals (user_id, ip_hash, device_hash)
  VALUES (p_user_id, left(coalesce(p_ip_hash,''),64), left(coalesce(p_device_hash,''),64))
  ON CONFLICT (user_id, ip_hash, device_hash) DO UPDATE SET last_seen_at = now();
$$;
REVOKE ALL ON FUNCTION public.record_access_signal(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_access_signal(uuid, text, text) TO service_role;

REVOKE ALL ON FUNCTION public.timeout_blocks_writing() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.user_timeouts_guard() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.support_ticket_message_stamp() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.staff_application_notify() FROM PUBLIC, anon, authenticated;