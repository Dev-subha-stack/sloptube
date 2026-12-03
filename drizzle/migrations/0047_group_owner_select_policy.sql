DROP POLICY IF EXISTS "View accessible groups" ON public.group_chats;
CREATE POLICY "View accessible groups" ON public.group_chats FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()) OR public.can_access_group(id, (SELECT auth.uid())));