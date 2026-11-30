DROP POLICY IF EXISTS "Authors and staff can delete community posts" ON public.community_posts;
CREATE POLICY "Authors and admins can delete community posts"
  ON public.community_posts
  FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = author_id OR public.is_admin());

DROP POLICY IF EXISTS "Authors and staff can update community posts" ON public.community_posts;
CREATE POLICY "Authors and admins can update community posts"
  ON public.community_posts
  FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = author_id OR public.is_admin())
  WITH CHECK ((SELECT auth.uid()) = author_id OR public.is_admin());

DROP POLICY IF EXISTS "Comment authors, post authors, and staff can delete post comments" ON public.community_post_comments;
DROP POLICY IF EXISTS "Comment authors, post authors, and staff can delete post commen" ON public.community_post_comments;
CREATE POLICY "Comment authors, post authors, and admins can delete post comments"
  ON public.community_post_comments
  FOR DELETE
  TO authenticated
  USING (
    (SELECT auth.uid()) = author_id
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.community_posts p
      WHERE p.id = community_post_comments.post_id
        AND p.author_id = (SELECT auth.uid())
    )
  );