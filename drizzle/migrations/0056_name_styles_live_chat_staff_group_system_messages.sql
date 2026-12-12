-- 1. Name styles ------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS name_color text,
  ADD COLUMN IF NOT EXISTS name_color2 text,
  ADD COLUMN IF NOT EXISTS name_effect text NOT NULL DEFAULT 'none';
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_name_color_check CHECK (name_color IS NULL OR name_color ~ '^#[0-9a-fA-F]{6}$'),
  ADD CONSTRAINT profiles_name_color2_check CHECK (name_color2 IS NULL OR name_color2 ~ '^#[0-9a-fA-F]{6}$'),
  ADD CONSTRAINT profiles_name_effect_check CHECK (name_effect IN ('none','glow','shimmer','wave','outline'));

CREATE OR REPLACE FUNCTION public.set_name_style(p_color text, p_color2 text, p_effect text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE me uuid := auth.uid();
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'not_signed_in'; END IF;
  IF p_color IS NOT NULL AND p_color !~ '^#[0-9a-fA-F]{6}$' THEN RAISE EXCEPTION 'name_style_bad_color'; END IF;
  IF p_color2 IS NOT NULL AND p_color2 !~ '^#[0-9a-fA-F]{6}$' THEN RAISE EXCEPTION 'name_style_bad_color'; END IF;
  IF coalesce(p_effect, 'none') NOT IN ('none','glow','shimmer','wave','outline') THEN RAISE EXCEPTION 'name_style_bad_effect'; END IF;
  UPDATE public.profiles SET name_color = p_color,
    name_color2 = CASE WHEN p_color IS NULL THEN NULL ELSE p_color2 END,
    name_effect = coalesce(p_effect, 'none')
  WHERE id = me;
END $$;
REVOKE ALL ON FUNCTION public.set_name_style(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_name_style(text, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.name_styles()
RETURNS TABLE(username text, channel_handle text, color text, color2 text, effect text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT p.username, c.handle, p.name_color, p.name_color2, p.name_effect
  FROM public.profiles p LEFT JOIN public.channels c ON c.owner_id = p.id
  WHERE p.banned_at IS NULL AND (p.name_color IS NOT NULL OR p.name_effect <> 'none');
$$;
GRANT EXECUTE ON FUNCTION public.name_styles() TO anon, authenticated, service_role;

-- 2. Live stream sources -------------------------------------------------------
ALTER TABLE public.live_streams
  ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'youtube',
  ADD COLUMN IF NOT EXISTS external_ref text,
  ADD COLUMN IF NOT EXISTS heartbeat_at timestamptz;
ALTER TABLE public.live_streams ALTER COLUMN youtube_id SET DEFAULT '';
ALTER TABLE public.live_streams DROP CONSTRAINT IF EXISTS live_streams_youtube_id_check;
ALTER TABLE public.live_streams
  ADD CONSTRAINT live_streams_provider_check CHECK (provider IN ('youtube','twitch','kick','hls','screen')),
  ADD CONSTRAINT live_streams_source_check CHECK (
    (provider = 'youtube' AND youtube_id ~ '^[A-Za-z0-9_-]{11}$')
    OR (provider IN ('twitch','kick') AND youtube_id = '' AND external_ref ~ '^[A-Za-z0-9_]{2,40}$')
    OR (provider = 'hls' AND youtube_id = '' AND char_length(external_ref) <= 500 AND external_ref ~ '^https://[^\s"<>]+\.m3u8(\?[^\s"<>]*)?$')
    OR (provider = 'screen' AND youtube_id = '' AND external_ref IS NULL)
  );
GRANT INSERT (provider, external_ref, heartbeat_at), UPDATE (heartbeat_at) ON public.live_streams TO authenticated;

CREATE OR REPLACE FUNCTION public.live_now()
RETURNS TABLE(id uuid, channel_id uuid, owner_id uuid, title text, provider text, youtube_id text, external_ref text, started_at timestamptz, channel_handle text, channel_name text, channel_avatar text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT s.id, s.channel_id, s.owner_id, s.title, s.provider, s.youtube_id, s.external_ref, s.started_at, c.handle, c.name, c.avatar_url
  FROM public.live_streams s JOIN public.channels c ON c.id = s.channel_id AND c.suspended_at IS NULL
  JOIN public.profiles p ON p.id = s.owner_id AND p.banned_at IS NULL
  WHERE s.status = 'live' AND s.started_at > now() - interval '12 hours'
    AND (s.provider <> 'screen' OR coalesce(s.heartbeat_at, s.started_at) > now() - interval '90 seconds')
  ORDER BY s.started_at DESC LIMIT 60;
$$;
GRANT EXECUTE ON FUNCTION public.live_now() TO anon, authenticated, service_role;

-- 3. Live chat -----------------------------------------------------------------
CREATE TABLE public.live_chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stream_id uuid NOT NULL REFERENCES public.live_streams(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 300),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX live_chat_messages_stream_idx ON public.live_chat_messages (stream_id, created_at DESC);
CREATE INDEX live_chat_messages_author_idx ON public.live_chat_messages (author_id, created_at DESC);
GRANT SELECT ON public.live_chat_messages TO anon, authenticated;
GRANT INSERT (stream_id, author_id, body), DELETE ON public.live_chat_messages TO authenticated;
GRANT ALL ON public.live_chat_messages TO service_role;
ALTER TABLE public.live_chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone reads live chat" ON public.live_chat_messages FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Signed-in people chat on live streams" ON public.live_chat_messages FOR INSERT TO authenticated
  WITH CHECK (author_id = (select auth.uid())
    AND (select public.active_timeout_tier((select auth.uid()))) < 2
    AND EXISTS (SELECT 1 FROM public.live_streams s WHERE s.id = stream_id AND s.status = 'live'));
CREATE POLICY "Author, streamer or staff delete live chat" ON public.live_chat_messages FOR DELETE TO authenticated
  USING (author_id = (select auth.uid())
    OR (select public.has_permission('manage_comments'))
    OR EXISTS (SELECT 1 FROM public.live_streams s WHERE s.id = stream_id AND s.owner_id = (select auth.uid())));

CREATE OR REPLACE FUNCTION public.live_chat_throttle() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF (SELECT count(*) FROM public.live_chat_messages m WHERE m.author_id = NEW.author_id AND m.created_at > now() - interval '20 seconds') >= 8 THEN
    RAISE EXCEPTION 'live_chat_rate_limited';
  END IF;
  NEW.body := btrim(NEW.body);
  RETURN NEW;
END $$;
CREATE TRIGGER live_chat_throttle BEFORE INSERT ON public.live_chat_messages FOR EACH ROW EXECUTE FUNCTION public.live_chat_throttle();
ALTER PUBLICATION supabase_realtime ADD TABLE public.live_chat_messages;

-- 4. Screen-share hand-shakes ----------------------------------------------------
CREATE TABLE public.live_signals (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  stream_id uuid NOT NULL REFERENCES public.live_streams(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  payload jsonb NOT NULL CHECK (pg_column_size(payload) < 24000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX live_signals_recipient_idx ON public.live_signals (recipient_id, stream_id, id);
CREATE INDEX live_signals_stream_idx ON public.live_signals (stream_id);
CREATE INDEX live_signals_sender_idx ON public.live_signals (sender_id);
GRANT SELECT, INSERT ON public.live_signals TO authenticated;
GRANT ALL ON public.live_signals TO service_role;
ALTER TABLE public.live_signals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "People read hand-shakes sent to them" ON public.live_signals FOR SELECT TO authenticated
  USING (recipient_id = (select auth.uid()));
CREATE POLICY "Streamer and viewers exchange hand-shakes" ON public.live_signals FOR INSERT TO authenticated
  WITH CHECK (sender_id = (select auth.uid())
    AND EXISTS (SELECT 1 FROM public.live_streams s WHERE s.id = stream_id AND s.status = 'live' AND s.provider = 'screen'
                AND (s.owner_id = sender_id OR s.owner_id = recipient_id)));
ALTER PUBLICATION supabase_realtime ADD TABLE public.live_signals;

CREATE OR REPLACE FUNCTION public.live_signals_cleanup() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF NEW.status = 'ended' AND OLD.status <> 'ended' THEN
    DELETE FROM public.live_signals g WHERE g.stream_id = NEW.id;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER live_signals_cleanup AFTER UPDATE OF status ON public.live_streams FOR EACH ROW EXECUTE FUNCTION public.live_signals_cleanup();

-- 5. Staff Lounge ------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_staff_user(_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT _user_id IS NOT NULL
    AND (public.has_role(_user_id, 'admin'::public.app_role)
      OR public.has_role(_user_id, 'moderator'::public.app_role)
      OR EXISTS (SELECT 1 FROM public.user_custom_roles ur JOIN public.custom_roles cr ON cr.id = ur.role_id
                 WHERE ur.user_id = _user_id AND cardinality(cr.permissions) > 0))
    AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = _user_id AND p.banned_at IS NOT NULL);
$$;
REVOKE ALL ON FUNCTION public.is_staff_user(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_staff_user(uuid) TO service_role;

ALTER TABLE public.group_chats DROP CONSTRAINT IF EXISTS group_chats_kind_check;
ALTER TABLE public.group_chats ADD CONSTRAINT group_chats_kind_check CHECK (kind IN ('user','global_all','global_slop_plus','global_staff'));

CREATE OR REPLACE FUNCTION public.can_access_group(_group_id uuid, _user_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.group_chats g
    WHERE g.id = _group_id
      AND (
        g.kind = 'global_all'
        OR (g.kind <> 'global_staff' AND g.owner_id = _user_id)
        OR (g.kind = 'global_slop_plus' AND (public.is_slop_plus(_user_id) OR public.has_role(_user_id, 'admin'::public.app_role)))
        OR (g.kind = 'global_staff' AND public.is_staff_user(_user_id))
        OR (g.kind <> 'global_staff' AND EXISTS (SELECT 1 FROM public.group_chat_members m WHERE m.group_id = g.id AND m.user_id = _user_id))
      )
  );
$function$;

INSERT INTO public.group_chats (name, theme_color, owner_id, kind, description)
SELECT 'Staff Lounge', '#2563eb', NULL, 'global_staff', 'Private chat for SlopTube staff.'
WHERE NOT EXISTS (SELECT 1 FROM public.group_chats WHERE kind = 'global_staff');

-- 6. Official SlopTube messages ------------------------------------------------------
CREATE TABLE public.system_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version text UNIQUE,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 120),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 4000),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX system_messages_created_idx ON public.system_messages (created_at DESC);
CREATE INDEX system_messages_created_by_idx ON public.system_messages (created_by);
GRANT SELECT ON public.system_messages TO authenticated;
GRANT ALL ON public.system_messages TO service_role;
ALTER TABLE public.system_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in people read official messages" ON public.system_messages FOR SELECT TO authenticated USING (true);

CREATE TABLE public.system_message_reads (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  read_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.system_message_reads TO service_role;
ALTER TABLE public.system_message_reads ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.system_unread_count() RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
  SELECT count(*)::integer FROM public.system_messages m
  WHERE auth.uid() IS NOT NULL
    AND m.created_at > coalesce(
      (SELECT r.read_at FROM public.system_message_reads r WHERE r.user_id = auth.uid()),
      (SELECT p.created_at FROM public.profiles p WHERE p.id = auth.uid()),
      now());
$$;
CREATE OR REPLACE FUNCTION public.system_mark_read() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN; END IF;
  INSERT INTO public.system_message_reads (user_id, read_at) VALUES (auth.uid(), now())
  ON CONFLICT (user_id) DO UPDATE SET read_at = now();
END $$;
CREATE OR REPLACE FUNCTION public.admin_broadcast(p_title text, p_body text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE new_id uuid;
BEGIN
  IF NOT public.has_permission('post_announcements') THEN RAISE EXCEPTION 'forbidden'; END IF;
  INSERT INTO public.system_messages (title, body, created_by) VALUES (btrim(p_title), btrim(p_body), auth.uid()) RETURNING id INTO new_id;
  RETURN new_id;
END $$;
CREATE OR REPLACE FUNCTION public.admin_delete_broadcast(p_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF NOT public.has_permission('post_announcements') THEN RAISE EXCEPTION 'forbidden'; END IF;
  DELETE FROM public.system_messages WHERE id = p_id;
END $$;
CREATE OR REPLACE FUNCTION public.system_publish_changelog(p_version text, p_title text, p_body text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE n integer;
BEGIN
  INSERT INTO public.system_messages (version, title, body) VALUES (p_version, btrim(p_title), btrim(p_body))
  ON CONFLICT (version) DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n > 0;
END $$;
REVOKE ALL ON FUNCTION public.system_unread_count() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.system_mark_read() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_broadcast(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_delete_broadcast(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.system_publish_changelog(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.system_unread_count() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.system_mark_read() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_broadcast(text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_delete_broadcast(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.system_publish_changelog(text, text, text) TO service_role;

-- 7. Featured video -------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_set_featured(p_video uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF NOT public.has_permission('manage_videos') THEN RAISE EXCEPTION 'forbidden'; END IF;
  IF p_video IS NULL THEN
    DELETE FROM public.app_meta WHERE key = 'featured_video';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.videos v WHERE v.id = p_video AND v.status = 'ready' AND v.visibility = 'public'
                 AND v.deleted_at IS NULL AND v.removed_at IS NULL AND NOT v.is_short) THEN
    RAISE EXCEPTION 'featured_not_public';
  END IF;
  INSERT INTO public.app_meta (key, value, updated_at) VALUES ('featured_video', jsonb_build_object('video_id', p_video), now())
  ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = now();
END $$;
REVOKE ALL ON FUNCTION public.admin_set_featured(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_featured(uuid) TO authenticated, service_role;

-- 8. Admin dashboard numbers ----------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_stats() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF NOT public.is_staff() THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN jsonb_build_object(
    'users', (SELECT count(*) FROM public.profiles),
    'new_users_7d', (SELECT count(*) FROM public.profiles WHERE created_at > now() - interval '7 days'),
    'videos', (SELECT count(*) FROM public.videos WHERE status = 'ready' AND deleted_at IS NULL),
    'new_videos_7d', (SELECT count(*) FROM public.videos WHERE status = 'ready' AND deleted_at IS NULL AND created_at > now() - interval '7 days'),
    'live_now', (SELECT count(*) FROM public.live_now()),
    'open_reports', (SELECT count(*) FROM public.reports WHERE resolved_at IS NULL) + (SELECT count(*) FROM public.dm_reports WHERE resolved_at IS NULL),
    'open_bugs', (SELECT count(*) FROM public.bug_reports WHERE status IN ('pending','in_review')),
    'open_tickets', (SELECT count(*) FROM public.support_tickets WHERE status <> 'closed'),
    'pending_applications', (SELECT count(*) FROM public.staff_applications WHERE status = 'pending'),
    'slop_plus', (SELECT count(*) FROM public.slop_plus_subscriptions WHERE expires_at > now()),
    'dead_videos', (SELECT count(*) FROM public.videos WHERE status = 'failed' OR deleted_at IS NOT NULL
                    OR (status IN ('uploading','uploaded') AND created_at < now() - interval '24 hours')),
    'featured_video', (SELECT value->>'video_id' FROM public.app_meta WHERE key = 'featured_video')
  );
END $$;
REVOKE ALL ON FUNCTION public.admin_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_stats() TO authenticated, service_role;