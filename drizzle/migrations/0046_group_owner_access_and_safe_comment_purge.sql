CREATE OR REPLACE FUNCTION public.can_access_group(_group_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.group_chats g
    WHERE g.id = _group_id
      AND (
        g.kind = 'global_all'
        OR g.owner_id = _user_id
        OR (g.kind = 'global_slop_plus' AND (public.is_slop_plus(_user_id) OR public.has_role(_user_id, 'admin'::public.app_role)))
        OR EXISTS (SELECT 1 FROM public.group_chat_members m WHERE m.group_id = g.id AND m.user_id = _user_id)
      )
  );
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

  RETURN QUERY SELECT n_del, c_del;
END;
$$;
REVOKE ALL ON FUNCTION public.cleanup_read_notifications() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_read_notifications() TO service_role;