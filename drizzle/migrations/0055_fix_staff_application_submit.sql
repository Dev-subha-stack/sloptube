CREATE OR REPLACE FUNCTION public.has_pending_application(_user uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.staff_applications a WHERE a.applicant_id = _user AND a.status = 'pending');
$$;
REVOKE EXECUTE ON FUNCTION public.has_pending_application(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_pending_application(uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "Users submit own applications" ON public.staff_applications;
CREATE POLICY "Users submit own applications" ON public.staff_applications FOR INSERT TO authenticated
  WITH CHECK (
    applicant_id = (SELECT auth.uid())
    AND EXISTS (SELECT 1 FROM public.staff_application_config c WHERE c.enabled AND c.mode = 'native')
    AND NOT public.has_pending_application((SELECT auth.uid()))
  );