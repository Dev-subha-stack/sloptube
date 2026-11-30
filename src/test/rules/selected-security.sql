-- Execute against the connected database with the read-query tool.
-- Every division fails if its concrete access rule regresses.
SELECT
  1 / (EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'community_post_likes'
      AND cmd = 'SELECT' AND roles = ARRAY['authenticated']::name[]
      AND qual = '(user_id = ( SELECT auth.uid() AS uid))'
  )::int) AS likes_owner_only,
  1 / (EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'community_post_votes'
      AND cmd = 'SELECT' AND roles = ARRAY['authenticated']::name[]
      AND qual = '(user_id = ( SELECT auth.uid() AS uid))'
  )::int) AS votes_owner_only,
  1 / (EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'feature_flags'
      AND cmd = 'SELECT' AND roles = ARRAY['authenticated']::name[]
      AND qual = '( SELECT is_admin() AS is_admin)'
  )::int) AS flags_admin_only,
  1 / (EXISTS (
    SELECT 1 FROM pg_proc WHERE oid = 'public.feature_flag_snapshot()'::regprocedure
      AND prosecdef AND proconfig = ARRAY['search_path=""']::text[]
  )::int) AS snapshot_fixed_search_path,
  1 / ((NOT EXISTS (
    SELECT 1 FROM information_schema.role_table_grants
    WHERE grantee = 'anon' AND table_schema = 'public'
      AND table_name IN ('community_post_likes', 'community_post_votes', 'feature_flags')
      AND privilege_type = 'SELECT'
  ))::int) AS anonymous_raw_reads_revoked;