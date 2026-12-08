-- ===== Groups: invite links, browse =====
ALTER TABLE public.group_chats ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT false;
ALTER TABLE public.group_chats ADD COLUMN IF NOT EXISTS description text NOT NULL DEFAULT '';
ALTER TABLE public.group_chats ADD CONSTRAINT group_chats_description_len CHECK (char_length(description) <= 300);

CREATE TABLE public.group_invites (
  group_id uuid PRIMARY KEY REFERENCES public.group_chats(id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.group_invites TO service_role;
ALTER TABLE public.group_invites ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.group_new_code() RETURNS text
LANGUAGE sql VOLATILE SET search_path = '' AS $$
  SELECT substr(replace(gen_random_uuid()::text, '-', ''), 1, 16);
$$;
REVOKE EXECUTE ON FUNCTION public.group_new_code() FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.group_create(p_name text, p_public boolean DEFAULT false, p_description text DEFAULT '')
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  me uuid := auth.uid();
  n text := btrim(coalesce(p_name, ''));
  d text := left(btrim(coalesce(p_description, '')), 300);
  gid uuid;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'group_not_signed_in'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = me AND p.banned_at IS NULL) THEN RAISE EXCEPTION 'group_not_allowed'; END IF;
  IF public.active_timeout_tier(me) >= 2 THEN RAISE EXCEPTION 'timed_out'; END IF;
  IF char_length(n) < 1 OR char_length(n) > 60 THEN RAISE EXCEPTION 'group_bad_name'; END IF;
  IF (SELECT count(*) FROM public.group_chats g WHERE g.owner_id = me AND g.kind = 'user') >= 25 THEN RAISE EXCEPTION 'group_too_many'; END IF;
  INSERT INTO public.group_chats (name, owner_id, kind, is_public, description)
  VALUES (n, me, 'user', coalesce(p_public, false), d) RETURNING id INTO gid;
  INSERT INTO public.group_chat_members (group_id, user_id, role) VALUES (gid, me, 'owner');
  INSERT INTO public.group_invites (group_id, code) VALUES (gid, public.group_new_code());
  RETURN gid;
END $$;

CREATE OR REPLACE FUNCTION public.group_invite_code(p_group uuid, p_reset boolean DEFAULT false)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me uuid := auth.uid(); c text;
BEGIN
  IF me IS NULL OR NOT public.can_manage_group(p_group, me)
     OR NOT EXISTS (SELECT 1 FROM public.group_chats g WHERE g.id = p_group AND g.kind = 'user') THEN
    RAISE EXCEPTION 'group_not_manager';
  END IF;
  IF coalesce(p_reset, false) THEN DELETE FROM public.group_invites WHERE group_id = p_group; END IF;
  SELECT code INTO c FROM public.group_invites WHERE group_id = p_group;
  IF c IS NULL THEN
    c := public.group_new_code();
    INSERT INTO public.group_invites (group_id, code) VALUES (p_group, c);
  END IF;
  RETURN c;
END $$;

CREATE OR REPLACE FUNCTION public.group_invite_preview(p_code text)
RETURNS TABLE(id uuid, name text, avatar_path text, theme_color text, description text, members integer, joined boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT g.id, g.name, g.avatar_path, g.theme_color, g.description,
    (SELECT count(*)::integer FROM public.group_chat_members m WHERE m.group_id = g.id),
    EXISTS (SELECT 1 FROM public.group_chat_members m WHERE m.group_id = g.id AND m.user_id = auth.uid())
  FROM public.group_invites i JOIN public.group_chats g ON g.id = i.group_id
  WHERE auth.uid() IS NOT NULL AND i.code = p_code AND g.kind = 'user';
$$;

CREATE OR REPLACE FUNCTION public.group_add_me(p_group uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE me uuid := auth.uid();
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = me AND p.banned_at IS NULL) THEN RAISE EXCEPTION 'group_not_allowed'; END IF;
  IF EXISTS (SELECT 1 FROM public.group_chat_members m WHERE m.group_id = p_group AND m.user_id = me) THEN RETURN p_group; END IF;
  IF (SELECT count(*) FROM public.group_chat_members m WHERE m.group_id = p_group) >= 500 THEN RAISE EXCEPTION 'group_full'; END IF;
  INSERT INTO public.group_chat_members (group_id, user_id, role) VALUES (p_group, me, 'member') ON CONFLICT DO NOTHING;
  RETURN p_group;
END $$;
REVOKE EXECUTE ON FUNCTION public.group_add_me(uuid) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.group_join(p_code text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE gid uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'group_not_signed_in'; END IF;
  SELECT i.group_id INTO gid FROM public.group_invites i JOIN public.group_chats g ON g.id = i.group_id
   WHERE i.code = p_code AND g.kind = 'user';
  IF gid IS NULL THEN RAISE EXCEPTION 'group_bad_invite'; END IF;
  RETURN public.group_add_me(gid);
END $$;

CREATE OR REPLACE FUNCTION public.group_join_public(p_group uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'group_not_signed_in'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.group_chats g WHERE g.id = p_group AND g.kind = 'user' AND g.is_public) THEN
    RAISE EXCEPTION 'group_bad_invite';
  END IF;
  RETURN public.group_add_me(p_group);
END $$;

CREATE OR REPLACE FUNCTION public.group_browse(p_q text DEFAULT '')
RETURNS TABLE(id uuid, name text, avatar_path text, theme_color text, description text, members integer, joined boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT g.id, g.name, g.avatar_path, g.theme_color, g.description,
    (SELECT count(*)::integer FROM public.group_chat_members m WHERE m.group_id = g.id) AS members,
    EXISTS (SELECT 1 FROM public.group_chat_members m WHERE m.group_id = g.id AND m.user_id = auth.uid())
  FROM public.group_chats g
  WHERE auth.uid() IS NOT NULL AND g.kind = 'user' AND g.is_public
    AND (btrim(coalesce(p_q, '')) = '' OR position(lower(btrim(p_q)) in lower(g.name || ' ' || g.description)) > 0)
  ORDER BY members DESC, g.created_at DESC
  LIMIT 60;
$$;

REVOKE EXECUTE ON FUNCTION public.group_create(text, boolean, text), public.group_invite_code(uuid, boolean), public.group_invite_preview(text), public.group_join(text), public.group_join_public(uuid), public.group_browse(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.group_create(text, boolean, text), public.group_invite_code(uuid, boolean), public.group_invite_preview(text), public.group_join(text), public.group_join_public(uuid), public.group_browse(text) TO authenticated, service_role;

-- ===== Group attachments =====
ALTER TABLE public.group_chat_messages ADD COLUMN IF NOT EXISTS media_path text;
ALTER TABLE public.group_chat_messages ADD COLUMN IF NOT EXISTS media_type text;
ALTER TABLE public.group_chat_messages DROP CONSTRAINT IF EXISTS group_chat_messages_body_check;
ALTER TABLE public.group_chat_messages ADD CONSTRAINT group_chat_messages_body_check CHECK (
  (char_length(btrim(body)) BETWEEN 1 AND 2000) OR (media_path IS NOT NULL AND char_length(body) <= 2000)
);
ALTER TABLE public.group_chat_messages ADD CONSTRAINT group_chat_messages_media_type CHECK (
  (media_path IS NULL AND media_type IS NULL) OR (media_path IS NOT NULL AND media_type IN ('image', 'video'))
);

CREATE OR REPLACE FUNCTION public.group_message_media_check()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE k text;
BEGIN
  IF TG_OP = 'UPDATE' AND (new.media_path IS DISTINCT FROM old.media_path OR new.media_type IS DISTINCT FROM old.media_type) THEN
    RAISE EXCEPTION 'group_bad_media';
  END IF;
  IF new.media_path IS NOT NULL AND TG_OP = 'INSERT'
     AND new.media_path !~ ('^' || new.group_id::text || '/' || new.sender_id::text || '/[0-9]{1,16}\.(png|jpg|webp|gif|mp4|webm)$') THEN
    RAISE EXCEPTION 'group_bad_media';
  END IF;
  IF (TG_OP = 'INSERT' AND new.media_path IS NOT NULL)
     OR (new.body LIKE '%/api/public/images/gifs/%' AND (TG_OP = 'INSERT' OR new.body IS DISTINCT FROM old.body)) THEN
    SELECT g.kind INTO k FROM public.group_chats g WHERE g.id = new.group_id;
    IF k = 'global_all' AND NOT (public.is_slop_plus(new.sender_id) OR public.has_role(new.sender_id, 'admin'::public.app_role)) THEN
      RAISE EXCEPTION 'group_media_slop_plus';
    END IF;
  END IF;
  RETURN new;
END $$;
REVOKE EXECUTE ON FUNCTION public.group_message_media_check() FROM public, anon, authenticated;
DROP TRIGGER IF EXISTS group_chat_messages_media_check ON public.group_chat_messages;
CREATE TRIGGER group_chat_messages_media_check BEFORE INSERT OR UPDATE ON public.group_chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.group_message_media_check();

CREATE OR REPLACE FUNCTION public.group_media_group(_name text) RETURNS uuid
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE WHEN split_part(_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    THEN split_part(_name, '/', 1)::uuid END;
$$;
GRANT EXECUTE ON FUNCTION public.group_media_group(text) TO authenticated, service_role;

CREATE POLICY "group-media: members can open" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'group-media' AND public.can_access_group(public.group_media_group(name), (SELECT auth.uid())));
CREATE POLICY "group-media: members upload to own folder" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'group-media'
    AND split_part(name, '/', 2) = (SELECT auth.uid())::text
    AND public.can_access_group(public.group_media_group(name), (SELECT auth.uid()))
    AND public.active_timeout_tier((SELECT auth.uid())) < 2);
CREATE POLICY "group-media: remove own files" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'group-media' AND split_part(name, '/', 2) = (SELECT auth.uid())::text);

-- ===== Pings (@username) =====
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS link text;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_link_local CHECK (link IS NULL OR (link ~ '^/[A-Za-z0-9/?=&_-]{0,200}$'));
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check CHECK (type = ANY (ARRAY['comment','reply','like','subscribe','bug','share','slop_plus_gift','timeout','ticket','application','collab','mention']));

CREATE OR REPLACE FUNCTION public.group_message_mentions()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  g public.group_chats;
  who text;
  names text[];
  txt text;
BEGIN
  IF new.body NOT LIKE '%@%' THEN RETURN new; END IF;
  SELECT * INTO g FROM public.group_chats WHERE id = new.group_id;
  SELECT coalesce(nullif(display_name, ''), username, 'Someone') INTO who FROM public.profiles WHERE id = new.sender_id;
  txt := left(who || ' mentioned you in ' || g.name, 500);
  SELECT array_agg(DISTINCT lower(m[1])) INTO names
    FROM regexp_matches(new.body, '(?:^|[^A-Za-z0-9_@/.])@([A-Za-z0-9_]{3,30})', 'g') AS m;
  IF names IS NULL THEN RETURN new; END IF;
  IF 'everyone' = ANY (names) AND g.kind = 'user' AND public.can_manage_group(g.id, new.sender_id) THEN
    INSERT INTO public.notifications (user_id, type, message, actor_id, read, link)
    SELECT m.user_id, 'mention', txt, new.sender_id, false, '/groups?g=' || g.id::text
      FROM public.group_chat_members m WHERE m.group_id = g.id AND m.user_id <> new.sender_id LIMIT 500;
    RETURN new;
  END IF;
  INSERT INTO public.notifications (user_id, type, message, actor_id, read, link)
  SELECT p.id, 'mention', txt, new.sender_id, false, '/groups?g=' || g.id::text
    FROM public.profiles p
   WHERE p.username = ANY (names[1:10]) AND p.id <> new.sender_id AND p.banned_at IS NULL
     AND public.can_access_group(g.id, p.id);
  RETURN new;
END $$;
REVOKE EXECUTE ON FUNCTION public.group_message_mentions() FROM public, anon, authenticated;
DROP TRIGGER IF EXISTS group_chat_messages_mentions ON public.group_chat_messages;
CREATE TRIGGER group_chat_messages_mentions AFTER INSERT ON public.group_chat_messages
  FOR EACH ROW EXECUTE FUNCTION public.group_message_mentions();

DROP FUNCTION IF EXISTS public.my_notifications(integer);
CREATE FUNCTION public.my_notifications(lim integer DEFAULT 30)
RETURNS TABLE(id uuid, type text, message text, video_id uuid, comment_id uuid, bug_report_id uuid, read boolean, created_at timestamptz, actor_name text, actor_avatar_url text, link text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  select n.id, n.type, n.message, n.video_id, n.comment_id, n.bug_report_id, n.read, n.created_at,
    coalesce(nullif(a.display_name, ''), a.username), a.avatar_url, n.link
  from public.notifications n
  left join public.profiles a on a.id = n.actor_id
  where n.user_id = auth.uid()
  order by n.created_at desc
  limit least(greatest(coalesce(lim, 30), 1), 100);
$$;
GRANT EXECUTE ON FUNCTION public.my_notifications(integer) TO anon, authenticated, service_role;

-- ===== Online + typing =====
CREATE TABLE public.chat_presence (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  typing_chat text,
  typing_at timestamptz
);
GRANT ALL ON public.chat_presence TO service_role;
ALTER TABLE public.chat_presence ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.presence_sync(p_chat text DEFAULT NULL, p_typing boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  me uuid := auth.uid();
  chat text := CASE WHEN p_chat ~ '^(dm|group):[0-9a-f-]{36}$' THEN p_chat END;
  target uuid;
  mine text;
  r jsonb := '{}'::jsonb;
BEGIN
  IF me IS NULL THEN RETURN r; END IF;
  INSERT INTO public.chat_presence (user_id, last_seen_at, typing_chat, typing_at)
  VALUES (me, now(), CASE WHEN p_typing THEN chat END, CASE WHEN p_typing AND chat IS NOT NULL THEN now() END)
  ON CONFLICT (user_id) DO UPDATE
    SET last_seen_at = now(), typing_chat = EXCLUDED.typing_chat, typing_at = EXCLUDED.typing_at;
  IF chat IS NULL THEN RETURN r; END IF;
  target := split_part(chat, ':', 2)::uuid;
  IF chat LIKE 'dm:%' THEN
    mine := 'dm:' || me::text;
    SELECT jsonb_build_object(
      'online', p.last_seen_at > now() - interval '150 seconds',
      'last_seen', p.last_seen_at,
      'typing', coalesce(p.typing_chat = mine AND p.typing_at > now() - interval '8 seconds', false))
      INTO r FROM public.chat_presence p WHERE p.user_id = target;
    RETURN coalesce(r, jsonb_build_object('online', false, 'last_seen', null, 'typing', false));
  END IF;
  IF NOT public.can_access_group(target, me) THEN RETURN '{}'::jsonb; END IF;
  RETURN jsonb_build_object(
    'typing', coalesce((
      SELECT jsonb_agg(x.n) FROM (
        SELECT coalesce(nullif(pr.display_name, ''), pr.username) AS n
          FROM public.chat_presence p JOIN public.profiles pr ON pr.id = p.user_id
         WHERE p.typing_chat = chat AND p.typing_at > now() - interval '8 seconds' AND p.user_id <> me
         ORDER BY p.typing_at DESC LIMIT 4) x), '[]'::jsonb),
    'online', (
      SELECT count(*) FROM public.group_chat_members m JOIN public.chat_presence p ON p.user_id = m.user_id
       WHERE m.group_id = target AND p.last_seen_at > now() - interval '150 seconds'));
END $$;

CREATE OR REPLACE FUNCTION public.presence_online(p_users uuid[])
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT p.user_id FROM public.chat_presence p
   WHERE auth.uid() IS NOT NULL AND p.user_id = ANY (p_users[1:100]) AND p.last_seen_at > now() - interval '150 seconds';
$$;
REVOKE EXECUTE ON FUNCTION public.presence_sync(text, boolean), public.presence_online(uuid[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.presence_sync(text, boolean), public.presence_online(uuid[]) TO authenticated, service_role;

-- ===== Slop+ phase badges: one icon per phase =====
CREATE OR REPLACE FUNCTION public.custom_badges()
 RETURNS TABLE(username text, channel_handle text, badge_name text, badge_color text, sort_order integer, icon_emoji text, icon_image_path text)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  SELECT p.username, c.handle, cr.name, cr.color, cr.sort_order, cr.icon_emoji, cr.icon_image_path
  FROM public.user_custom_roles ur
  JOIN public.custom_roles cr ON cr.id = ur.role_id AND cr.show_badge
  JOIN public.profiles p ON p.id = ur.user_id AND p.banned_at IS NULL
  LEFT JOIN public.channels c ON c.owner_id = p.id
  WHERE NOT EXISTS (SELECT 1 FROM public.profile_hidden_badges h WHERE h.user_id = p.id AND h.badge_key = 'role:' || cr.id::text)
  UNION ALL
  SELECT p.username, c.handle, 'OG'::text, '#d4af37'::text, -50, '👼'::text, NULL::text
  FROM public.profiles p
  LEFT JOIN public.channels c ON c.owner_id = p.id
  WHERE p.banned_at IS NULL AND p.created_at < '2026-11-16T00:00:00Z'::timestamptz
    AND NOT EXISTS (SELECT 1 FROM public.profile_hidden_badges h WHERE h.user_id = p.id AND h.badge_key = 'og')
  UNION ALL
  SELECT p.username, c.handle, public.slop_plus_tenure_label(s.consecutive_since),
    CASE
      WHEN now() - s.consecutive_since >= interval '365 days' THEN '#eab308'
      WHEN now() - s.consecutive_since >= interval '180 days' THEN '#ec4899'
      WHEN now() - s.consecutive_since >= interval '90 days' THEN '#8b5cf6'
      WHEN now() - s.consecutive_since >= interval '30 days' THEN '#06b6d4'
      ELSE '#f97316'
    END, -60,
    CASE
      WHEN now() - s.consecutive_since >= interval '365 days' THEN '👑'
      WHEN now() - s.consecutive_since >= interval '180 days' THEN '💎'
      WHEN now() - s.consecutive_since >= interval '90 days' THEN '🔥'
      WHEN now() - s.consecutive_since >= interval '30 days' THEN '⭐'
      ELSE '✦'
    END, NULL::text
  FROM public.slop_plus_subscriptions s
  JOIN public.profiles p ON p.id = s.user_id AND p.banned_at IS NULL
  LEFT JOIN public.channels c ON c.owner_id = p.id
  WHERE s.expires_at > now()
    AND NOT EXISTS (SELECT 1 FROM public.profile_hidden_badges h WHERE h.user_id = p.id AND h.badge_key = 'slop_plus')
  ORDER BY 5, 3;
$function$;

-- ===== Home recommendations =====
CREATE OR REPLACE FUNCTION public.home_scores()
RETURNS TABLE(video_id uuid, score double precision)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH me AS (SELECT auth.uid() AS id),
  hist AS (
    SELECT w.video_id, v.channel_id, v.tags,
      coalesce(w.position_s / nullif(coalesce(w.duration_s, v.duration_s), 0), 0) AS frac
    FROM public.watch_history w JOIN public.videos v ON v.id = w.video_id
    WHERE w.user_id = (SELECT id FROM me)
    ORDER BY w.last_at DESC LIMIT 200
  ),
  chan AS (SELECT channel_id, least(count(*), 8)::double precision AS n FROM hist GROUP BY 1),
  tag AS (SELECT lower(t) AS t, least(count(*), 8)::double precision AS n FROM hist, unnest(hist.tags) AS t GROUP BY 1),
  liked AS (
    SELECT v.channel_id, least(count(*), 8)::double precision AS n
    FROM public.video_reactions r JOIN public.videos v ON v.id = r.video_id
    WHERE r.user_id = (SELECT id FROM me) AND r.kind = 'like' GROUP BY 1
  )
  SELECT v.id,
    ((1 + ln(1 + v.views) + 2 * ln(1 + v.like_count) + 0.7 * ln(1 + v.comment_count))
      / power(1 + extract(epoch FROM (now() - coalesce(v.published_at, v.created_at))) / 172800.0, 0.55))
    * (1 + CASE WHEN EXISTS (SELECT 1 FROM public.subscriptions s WHERE s.subscriber_id = (SELECT id FROM me) AND s.channel_id = v.channel_id) THEN 0.8 ELSE 0 END)
    * (1 + 0.12 * coalesce((SELECT n FROM chan WHERE chan.channel_id = v.channel_id), 0))
    * (1 + 0.15 * coalesce((SELECT n FROM liked WHERE liked.channel_id = v.channel_id), 0))
    * (1 + least(1.0, 0.08 * coalesce((SELECT sum(tag.n) FROM tag WHERE tag.t = ANY (SELECT lower(x) FROM unnest(v.tags) AS x)), 0)))
    * coalesce((SELECT CASE WHEN h.frac >= 0.8 THEN 0.25 ELSE 0.6 END FROM hist h WHERE h.video_id = v.id LIMIT 1), 1)
    * (0.9 + 0.2 * (abs(hashtext(v.id::text || current_date::text || coalesce((SELECT id FROM me)::text, ''))) % 1000) / 1000.0)
  FROM public.videos v
  WHERE v.visibility = 'public' AND v.status = 'ready' AND v.published_at IS NOT NULL
    AND v.deleted_at IS NULL AND v.removed_at IS NULL
  ORDER BY v.created_at DESC
  LIMIT 1000;
$$;
GRANT EXECUTE ON FUNCTION public.home_scores() TO anon, authenticated, service_role;