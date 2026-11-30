-- 1. Custom roles: support custom emoji and uploaded image media
ALTER TABLE public.custom_roles
  ADD COLUMN IF NOT EXISTS icon_emoji text,
  ADD COLUMN IF NOT EXISTS icon_image_path text;

-- Seed standard badges (skipping any that already exist case-insensitively)
INSERT INTO public.custom_roles (name, color, show_badge, permissions, sort_order, icon_emoji)
SELECT v.name, v.color, true, '{}'::text[], v.sort_order, v.icon_emoji
FROM (VALUES
  ('Helper', '#0033ff', 10, NULL),
  ('Pro', '#7c3aed', 20, '★'),
  ('Max', '#f59e0b', 21, '⚡'),
  ('Verified Creator', '#1d9bf0', 5, '✓')
) AS v(name, color, sort_order, icon_emoji)
WHERE NOT EXISTS (
  SELECT 1 FROM public.custom_roles cr WHERE lower(cr.name) = lower(v.name)
);

-- Storage RLS for custom badge images
DROP POLICY IF EXISTS "Admins manage badge images" ON storage.objects;
CREATE POLICY "Admins manage badge images"
  ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'badges' AND public.is_admin())
  WITH CHECK (bucket_id = 'badges' AND public.is_admin());

-- 2. Slop+ Subscription & Gifting System
CREATE TABLE IF NOT EXISTS public.slop_plus_plans (
  tier text PRIMARY KEY CHECK (tier IN ('1m', '3m', '6m', '1y')),
  label text NOT NULL,
  days integer NOT NULL CHECK (days > 0),
  price_cents integer NOT NULL CHECK (price_cents >= 0 AND price_cents <= 1000000),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.slop_plus_plans TO anon, authenticated;
GRANT ALL ON public.slop_plus_plans TO service_role;
ALTER TABLE public.slop_plus_plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view Slop+ plans" ON public.slop_plus_plans;
CREATE POLICY "Anyone can view Slop+ plans" ON public.slop_plus_plans FOR SELECT TO anon, authenticated USING (true);

INSERT INTO public.slop_plus_plans (tier, label, days, price_cents) VALUES
  ('1m', '1 Month', 30, 500),
  ('3m', '3 Months', 90, 1500),
  ('6m', '6 Months', 180, 3000),
  ('1y', '1 Year', 365, 5000)
ON CONFLICT (tier) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.slop_plus_subscriptions (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  consecutive_since timestamptz NOT NULL DEFAULT now(),
  gifted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_free_grant boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.slop_plus_subscriptions TO authenticated;
GRANT ALL ON public.slop_plus_subscriptions TO service_role;
ALTER TABLE public.slop_plus_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users and admins can view Slop+ subscriptions" ON public.slop_plus_subscriptions;
CREATE POLICY "Users and admins can view Slop+ subscriptions"
  ON public.slop_plus_subscriptions FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_admin());

CREATE TABLE IF NOT EXISTS public.slop_plus_gifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  duration_key text NOT NULL,
  days integer NOT NULL CHECK (days > 0),
  price_cents integer NOT NULL DEFAULT 0,
  is_free_grant boolean NOT NULL DEFAULT false,
  silent boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.slop_plus_gifts TO authenticated;
GRANT ALL ON public.slop_plus_gifts TO service_role;
ALTER TABLE public.slop_plus_gifts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants and admins can view Slop+ gifts" ON public.slop_plus_gifts;
CREATE POLICY "Participants and admins can view Slop+ gifts"
  ON public.slop_plus_gifts FOR SELECT TO authenticated
  USING (sender_id = (SELECT auth.uid()) OR recipient_id = (SELECT auth.uid()) OR public.is_admin());

CREATE OR REPLACE FUNCTION public.is_slop_plus(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.slop_plus_subscriptions s
    WHERE s.user_id = _user_id AND s.expires_at > now()
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_slop_plus(uuid) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.slop_plus_tenure_label(p_since timestamptz)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_since IS NULL THEN 'Slop+'
    WHEN now() - p_since >= interval '365 days' THEN 'Slop+ 1Y'
    WHEN now() - p_since >= interval '180 days' THEN 'Slop+ 6M'
    WHEN now() - p_since >= interval '90 days' THEN 'Slop+ 3M'
    WHEN now() - p_since >= interval '30 days' THEN 'Slop+ 1M'
    ELSE 'Slop+'
  END;
$$;

CREATE OR REPLACE FUNCTION public.slop_plus_status(p_user_id uuid DEFAULT NULL)
RETURNS TABLE(active boolean, expires_at timestamptz, consecutive_since timestamptz, tenure_badge text, upload_limit_bytes bigint)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  WITH target AS (SELECT coalesce(p_user_id, auth.uid()) AS uid),
  sub AS (
    SELECT s.* FROM public.slop_plus_subscriptions s
    JOIN target t ON t.uid = s.user_id
    WHERE s.expires_at > now()
  )
  SELECT
    EXISTS (SELECT 1 FROM sub) AS active,
    (SELECT s.expires_at FROM sub s) AS expires_at,
    (SELECT s.consecutive_since FROM sub s) AS consecutive_since,
    CASE WHEN EXISTS (SELECT 1 FROM sub)
      THEN public.slop_plus_tenure_label((SELECT s.consecutive_since FROM sub s))
      ELSE NULL
    END AS tenure_badge,
    CASE WHEN EXISTS (SELECT 1 FROM sub) THEN 209715200::bigint ELSE 52428800::bigint END AS upload_limit_bytes;
$$;

GRANT EXECUTE ON FUNCTION public.slop_plus_status(uuid) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.slop_plus_update_price(p_tier text, p_price_cents integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  IF p_price_cents < 0 OR p_price_cents > 1000000 THEN
    RAISE EXCEPTION 'invalid_price' USING ERRCODE = 'P0001';
  END IF;
  UPDATE public.slop_plus_plans
     SET price_cents = p_price_cents, updated_at = now()
   WHERE tier = p_tier;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'invalid_tier' USING ERRCODE = 'P0001';
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.slop_plus_update_price(text, integer) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.slop_plus_grant(
  p_recipient_id uuid,
  p_duration_key text,
  p_silent boolean DEFAULT false
)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  me uuid := auth.uid();
  actor_name text;
  days_add integer;
  existing public.slop_plus_subscriptions;
  new_expiry timestamptz;
  new_since timestamptz;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  days_add := CASE p_duration_key
    WHEN '1d' THEN 1
    WHEN '1w' THEN 7
    WHEN '1m' THEN 30
    WHEN '3m' THEN 90
    WHEN '6m' THEN 180
    WHEN '1y' THEN 365
    ELSE NULL
  END;
  IF days_add IS NULL THEN
    RAISE EXCEPTION 'invalid_duration' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO existing FROM public.slop_plus_subscriptions WHERE user_id = p_recipient_id;
  IF existing.user_id IS NOT NULL AND existing.expires_at > now() THEN
    new_expiry := existing.expires_at + make_interval(days => days_add);
    new_since := existing.consecutive_since;
  ELSE
    new_expiry := now() + make_interval(days => days_add);
    new_since := now();
  END IF;

  INSERT INTO public.slop_plus_subscriptions (user_id, started_at, expires_at, consecutive_since, gifted_by, is_free_grant, updated_at)
  VALUES (p_recipient_id, now(), new_expiry, new_since, me, true, now())
  ON CONFLICT (user_id) DO UPDATE
    SET expires_at = EXCLUDED.expires_at,
        consecutive_since = EXCLUDED.consecutive_since,
        gifted_by = EXCLUDED.gifted_by,
        is_free_grant = true,
        updated_at = now();

  INSERT INTO public.slop_plus_gifts (sender_id, recipient_id, duration_key, days, price_cents, is_free_grant, silent)
  VALUES (me, p_recipient_id, p_duration_key, days_add, 0, true, coalesce(p_silent, false));

  IF NOT coalesce(p_silent, false) THEN
    SELECT coalesce(nullif(display_name, ''), username, 'Admin') INTO actor_name FROM public.profiles WHERE id = me;
    INSERT INTO public.notifications (user_id, type, message, actor_id, read)
    VALUES (p_recipient_id, 'slop_plus_gift', actor_name || ' gifted you Slop+ Premium', me, false);
  END IF;

  INSERT INTO public.mod_log (actor_id, action, target_kind, target_id, target_label, reason)
  VALUES (me, 'slop_plus_grant', 'user', p_recipient_id, p_duration_key, CASE WHEN p_silent THEN 'Silent gift' ELSE 'Gift with notice' END);

  RETURN new_expiry;
END;
$$;

GRANT EXECUTE ON FUNCTION public.slop_plus_grant(uuid, text, boolean) TO authenticated, service_role;

-- 3. Update custom_badges() to include icon media, OG Early Adopter (< Nov 16 2026), and Slop+ tenure badges
DROP FUNCTION IF EXISTS public.custom_badges();
CREATE OR REPLACE FUNCTION public.custom_badges()
RETURNS TABLE(
  username text,
  channel_handle text,
  badge_name text,
  badge_color text,
  sort_order integer,
  icon_emoji text,
  icon_image_path text
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  -- Assigned custom roles with show_badge
  SELECT p.username, c.handle, cr.name, cr.color, cr.sort_order, cr.icon_emoji, cr.icon_image_path
  FROM public.user_custom_roles ur
  JOIN public.custom_roles cr ON cr.id = ur.role_id AND cr.show_badge
  JOIN public.profiles p ON p.id = ur.user_id AND p.banned_at IS NULL
  LEFT JOIN public.channels c ON c.owner_id = p.id

  UNION ALL

  -- Automatic OG Golden Angel badge for accounts created before Nov 16, 2026
  SELECT p.username, c.handle, 'OG'::text, '#d4af37'::text, -50, '👼'::text, NULL::text
  FROM public.profiles p
  LEFT JOIN public.channels c ON c.owner_id = p.id
  WHERE p.banned_at IS NULL AND p.created_at < '2026-11-16T00:00:00Z'::timestamptz

  UNION ALL

  -- Active Slop+ + Tenure Milestone badge
  SELECT
    p.username,
    c.handle,
    public.slop_plus_tenure_label(s.consecutive_since),
    CASE
      WHEN now() - s.consecutive_since >= interval '365 days' THEN '#eab308'
      WHEN now() - s.consecutive_since >= interval '180 days' THEN '#ec4899'
      WHEN now() - s.consecutive_since >= interval '90 days' THEN '#8b5cf6'
      WHEN now() - s.consecutive_since >= interval '30 days' THEN '#06b6d4'
      ELSE '#f97316'
    END,
    -60,
    '✦'::text,
    NULL::text
  FROM public.slop_plus_subscriptions s
  JOIN public.profiles p ON p.id = s.user_id AND p.banned_at IS NULL
  LEFT JOIN public.channels c ON c.owner_id = p.id
  WHERE s.expires_at > now()

  ORDER BY 5, 3;
$$;

GRANT EXECUTE ON FUNCTION public.custom_badges() TO anon, authenticated, service_role;

-- 4. Expand my_permissions() with new staff capabilities
CREATE OR REPLACE FUNCTION public.my_permissions()
RETURNS text[]
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(array_agg(x.p ORDER BY x.p), '{}'::text[]) FROM unnest(ARRAY[
    'view_users','ban_users','edit_usernames','manage_videos','manage_comments','manage_reports',
    'manage_bugs','manage_suggestions','manage_words','view_log','read_messages','post_announcements',
    'timeout_users','view_private_videos','view_alt_accounts','manage_tickets','manage_applications'
  ]::text[]) AS x(p) WHERE public.has_permission(x.p);
$$;

-- 5. 3-Tier Timeout System
CREATE TABLE IF NOT EXISTS public.user_timeouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tier smallint NOT NULL CHECK (tier IN (1, 2, 3)),
  reason text NOT NULL DEFAULT '',
  expires_at timestamptz NOT NULL,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS user_timeouts_active_idx ON public.user_timeouts (user_id, expires_at DESC) WHERE revoked_at IS NULL;

GRANT SELECT ON public.user_timeouts TO authenticated;
GRANT ALL ON public.user_timeouts TO service_role;
ALTER TABLE public.user_timeouts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users and staff can view timeouts" ON public.user_timeouts;
CREATE POLICY "Users and staff can view timeouts"
  ON public.user_timeouts FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.has_permission('timeout_users') OR public.has_permission('ban_users') OR public.has_permission('view_users'));

CREATE OR REPLACE FUNCTION public.active_timeout_tier(_user_id uuid)
RETURNS smallint
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(max(t.tier), 0)::smallint
  FROM public.user_timeouts t
  WHERE t.user_id = _user_id
    AND t.revoked_at IS NULL
    AND t.expires_at > now();
$$;

GRANT EXECUTE ON FUNCTION public.active_timeout_tier(uuid) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.my_timeout()
RETURNS TABLE(tier smallint, reason text, expires_at timestamptz)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT t.tier, t.reason, t.expires_at
  FROM public.user_timeouts t
  WHERE t.user_id = auth.uid()
    AND t.revoked_at IS NULL
    AND t.expires_at > now()
  ORDER BY t.tier DESC, t.expires_at DESC
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.my_timeout() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_set_timeout(
  p_user_id uuid,
  p_tier smallint,
  p_minutes integer,
  p_reason text DEFAULT ''
)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  me uuid := auth.uid();
  exp timestamptz;
BEGIN
  IF NOT (public.has_permission('timeout_users') OR public.has_permission('ban_users')) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  IF p_tier NOT IN (1, 2, 3) THEN
    RAISE EXCEPTION 'invalid_tier' USING ERRCODE = 'P0001';
  END IF;
  IF p_minutes IS NULL OR p_minutes < 1 OR p_minutes > 525600 THEN
    RAISE EXCEPTION 'invalid_duration' USING ERRCODE = 'P0001';
  END IF;
  IF public.has_role(p_user_id, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'cannot_timeout_admin' USING ERRCODE = 'P0001';
  END IF;

  exp := now() + make_interval(mins => p_minutes);
  UPDATE public.user_timeouts SET revoked_at = now()
   WHERE user_id = p_user_id AND revoked_at IS NULL AND expires_at > now();

  INSERT INTO public.user_timeouts (user_id, tier, reason, expires_at, actor_id)
  VALUES (p_user_id, p_tier, left(trim(coalesce(p_reason, '')), 300), exp, me);

  INSERT INTO public.notifications (user_id, type, message, actor_id, read)
  VALUES (p_user_id, 'timeout', 'You received a Tier ' || p_tier || ' timeout until ' || to_char(exp AT TIME ZONE 'UTC', 'Mon DD HH24:MI UTC') || '.', me, false);

  INSERT INTO public.mod_log (actor_id, action, target_kind, target_id, target_label, reason)
  VALUES (me, 'timeout_tier_' || p_tier, 'user', p_user_id, p_minutes || 'm', left(trim(coalesce(p_reason, '')), 300));

  RETURN exp;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_set_timeout(uuid, smallint, integer, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_clear_timeout(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT (public.has_permission('timeout_users') OR public.has_permission('ban_users')) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  UPDATE public.user_timeouts SET revoked_at = now()
   WHERE user_id = p_user_id AND revoked_at IS NULL AND expires_at > now();
  INSERT INTO public.mod_log (actor_id, action, target_kind, target_id, target_label, reason)
  VALUES (auth.uid(), 'timeout_cleared', 'user', p_user_id, 'cleared', '');
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_clear_timeout(uuid) TO authenticated, service_role;

-- Enforce timeouts + Slop+ 200 MB limit in create_upload
CREATE OR REPLACE FUNCTION public.create_upload(title text, bytes bigint, mime text)
RETURNS TABLE(video_id uuid, source_key text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  me uuid := auth.uid();
  me_profile public.profiles;
  my_channel uuid;
  clean_title text := trim(both FROM coalesce(create_upload.title, ''));
  ext text := public.video_extension_for(create_upload.mime);
  recent int;
  new_id uuid := gen_random_uuid();
  new_key text;
  max_bytes bigint;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'not_signed_in' USING ERRCODE = 'P0001'; END IF;
  IF public.active_timeout_tier(me) >= 1 THEN RAISE EXCEPTION 'timed_out' USING ERRCODE = 'P0001'; END IF;
  IF NOT public.upload_flag_on(me) THEN RAISE EXCEPTION 'upload_off' USING ERRCODE = 'P0001'; END IF;

  SELECT * INTO me_profile FROM public.profiles p WHERE p.id = me;
  IF me_profile.id IS NULL OR NOT me_profile.onboarded OR me_profile.birthdate IS NULL THEN
    RAISE EXCEPTION 'not_onboarded' USING ERRCODE = 'P0001';
  END IF;
  IF public.age_on(me_profile.birthdate) < 13 THEN
    RAISE EXCEPTION 'too_young' USING ERRCODE = 'P0001';
  END IF;

  SELECT c.id INTO my_channel FROM public.channels c WHERE c.owner_id = me;
  IF my_channel IS NULL THEN RAISE EXCEPTION 'no_channel' USING ERRCODE = 'P0001'; END IF;

  IF char_length(clean_title) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'title_invalid' USING ERRCODE = 'P0001'; END IF;
  IF create_upload.bytes IS NULL OR create_upload.bytes < 1 THEN RAISE EXCEPTION 'file_empty' USING ERRCODE = 'P0001'; END IF;

  max_bytes := CASE WHEN public.is_slop_plus(me) THEN 209715200 ELSE 52428800 END;
  IF create_upload.bytes > max_bytes THEN RAISE EXCEPTION 'file_too_big' USING ERRCODE = 'P0001'; END IF;
  IF ext IS NULL THEN RAISE EXCEPTION 'bad_type' USING ERRCODE = 'P0001'; END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('create_upload:' || me::text, 0));
  SELECT count(*) INTO recent FROM public.videos v WHERE v.owner_id = me AND v.created_at > now() - interval '24 hours';
  IF recent >= 10 THEN RAISE EXCEPTION 'daily_limit' USING ERRCODE = 'P0001'; END IF;

  new_key := 'uploads/' || me::text || '/' || new_id::text || '/source.' || ext;
  INSERT INTO public.videos (id, channel_id, owner_id, title, source_key, source_bytes, source_mime)
  VALUES (new_id, my_channel, me, clean_title, new_key, create_upload.bytes, create_upload.mime);

  RETURN QUERY SELECT new_id, new_key;
END;
$$;

-- Enforce Tier 3 timeout & Private Video Auditing in watch_video
CREATE OR REPLACE FUNCTION public.watch_video(video_id uuid)
RETURNS TABLE(id uuid, title text, description text, visibility text, status text, is_owner boolean, created_at timestamptz, published_at timestamptz, duration_s numeric, width integer, height integer, views bigint, renditions jsonb, thumbnail_url text, hls_key text, preview_sprite_key text, channel_id uuid, channel_handle text, channel_name text, channel_avatar_url text, channel_subscriber_count integer)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    v.id, v.title, v.description, v.visibility, v.status, mine.yes,
    v.created_at, v.published_at, v.duration_s, v.width, v.height, v.views,
    CASE WHEN playable.yes THEN v.renditions END,
    CASE WHEN playable.yes THEN v.thumbnail_url END,
    CASE WHEN playable.yes THEN v.hls_key END,
    CASE WHEN playable.yes THEN v.preview_sprite_key END,
    c.id, c.handle, coalesce(nullif(c.name, ''), c.handle), c.avatar_url, c.subscriber_count
  FROM public.videos v
  JOIN public.channels c ON c.id = v.channel_id
  CROSS JOIN LATERAL (SELECT coalesce(v.owner_id = (SELECT auth.uid()), false) AS yes) mine
  CROSS JOIN LATERAL (SELECT v.status = 'ready' OR mine.yes OR public.has_permission('view_private_videos') AS yes) playable
  WHERE v.id = watch_video.video_id
    AND coalesce(public.active_timeout_tier((SELECT auth.uid())), 0) < 3
    AND (
      mine.yes
      OR public.has_permission('view_private_videos')
      OR v.visibility IN ('public', 'unlisted')
      OR (v.status = 'ready' AND v.deleted_at IS NULL AND v.removed_at IS NULL AND public.is_shared_with_me(v.id))
    );
$$;

-- 6. Private Video Auditing RPC
CREATE OR REPLACE FUNCTION public.admin_private_videos(p_query text DEFAULT '')
RETURNS TABLE(
  id uuid,
  title text,
  description text,
  visibility text,
  status text,
  thumbnail_url text,
  owner_username text,
  channel_handle text,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  q text := trim(coalesce(p_query, ''));
BEGIN
  IF NOT public.has_permission('view_private_videos') THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT v.id, v.title, v.description, v.visibility, v.status, v.thumbnail_url, p.username, c.handle, v.created_at
  FROM public.videos v
  JOIN public.profiles p ON p.id = v.owner_id
  JOIN public.channels c ON c.id = v.channel_id
  WHERE v.visibility = 'private'
    AND v.deleted_at IS NULL
    AND (q = '' OR v.title ILIKE '%' || q || '%' OR p.username ILIKE '%' || q || '%' OR c.handle ILIKE '%' || q || '%')
  ORDER BY v.created_at DESC
  LIMIT 100;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_private_videos(text) TO authenticated, service_role;

-- 7. Content & Username Overrides
CREATE OR REPLACE FUNCTION public.admin_reset_user_identity(
  p_user_id uuid,
  p_username text,
  p_display_name text,
  p_reason text DEFAULT ''
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  u text := lower(trim(coalesce(p_username, '')));
  d text := trim(coalesce(p_display_name, ''));
BEGIN
  IF NOT (public.is_admin() OR public.has_permission('edit_usernames')) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  IF u !~ '^[a-z0-9_]{3,24}$' THEN
    RAISE EXCEPTION 'username_invalid' USING ERRCODE = 'P0001';
  END IF;
  IF char_length(d) NOT BETWEEN 1 AND 50 THEN
    RAISE EXCEPTION 'display_name_invalid' USING ERRCODE = 'P0001';
  END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE lower(username) = u AND id <> p_user_id) THEN
    RAISE EXCEPTION 'username_taken' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.profiles SET username = u, display_name = d WHERE id = p_user_id;
  UPDATE public.channels SET name = d WHERE owner_id = p_user_id;

  INSERT INTO public.mod_log (actor_id, action, target_kind, target_id, target_label, reason)
  VALUES (auth.uid(), 'reset_identity', 'user', p_user_id, '@' || u || ' / ' || d, left(trim(coalesce(p_reason, '')), 300));
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_reset_user_identity(uuid, text, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_update_video_metadata(
  p_video_id uuid,
  p_title text,
  p_description text,
  p_reason text DEFAULT ''
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  t text := trim(coalesce(p_title, ''));
  d text := left(coalesce(p_description, ''), 5000);
BEGIN
  IF NOT (public.is_admin() OR public.has_permission('manage_videos')) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  IF char_length(t) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'title_invalid' USING ERRCODE = 'P0001';
  END IF;
  UPDATE public.videos SET title = t, description = d, updated_at = now() WHERE id = p_video_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE = 'P0001'; END IF;

  INSERT INTO public.mod_log (actor_id, action, target_kind, target_id, target_label, reason)
  VALUES (auth.uid(), 'override_video_metadata', 'video', p_video_id, t, left(trim(coalesce(p_reason, '')), 300));
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_update_video_metadata(uuid, text, text, text) TO authenticated, service_role;

-- 8. Deleted Comment Quarantine (30 days + restore)
ALTER TABLE public.comments ADD COLUMN IF NOT EXISTS quarantined_until timestamptz;

UPDATE public.comments
   SET quarantined_until = coalesce(removed_at, deleted_at, now()) + interval '30 days'
 WHERE (removed_at IS NOT NULL OR deleted_at IS NOT NULL)
   AND quarantined_until IS NULL;

CREATE OR REPLACE FUNCTION public.comments_quarantine_trigger()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF (NEW.removed_at IS NOT NULL OR NEW.deleted_at IS NOT NULL) AND NEW.quarantined_until IS NULL THEN
    NEW.quarantined_until := coalesce(NEW.removed_at, NEW.deleted_at, now()) + interval '30 days';
  ELSIF NEW.removed_at IS NULL AND NEW.deleted_at IS NULL THEN
    NEW.quarantined_until := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS comments_quarantine_before ON public.comments;
CREATE TRIGGER comments_quarantine_before
  BEFORE INSERT OR UPDATE ON public.comments
  FOR EACH ROW EXECUTE FUNCTION public.comments_quarantine_trigger();

CREATE OR REPLACE FUNCTION public.admin_removed_comments()
RETURNS TABLE(
  id uuid,
  video_id uuid,
  video_title text,
  author_username text,
  body text,
  removed_at timestamptz,
  deleted_at timestamptz,
  quarantined_until timestamptz
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.has_permission('manage_comments') THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT c.id, c.video_id, v.title, p.username, c.body, c.removed_at, c.deleted_at, c.quarantined_until
  FROM public.comments c
  JOIN public.videos v ON v.id = c.video_id
  JOIN public.profiles p ON p.id = c.author_id
  WHERE (c.removed_at IS NOT NULL OR c.deleted_at IS NOT NULL)
    AND coalesce(c.quarantined_until, now() + interval '1 day') > now()
  ORDER BY coalesce(c.removed_at, c.deleted_at) DESC
  LIMIT 150;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_removed_comments() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_restore_comment(p_comment_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT public.has_permission('manage_comments') THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  UPDATE public.comments
     SET removed_at = NULL, deleted_at = NULL, quarantined_until = NULL
   WHERE id = p_comment_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE = 'P0001'; END IF;

  INSERT INTO public.mod_log (actor_id, action, target_kind, target_id, target_label, reason)
  VALUES (auth.uid(), 'restore_comment', 'comment', p_comment_id, 'restored', 'Restored from 30-day quarantine');
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_restore_comment(uuid) TO authenticated, service_role;

-- 9. Alt-Account Detection (same IP/network or device fingerprint)
CREATE TABLE IF NOT EXISTS public.user_access_signals (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  ip_hash text NOT NULL,
  device_hash text NOT NULL,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, ip_hash, device_hash)
);

CREATE INDEX IF NOT EXISTS user_access_signals_ip_idx ON public.user_access_signals (ip_hash);
CREATE INDEX IF NOT EXISTS user_access_signals_device_idx ON public.user_access_signals (device_hash);

GRANT ALL ON public.user_access_signals TO service_role;
ALTER TABLE public.user_access_signals ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.admin_alt_accounts()
RETURNS TABLE(
  signal_type text,
  signal_hash text,
  account_count integer,
  accounts jsonb,
  last_seen_at timestamptz
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT (public.is_admin() OR public.has_permission('view_alt_accounts')) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  WITH by_ip AS (
    SELECT
      'network'::text AS signal_type,
      s.ip_hash AS signal_hash,
      count(DISTINCT s.user_id)::int AS account_count,
      jsonb_agg(DISTINCT jsonb_build_object('id', p.id, 'username', p.username, 'display_name', p.display_name, 'banned_at', p.banned_at)) AS accounts,
      max(s.last_seen_at) AS last_seen_at
    FROM public.user_access_signals s
    JOIN public.profiles p ON p.id = s.user_id
    WHERE s.ip_hash <> ''
    GROUP BY s.ip_hash
    HAVING count(DISTINCT s.user_id) >= 2
  ),
  by_device AS (
    SELECT
      'device'::text AS signal_type,
      s.device_hash AS signal_hash,
      count(DISTINCT s.user_id)::int AS account_count,
      jsonb_agg(DISTINCT jsonb_build_object('id', p.id, 'username', p.username, 'display_name', p.display_name, 'banned_at', p.banned_at)) AS accounts,
      max(s.last_seen_at) AS last_seen_at
    FROM public.user_access_signals s
    JOIN public.profiles p ON p.id = s.user_id
    WHERE s.device_hash <> ''
    GROUP BY s.device_hash
    HAVING count(DISTINCT s.user_id) >= 2
  )
  SELECT * FROM by_ip
  UNION ALL
  SELECT * FROM by_device
  ORDER BY last_seen_at DESC
  LIMIT 100;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_alt_accounts() TO authenticated, service_role;

-- 10. Smart Notification Cleanup (read/seen > 24h deleted; unseen preserved; plus 30-day quarantined comments purged)
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS read_at timestamptz;
UPDATE public.notifications SET read_at = created_at WHERE read = true AND read_at IS NULL;

CREATE OR REPLACE FUNCTION public.mark_notifications_read(ids uuid[] DEFAULT NULL::uuid[])
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE public.notifications n
     SET read = true, read_at = coalesce(n.read_at, now())
   WHERE n.user_id = auth.uid() AND NOT n.read AND (ids IS NULL OR n.id = ANY (ids));
$$;

CREATE OR REPLACE FUNCTION public.cleanup_read_notifications()
RETURNS TABLE(deleted_notifications integer, purged_comments integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  n_del integer := 0;
  c_del integer := 0;
BEGIN
  DELETE FROM public.notifications
   WHERE read = true
     AND coalesce(read_at, created_at) < now() - interval '24 hours';
  GET DIAGNOSTICS n_del = ROW_COUNT;

  DELETE FROM public.comments
   WHERE (removed_at IS NOT NULL OR deleted_at IS NOT NULL)
     AND quarantined_until IS NOT NULL
     AND quarantined_until <= now();
  GET DIAGNOSTICS c_del = ROW_COUNT;

  RETURN QUERY SELECT n_del, c_del;
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_read_notifications() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cleanup_read_notifications() TO service_role;