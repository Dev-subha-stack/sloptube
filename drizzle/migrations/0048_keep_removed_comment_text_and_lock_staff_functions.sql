CREATE TABLE IF NOT EXISTS public.removed_comment_bodies (
  comment_id uuid PRIMARY KEY REFERENCES public.comments(id) ON DELETE CASCADE,
  body text NOT NULL,
  saved_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.removed_comment_bodies TO service_role;
ALTER TABLE public.removed_comment_bodies ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.comments_quarantine_trigger()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF (NEW.removed_at IS NOT NULL OR NEW.deleted_at IS NOT NULL) THEN
    IF NEW.quarantined_until IS NULL THEN
      NEW.quarantined_until := coalesce(NEW.removed_at, NEW.deleted_at, now()) + interval '30 days';
    END IF;
    IF TG_OP = 'UPDATE' AND OLD.removed_at IS NULL AND OLD.deleted_at IS NULL AND coalesce(OLD.body, '') <> '' THEN
      INSERT INTO public.removed_comment_bodies (comment_id, body) VALUES (OLD.id, OLD.body)
      ON CONFLICT (comment_id) DO NOTHING;
    END IF;
  ELSE
    NEW.quarantined_until := NULL;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.comments_quarantine_trigger() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_removed_comments()
RETURNS TABLE(id uuid, video_id uuid, video_title text, author_username text, body text, removed_at timestamptz, deleted_at timestamptz, quarantined_until timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.has_permission('manage_comments') THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT c.id, c.video_id, v.title, p.username, coalesce(b.body, c.body), c.removed_at, c.deleted_at, c.quarantined_until
  FROM public.comments c
  JOIN public.videos v ON v.id = c.video_id
  JOIN public.profiles p ON p.id = c.author_id
  LEFT JOIN public.removed_comment_bodies b ON b.comment_id = c.id
  WHERE (c.removed_at IS NOT NULL OR c.deleted_at IS NOT NULL)
    AND coalesce(c.quarantined_until, now() + interval '1 day') > now()
  ORDER BY coalesce(c.removed_at, c.deleted_at) DESC
  LIMIT 150;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_restore_comment(p_comment_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  saved text;
  current_body text;
BEGIN
  IF NOT public.has_permission('manage_comments') THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  SELECT c.body INTO current_body FROM public.comments c WHERE c.id = p_comment_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE = 'P0001'; END IF;
  SELECT b.body INTO saved FROM public.removed_comment_bodies b WHERE b.comment_id = p_comment_id;
  IF coalesce(saved, current_body, '') = '' THEN
    RAISE EXCEPTION 'no_text' USING ERRCODE = 'P0001';
  END IF;
  UPDATE public.comments
     SET removed_at = NULL, deleted_at = NULL, quarantined_until = NULL, body = coalesce(nullif(saved, ''), body)
   WHERE id = p_comment_id;
  DELETE FROM public.removed_comment_bodies WHERE comment_id = p_comment_id;
  INSERT INTO public.mod_log (actor_id, action, target_kind, target_id, target_label, reason)
  VALUES (auth.uid(), 'restore_comment', 'comment', p_comment_id, left(coalesce(saved, current_body), 200), 'Restored from 30-day quarantine');
END;
$$;

CREATE OR REPLACE FUNCTION public.cleanup_read_notifications()
RETURNS TABLE(deleted_notifications integer, purged_comments integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  n_del integer := 0;
  c_del integer := 0;
BEGIN
  DELETE FROM public.notifications
   WHERE read = true AND coalesce(read_at, created_at) < now() - interval '24 hours';
  GET DIAGNOSTICS n_del = ROW_COUNT;

  DELETE FROM public.comments c
   WHERE (c.removed_at IS NOT NULL OR c.deleted_at IS NOT NULL)
     AND c.quarantined_until IS NOT NULL AND c.quarantined_until <= now()
     AND NOT EXISTS (SELECT 1 FROM public.comments r WHERE r.parent_id = c.id AND r.deleted_at IS NULL AND r.removed_at IS NULL);
  GET DIAGNOSTICS c_del = ROW_COUNT;

  DELETE FROM public.removed_comment_bodies WHERE saved_at < now() - interval '30 days';

  RETURN QUERY SELECT n_del, c_del;
END;
$$;

REVOKE ALL ON FUNCTION public.active_timeout_tier(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_alt_accounts() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_clear_timeout(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_private_videos(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_removed_comments() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_reset_user_identity(uuid, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_resolve_dm_report(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_restore_comment(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_timeout(uuid, smallint, integer, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_update_video_metadata(uuid, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_access_group(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_manage_group(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_slop_plus(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.my_timeout() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.report_dm_message(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.slop_plus_grant(uuid, text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.slop_plus_status(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.slop_plus_update_price(text, integer) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.active_timeout_tier(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_alt_accounts() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_clear_timeout(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_private_videos(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_removed_comments() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_reset_user_identity(uuid, text, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_resolve_dm_report(uuid, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_restore_comment(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_set_timeout(uuid, smallint, integer, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_update_video_metadata(uuid, text, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_access_group(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_manage_group(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_slop_plus(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.my_timeout() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.report_dm_message(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.slop_plus_grant(uuid, text, boolean) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.slop_plus_status(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.slop_plus_update_price(text, integer) TO authenticated, service_role;