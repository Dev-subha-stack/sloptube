-- ===== Hidden badges =====
CREATE TABLE public.profile_hidden_badges (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  badge_key text NOT NULL CHECK (char_length(badge_key) BETWEEN 1 AND 80),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, badge_key)
);
GRANT SELECT, INSERT, DELETE ON public.profile_hidden_badges TO authenticated;
GRANT ALL ON public.profile_hidden_badges TO service_role;
ALTER TABLE public.profile_hidden_badges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own hidden badges: read" ON public.profile_hidden_badges FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Own hidden badges: add" ON public.profile_hidden_badges FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Own hidden badges: remove" ON public.profile_hidden_badges FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.custom_badges()
RETURNS TABLE(username text, channel_handle text, badge_name text, badge_color text, sort_order integer, icon_emoji text, icon_image_path text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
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
    END, -60, '✦'::text, NULL::text
  FROM public.slop_plus_subscriptions s
  JOIN public.profiles p ON p.id = s.user_id AND p.banned_at IS NULL
  LEFT JOIN public.channels c ON c.owner_id = p.id
  WHERE s.expires_at > now()
    AND NOT EXISTS (SELECT 1 FROM public.profile_hidden_badges h WHERE h.user_id = p.id AND h.badge_key = 'slop_plus')
  ORDER BY 5, 3;
$$;

CREATE OR REPLACE FUNCTION public.staff_badges()
RETURNS TABLE(user_id uuid, username text, channel_handle text, badge text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  select p.id, p.username, c.handle,
    case
      when lower(coalesce(u.email, '')) = public.owner_email() then 'owner'
      when bool_or(r.role = 'admin') then 'admin'
      else 'moderator'
    end
  from public.user_roles r
  join public.profiles p on p.id = r.user_id
  join auth.users u on u.id = r.user_id
  left join public.channels c on c.owner_id = p.id
  where r.role in ('admin', 'moderator') and p.banned_at is null
    and not exists (select 1 from public.profile_hidden_badges h where h.user_id = p.id and h.badge_key = 'staff')
  group by p.id, p.username, c.handle, u.email;
$$;

-- The caller's own badges, hidden ones included, for the settings page.
CREATE OR REPLACE FUNCTION public.my_badges()
RETURNS TABLE(badge_key text, badge_name text, badge_color text, icon_emoji text, hidden boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  with me as (select (select auth.uid()) as id),
  mine as (
    select 'staff'::text as k,
           case when lower(coalesce(u.email, '')) = public.owner_email() then 'Owner'
                when bool_or(r.role = 'admin') then 'Admin' else 'Moderator' end as n,
           case when bool_or(r.role = 'admin') or lower(coalesce(u.email, '')) = public.owner_email() then '#065fd4' else '#16a34a' end as c,
           null::text as e, 1 as o
      from public.user_roles r join auth.users u on u.id = r.user_id, me
     where r.user_id = me.id and r.role in ('admin', 'moderator')
     group by u.email
    union all
    select 'role:' || cr.id::text, cr.name, cr.color, cr.icon_emoji, 2
      from public.user_custom_roles ur join public.custom_roles cr on cr.id = ur.role_id and cr.show_badge, me
     where ur.user_id = me.id
    union all
    select 'og', 'OG', '#d4af37', '👼', 3 from public.profiles p, me
     where p.id = me.id and p.created_at < '2026-11-16T00:00:00Z'::timestamptz
    union all
    select 'slop_plus', public.slop_plus_tenure_label(s.consecutive_since), '#f97316', '✦', 4
      from public.slop_plus_subscriptions s, me where s.user_id = me.id and s.expires_at > now()
  )
  select m.k, m.n, m.c, m.e,
         exists (select 1 from public.profile_hidden_badges h, me where h.user_id = me.id and h.badge_key = m.k)
    from mine m order by m.o, m.n;
$$;
REVOKE ALL ON FUNCTION public.my_badges() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_badges() TO authenticated;

-- ===== Direct message attachments =====
ALTER TABLE public.direct_messages
  ADD COLUMN IF NOT EXISTS media_path text,
  ADD COLUMN IF NOT EXISTS media_type text;
ALTER TABLE public.direct_messages DROP CONSTRAINT IF EXISTS direct_messages_body_length;
ALTER TABLE public.direct_messages ADD CONSTRAINT direct_messages_body_length CHECK (
  (deleted_at IS NOT NULL AND body = '')
  OR (char_length(btrim(body)) BETWEEN 1 AND 2000)
  OR (media_path IS NOT NULL AND char_length(body) <= 2000)
);
ALTER TABLE public.direct_messages ADD CONSTRAINT direct_messages_media_type CHECK (
  (media_path IS NULL AND media_type IS NULL) OR (media_path IS NOT NULL AND media_type IN ('image', 'video'))
);
CREATE INDEX IF NOT EXISTS direct_messages_media_path_idx ON public.direct_messages (media_path) WHERE media_path IS NOT NULL;
GRANT INSERT (media_path, media_type) ON public.direct_messages TO authenticated;

CREATE OR REPLACE FUNCTION public.dm_media_check()
RETURNS trigger LANGUAGE plpgsql SET search_path TO ''
AS $$
begin
  if new.media_path is not null and new.media_path !~ ('^' || new.sender_id::text || '/[0-9]{1,16}\.(png|jpg|webp|gif|mp4|webm)$') then
    raise exception 'dm_bad_media';
  end if;
  return new;
end;
$$;
DROP TRIGGER IF EXISTS direct_messages_media_check ON public.direct_messages;
CREATE TRIGGER direct_messages_media_check BEFORE INSERT ON public.direct_messages
  FOR EACH ROW EXECUTE FUNCTION public.dm_media_check();

CREATE OR REPLACE FUNCTION public.dm_delete(_id uuid)
RETURNS public.direct_messages
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
declare r public.direct_messages;
begin
  if auth.uid() is null then raise exception 'dm_not_signed_in'; end if;
  update public.direct_messages d
     set body = '', deleted_at = now(), edited_at = null, reactions = '{}'::jsonb, media_path = null, media_type = null
   where d.id = _id and d.sender_id = auth.uid() and d.deleted_at is null
  returning d.* into r;
  if r.id is null then raise exception 'dm_not_yours'; end if;
  return r;
end;
$$;

CREATE OR REPLACE FUNCTION public.dm_conversations()
 RETURNS TABLE(other_id uuid, username text, display_name text, avatar_url text, last_body text, last_at timestamp with time zone, last_from_me boolean, unread integer)
 LANGUAGE sql STABLE SET search_path TO ''
AS $function$
  with mine as (
    select d.*, case when d.sender_id = (select auth.uid()) then d.recipient_id else d.sender_id end as other
      from public.direct_messages d
     where (select auth.uid()) in (d.sender_id, d.recipient_id)
  ), last as (
    select distinct on (m.other) m.other, m.body, m.deleted_at, m.media_type, m.created_at, m.sender_id = (select auth.uid()) as from_me
      from mine m order by m.other, m.created_at desc
  )
  select l.other, p.username, coalesce(nullif(p.display_name, ''), p.username), p.avatar_url,
         case when l.deleted_at is not null then 'Message deleted'
              when btrim(l.body) = '' and l.media_type = 'video' then 'Video'
              when btrim(l.body) = '' and l.media_type = 'image' then 'Photo'
              else left(l.body, 140) end, l.created_at, l.from_me,
         (select count(*)::int from mine u where u.other = l.other and u.recipient_id = (select auth.uid()) and u.read_at is null and u.deleted_at is null)
    from last l join public.profiles p on p.id = l.other
   order by l.created_at desc
   limit 100;
$function$;

CREATE POLICY "dm-media: upload to own folder" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'dm-media' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY "dm-media: chat members can open" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'dm-media' AND (
    (storage.foldername(name))[1] = (SELECT auth.uid())::text
    OR EXISTS (SELECT 1 FROM public.direct_messages d WHERE d.media_path = name AND (SELECT auth.uid()) IN (d.sender_id, d.recipient_id))
  ));
CREATE POLICY "dm-media: remove own files" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'dm-media' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

-- ===== GIFs for comments =====
CREATE POLICY "gifs: upload to own folder" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'gifs' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND public.active_timeout_tier((SELECT auth.uid())) < 2);
CREATE POLICY "gifs: remove own files" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'gifs' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

-- ===== Hashtags =====
CREATE OR REPLACE FUNCTION public.video_hashtag_list(_title text, _description text, _tags text[])
RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path TO ''
AS $$
  select coalesce(array_agg(distinct t), '{}') from (
    select lower(m[1]) as t
      from regexp_matches(coalesce(_title, '') || ' ' || coalesce(_description, ''), '(?:^|[^[:alnum:]_&])#([[:alnum:]_]{2,50})', 'g') m
    union
    select lower(regexp_replace(x, '^#', '')) from unnest(coalesce(_tags, '{}')) x
  ) s where t ~ '^[[:alnum:]_]{2,50}$' and t !~ '^[0-9]+$';
$$;

CREATE OR REPLACE FUNCTION public.trending_hashtags(lim integer DEFAULT 20)
RETURNS TABLE(tag text, videos bigint, views bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  select t.tag, count(*), coalesce(sum(v.views), 0)::bigint
    from public.videos v
    cross join lateral unnest(public.video_hashtag_list(v.title, v.description, v.tags)) as t(tag)
   where v.visibility = 'public' and v.status = 'ready' and v.published_at is not null
     and v.deleted_at is null and v.removed_at is null
   group by t.tag
   order by count(*) filter (where coalesce(v.published_at, v.created_at) > now() - interval '30 days') desc,
            count(*) desc, sum(v.views) desc, t.tag
   limit least(greatest(coalesce(lim, 20), 1), 50);
$$;

CREATE OR REPLACE FUNCTION public.hashtag_videos(_tag text, lim integer DEFAULT 200)
RETURNS TABLE(id uuid, title text, duration_s numeric, thumbnail_url text, hls_key text, preview_sprite_key text, published_at timestamp with time zone, created_at timestamp with time zone, views bigint, channel_id uuid, channel_handle text, channel_name text, channel_avatar_url text, is_short boolean, has_thumb boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  select v.id, v.title, v.duration_s, v.thumbnail_url, v.hls_key, v.preview_sprite_key,
    coalesce(v.published_at, v.created_at), v.created_at, v.views,
    c.id, c.handle, coalesce(nullif(c.name, ''), c.handle), c.avatar_url, v.is_short,
    (v.thumbnail_url is not null or exists (
      select 1 from storage.objects o where o.bucket_id = 'videos'
        and o.name = 'uploads/' || v.owner_id::text || '/' || v.id::text || '/thumb-1.webp'))
  from public.videos v
  join public.channels c on c.id = v.channel_id
  where v.visibility = 'public' and v.status = 'ready' and v.published_at is not null
    and v.deleted_at is null and v.removed_at is null
    and lower(regexp_replace(coalesce(_tag, ''), '^#', '')) = any (public.video_hashtag_list(v.title, v.description, v.tags))
  order by v.views desc, v.created_at desc
  limit least(greatest(coalesce(lim, 200), 1), 500);
$$;
REVOKE ALL ON FUNCTION public.trending_hashtags(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.hashtag_videos(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.trending_hashtags(integer) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.hashtag_videos(text, integer) TO anon, authenticated, service_role;

-- ===== Collaborations =====
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check
  CHECK (type IN ('comment','reply','like','subscribe','bug','share','slop_plus_gift','timeout','ticket','application','collab'));

CREATE TABLE public.video_collaborators (
  video_id uuid NOT NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  channel_id uuid NOT NULL REFERENCES public.channels(id) ON DELETE CASCADE,
  invited_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz,
  PRIMARY KEY (video_id, channel_id)
);
CREATE INDEX video_collaborators_channel_idx ON public.video_collaborators (channel_id, status);
CREATE INDEX video_collaborators_invited_by_idx ON public.video_collaborators (invited_by);
GRANT SELECT ON public.video_collaborators TO authenticated;
GRANT ALL ON public.video_collaborators TO service_role;
ALTER TABLE public.video_collaborators ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Collab sides can read" ON public.video_collaborators FOR SELECT TO authenticated
  USING (invited_by = (SELECT auth.uid())
    OR EXISTS (SELECT 1 FROM public.channels c WHERE c.id = channel_id AND c.owner_id = (SELECT auth.uid())));

CREATE OR REPLACE FUNCTION public.collab_invite(_video uuid, _handle text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
declare me uuid := auth.uid(); v public.videos; target public.channels; mine public.channels; n int;
begin
  if me is null then raise exception 'collab_not_signed_in'; end if;
  if public.active_timeout_tier(me) >= 1 then raise exception 'timed_out'; end if;
  select * into v from public.videos x where x.id = _video and x.owner_id = me and x.deleted_at is null;
  if v.id is null then raise exception 'collab_not_your_video'; end if;
  select * into target from public.channels c
   where lower(c.handle) = lower(regexp_replace(btrim(coalesce(_handle, '')), '^@', '')) and c.suspended_at is null;
  if target.id is null then raise exception 'collab_no_channel'; end if;
  if target.owner_id = me then raise exception 'collab_self'; end if;
  if not exists (select 1 from public.profiles p where p.id = target.owner_id and p.banned_at is null) then raise exception 'collab_no_channel'; end if;
  select count(*) into n from public.video_collaborators k where k.video_id = _video and k.status <> 'declined' and k.channel_id <> target.id;
  if n >= 5 then raise exception 'collab_limit'; end if;
  insert into public.video_collaborators (video_id, channel_id, invited_by) values (_video, target.id, me)
  on conflict (video_id, channel_id) do update set status = 'pending', responded_at = null, created_at = now()
    where public.video_collaborators.status = 'declined';
  if not found then raise exception 'collab_already'; end if;
  select * into mine from public.channels c where c.id = v.channel_id;
  insert into public.notifications (user_id, type, message, video_id, actor_id)
  values (target.owner_id, 'collab', left(coalesce(nullif(mine.name, ''), mine.handle) || ' invited you to collaborate on "' || v.title || '"', 500), v.id, me);
end;
$$;

CREATE OR REPLACE FUNCTION public.collab_respond(_video uuid, _accept boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
declare me uuid := auth.uid(); k public.video_collaborators; mine public.channels; v public.videos;
begin
  if me is null then raise exception 'collab_not_signed_in'; end if;
  select * into mine from public.channels c where c.owner_id = me;
  update public.video_collaborators x
     set status = case when _accept then 'accepted' else 'declined' end, responded_at = now()
   where x.video_id = _video and x.channel_id = mine.id and x.status = 'pending'
  returning x.* into k;
  if k.video_id is null then raise exception 'collab_not_found'; end if;
  select * into v from public.videos x where x.id = _video;
  insert into public.notifications (user_id, type, message, video_id, actor_id)
  values (k.invited_by, 'collab', left(coalesce(nullif(mine.name, ''), mine.handle) || case when _accept then ' accepted' else ' declined' end || ' your collaboration on "' || v.title || '"', 500), v.id, me);
end;
$$;

CREATE OR REPLACE FUNCTION public.collab_remove(_video uuid, _channel uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'collab_not_signed_in'; end if;
  delete from public.video_collaborators k
   where k.video_id = _video and k.channel_id = _channel
     and (exists (select 1 from public.videos v where v.id = k.video_id and v.owner_id = me)
       or exists (select 1 from public.channels c where c.id = k.channel_id and c.owner_id = me));
  if not found then raise exception 'collab_not_found'; end if;
end;
$$;

-- Accepted collaborators for everyone; the video's owner also sees pending and declined ones.
CREATE OR REPLACE FUNCTION public.video_collabs(_video uuid)
RETURNS TABLE(channel_id uuid, handle text, name text, avatar_url text, status text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  select c.id, c.handle, coalesce(nullif(c.name, ''), c.handle), c.avatar_url, k.status
    from public.video_collaborators k
    join public.channels c on c.id = k.channel_id and c.suspended_at is null
    join public.videos v on v.id = k.video_id
   where k.video_id = _video
     and (k.status = 'accepted' or v.owner_id = (select auth.uid()))
   order by k.created_at;
$$;

-- Invitations sent to the caller's channel.
CREATE OR REPLACE FUNCTION public.my_collabs()
RETURNS TABLE(video_id uuid, title text, status text, created_at timestamptz, from_handle text, from_name text, visibility text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  select v.id, v.title, k.status, k.created_at, oc.handle, coalesce(nullif(oc.name, ''), oc.handle), v.visibility
    from public.video_collaborators k
    join public.channels mine on mine.id = k.channel_id and mine.owner_id = (select auth.uid())
    join public.videos v on v.id = k.video_id and v.deleted_at is null
    join public.channels oc on oc.id = v.channel_id
   where k.status <> 'declined'
   order by (k.status = 'pending') desc, k.created_at desc
   limit 200;
$$;

REVOKE ALL ON FUNCTION public.collab_invite(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.collab_respond(uuid, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.collab_remove(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.my_collabs() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.video_collabs(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.collab_invite(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.collab_respond(uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.collab_remove(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.my_collabs() TO authenticated;
GRANT EXECUTE ON FUNCTION public.video_collabs(uuid) TO anon, authenticated, service_role;

-- ===== Live streams =====
CREATE TABLE public.live_streams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id uuid NOT NULL REFERENCES public.channels(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 100),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 2000),
  youtube_id text NOT NULL CHECK (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  status text NOT NULL DEFAULT 'live' CHECK (status IN ('live', 'ended')),
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz
);
CREATE INDEX live_streams_status_idx ON public.live_streams (status, started_at DESC);
CREATE INDEX live_streams_channel_idx ON public.live_streams (channel_id);
CREATE INDEX live_streams_owner_idx ON public.live_streams (owner_id);
GRANT SELECT ON public.live_streams TO anon, authenticated;
GRANT INSERT (channel_id, owner_id, title, description, youtube_id) ON public.live_streams TO authenticated;
GRANT UPDATE (title, description, status, ended_at) ON public.live_streams TO authenticated;
GRANT DELETE ON public.live_streams TO authenticated;
GRANT ALL ON public.live_streams TO service_role;
ALTER TABLE public.live_streams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can see live streams" ON public.live_streams FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Channel owners go live" ON public.live_streams FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.channels c WHERE c.id = channel_id AND c.owner_id = (SELECT auth.uid()) AND c.suspended_at IS NULL)
    AND public.active_timeout_tier((SELECT auth.uid())) < 1
  );
CREATE POLICY "Owners and admins change live streams" ON public.live_streams FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()) OR public.is_admin())
  WITH CHECK (owner_id = (SELECT auth.uid()) OR public.is_admin());
CREATE POLICY "Owners and admins delete live streams" ON public.live_streams FOR DELETE TO authenticated
  USING (owner_id = (SELECT auth.uid()) OR public.is_admin());

-- One live stream per channel: going live again ends the earlier one.
CREATE OR REPLACE FUNCTION public.live_streams_one_per_channel()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
begin
  update public.live_streams s set status = 'ended', ended_at = now()
   where s.channel_id = new.channel_id and s.status = 'live';
  return new;
end;
$$;
CREATE TRIGGER live_streams_one_per_channel BEFORE INSERT ON public.live_streams
  FOR EACH ROW EXECUTE FUNCTION public.live_streams_one_per_channel();
REVOKE ALL ON FUNCTION public.live_streams_one_per_channel() FROM PUBLIC, anon, authenticated;