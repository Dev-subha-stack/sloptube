ALTER POLICY "Anyone can view post likes" ON public.community_post_likes TO authenticated USING (user_id = (SELECT auth.uid()));
ALTER POLICY "Anyone can view poll votes" ON public.community_post_votes TO authenticated USING (user_id = (SELECT auth.uid()));
ALTER POLICY "feature_flags are readable by everyone" ON public.feature_flags TO authenticated USING ((SELECT public.is_admin()));
REVOKE SELECT ON public.community_post_likes, public.community_post_votes, public.feature_flags FROM anon;

CREATE OR REPLACE FUNCTION public.community_poll_totals(p_post_ids uuid[])
RETURNS TABLE(post_id uuid, option_index smallint, vote_count bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT v.post_id, v.option_index, count(*)
  FROM public.community_post_votes v
  JOIN public.community_posts p ON p.id = v.post_id
  WHERE v.post_id = ANY(p_post_ids)
    AND cardinality(p_post_ids) <= 50
    AND p.poll_options IS NOT NULL
  GROUP BY v.post_id, v.option_index;
$$;
REVOKE ALL ON FUNCTION public.community_poll_totals(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.community_poll_totals(uuid[]) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.feature_flag_snapshot()
RETURNS TABLE(key text, label text, description text, mode text, users uuid[], updated_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT f.key, f.label, f.description, f.mode,
    CASE
      WHEN public.is_admin() THEN f.users
      WHEN (SELECT auth.uid()) = ANY(f.users) THEN ARRAY[(SELECT auth.uid())]
      ELSE ARRAY[]::uuid[]
    END,
    f.updated_at
  FROM public.feature_flags f
  ORDER BY f.key;
$$;
REVOKE ALL ON FUNCTION public.feature_flag_snapshot() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.feature_flag_snapshot() TO anon, authenticated, service_role;