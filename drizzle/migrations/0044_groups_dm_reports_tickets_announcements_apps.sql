-- 1. Group Chats (User Group Chats + Official Global Groups)
CREATE TABLE IF NOT EXISTS public.group_chats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 60),
  avatar_path text,
  theme_color text NOT NULL DEFAULT '#1d9bf0' CHECK (theme_color ~ '^#[0-9a-fA-F]{6}$'),
  owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  kind text NOT NULL DEFAULT 'user' CHECK (kind IN ('user', 'global_all', 'global_slop_plus')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.group_chats TO authenticated;
GRANT ALL ON public.group_chats TO service_role;
ALTER TABLE public.group_chats ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.group_chat_members (
  group_id uuid NOT NULL REFERENCES public.group_chats(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.group_chat_members TO authenticated;
GRANT ALL ON public.group_chat_members TO service_role;
ALTER TABLE public.group_chat_members ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.group_chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.group_chats(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS group_chat_messages_group_created_idx ON public.group_chat_messages (group_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.group_chat_messages TO authenticated;
GRANT ALL ON public.group_chat_messages TO service_role;
ALTER TABLE public.group_chat_messages ENABLE ROW LEVEL SECURITY;

-- Helper to check group access without recursive RLS
CREATE OR REPLACE FUNCTION public.can_access_group(_group_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.group_chats g
    WHERE g.id = _group_id
      AND (
        g.kind = 'global_all'
        OR (g.kind = 'global_slop_plus' AND (public.is_slop_plus(_user_id) OR public.has_role(_user_id, 'admin'::public.app_role)))
        OR EXISTS (SELECT 1 FROM public.group_chat_members m WHERE m.group_id = g.id AND m.user_id = _user_id)
      )
  );
$$;

GRANT EXECUTE ON FUNCTION public.can_access_group(uuid, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.can_manage_group(_group_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.group_chats g
    WHERE g.id = _group_id
      AND (
        public.has_role(_user_id, 'admin'::public.app_role)
        OR g.owner_id = _user_id
        OR EXISTS (SELECT 1 FROM public.group_chat_members m WHERE m.group_id = g.id AND m.user_id = _user_id AND m.role IN ('owner', 'admin'))
      )
  );
$$;

GRANT EXECUTE ON FUNCTION public.can_manage_group(uuid, uuid) TO authenticated, service_role;

DROP POLICY IF EXISTS "View accessible groups" ON public.group_chats;
CREATE POLICY "View accessible groups" ON public.group_chats FOR SELECT TO authenticated
  USING (public.can_access_group(id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "Users create own user groups" ON public.group_chats;
CREATE POLICY "Users create own user groups" ON public.group_chats FOR INSERT TO authenticated
  WITH CHECK (kind = 'user' AND owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Group managers update groups" ON public.group_chats;
CREATE POLICY "Group managers update groups" ON public.group_chats FOR UPDATE TO authenticated
  USING (public.can_manage_group(id, (SELECT auth.uid())))
  WITH CHECK (public.can_manage_group(id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "Group owners delete user groups" ON public.group_chats;
CREATE POLICY "Group owners delete user groups" ON public.group_chats FOR DELETE TO authenticated
  USING (kind = 'user' AND (owner_id = (SELECT auth.uid()) OR public.is_admin()));

DROP POLICY IF EXISTS "View group members" ON public.group_chat_members;
CREATE POLICY "View group members" ON public.group_chat_members FOR SELECT TO authenticated
  USING (public.can_access_group(group_id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "Managers add group members" ON public.group_chat_members;
CREATE POLICY "Managers add group members" ON public.group_chat_members FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_group(group_id, (SELECT auth.uid())) OR user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Managers update group members" ON public.group_chat_members;
CREATE POLICY "Managers update group members" ON public.group_chat_members FOR UPDATE TO authenticated
  USING (public.can_manage_group(group_id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "Members leave or managers remove" ON public.group_chat_members;
CREATE POLICY "Members leave or managers remove" ON public.group_chat_members FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.can_manage_group(group_id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "View group messages" ON public.group_chat_messages;
CREATE POLICY "View group messages" ON public.group_chat_messages FOR SELECT TO authenticated
  USING (public.can_access_group(group_id, (SELECT auth.uid())));

DROP POLICY IF EXISTS "Send group messages" ON public.group_chat_messages;
CREATE POLICY "Send group messages" ON public.group_chat_messages FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = (SELECT auth.uid())
    AND public.can_access_group(group_id, (SELECT auth.uid()))
    AND public.active_timeout_tier((SELECT auth.uid())) < 2
  );

DROP POLICY IF EXISTS "Delete own or managed group messages" ON public.group_chat_messages;
CREATE POLICY "Delete own or managed group messages" ON public.group_chat_messages FOR UPDATE TO authenticated
  USING (sender_id = (SELECT auth.uid()) OR public.can_manage_group(group_id, (SELECT auth.uid())));

-- Seed the 2 persistent official global groups
INSERT INTO public.group_chats (name, theme_color, kind)
SELECT 'SlopTube Community', '#1d9bf0', 'global_all'
WHERE NOT EXISTS (SELECT 1 FROM public.group_chats WHERE kind = 'global_all');

INSERT INTO public.group_chats (name, theme_color, kind)
SELECT 'Slop+ Lounge', '#f97316', 'global_slop_plus'
WHERE NOT EXISTS (SELECT 1 FROM public.group_chats WHERE kind = 'global_slop_plus');

-- Storage RLS for group-avatars
DROP POLICY IF EXISTS "Authenticated upload group avatars" ON storage.objects;
CREATE POLICY "Authenticated upload group avatars"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'group-avatars');

DROP POLICY IF EXISTS "Authenticated update group avatars" ON storage.objects;
CREATE POLICY "Authenticated update group avatars"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'group-avatars');

-- 2. DM Reporting (captures last 10 messages of the conversation)
CREATE TABLE IF NOT EXISTS public.dm_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reported_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message_id uuid REFERENCES public.direct_messages(id) ON DELETE SET NULL,
  reason text NOT NULL CHECK (char_length(trim(reason)) BETWEEN 1 AND 500),
  context_messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'dismissed', 'actioned')),
  resolution text,
  resolved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.dm_reports TO authenticated;
GRANT ALL ON public.dm_reports TO service_role;
ALTER TABLE public.dm_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Reporters and staff view DM reports" ON public.dm_reports;
CREATE POLICY "Reporters and staff view DM reports" ON public.dm_reports FOR SELECT TO authenticated
  USING (reporter_id = (SELECT auth.uid()) OR public.has_permission('manage_reports') OR public.is_admin());

CREATE OR REPLACE FUNCTION public.report_dm_message(p_message_id uuid, p_reason text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  me uuid := auth.uid();
  msg public.direct_messages;
  other_id uuid;
  clean_reason text := left(trim(coalesce(p_reason, '')), 500);
  ctx jsonb;
  new_id uuid;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'not_signed_in' USING ERRCODE = 'P0001'; END IF;
  IF clean_reason = '' THEN RAISE EXCEPTION 'reason_required' USING ERRCODE = 'P0001'; END IF;

  SELECT * INTO msg FROM public.direct_messages WHERE id = p_message_id;
  IF msg.id IS NULL OR (msg.sender_id <> me AND msg.recipient_id <> me) THEN
    RAISE EXCEPTION 'not_found' USING ERRCODE = 'P0001';
  END IF;
  other_id := CASE WHEN msg.sender_id = me THEN msg.recipient_id ELSE msg.sender_id END;

  SELECT coalesce(jsonb_agg(row_to_json(sub) ORDER BY sub.created_at ASC), '[]'::jsonb)
    INTO ctx
  FROM (
    SELECT m.id, m.sender_id, p.username AS sender_username, p.display_name AS sender_name, m.body, m.created_at, (m.id = p_message_id) AS reported
    FROM public.direct_messages m
    JOIN public.profiles p ON p.id = m.sender_id
    WHERE (m.sender_id = me AND m.recipient_id = other_id)
       OR (m.sender_id = other_id AND m.recipient_id = me)
    ORDER BY m.created_at DESC
    LIMIT 10
  ) sub;

  INSERT INTO public.dm_reports (reporter_id, reported_user_id, message_id, reason, context_messages)
  VALUES (me, msg.sender_id, p_message_id, clean_reason, ctx)
  RETURNING id INTO new_id;

  RETURN new_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.report_dm_message(uuid, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_resolve_dm_report(p_report_id uuid, p_status text, p_resolution text DEFAULT '')
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT (public.is_admin() OR public.has_permission('manage_reports')) THEN
    RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501';
  END IF;
  IF p_status NOT IN ('dismissed', 'actioned') THEN
    RAISE EXCEPTION 'invalid_status' USING ERRCODE = 'P0001';
  END IF;
  UPDATE public.dm_reports
     SET status = p_status,
         resolution = left(trim(coalesce(p_resolution, '')), 300),
         resolved_by = auth.uid(),
         resolved_at = now()
   WHERE id = p_report_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_resolve_dm_report(uuid, text, text) TO authenticated, service_role;

-- 3. Support Ticket System
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject text NOT NULL CHECK (char_length(trim(subject)) BETWEEN 1 AND 120),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'answered', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.support_tickets TO authenticated;
GRANT ALL ON public.support_tickets TO service_role;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Ticket owner and authorized staff view tickets" ON public.support_tickets;
CREATE POLICY "Ticket owner and authorized staff view tickets" ON public.support_tickets FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_admin() OR public.has_permission('manage_tickets'));

DROP POLICY IF EXISTS "Users open own tickets" ON public.support_tickets;
CREATE POLICY "Users open own tickets" ON public.support_tickets FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Owner or ticket staff update tickets" ON public.support_tickets;
CREATE POLICY "Owner or ticket staff update tickets" ON public.support_tickets FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_admin() OR public.has_permission('manage_tickets'));

CREATE TABLE IF NOT EXISTS public.support_ticket_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 2000),
  is_staff_reply boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.support_ticket_messages TO authenticated;
GRANT ALL ON public.support_ticket_messages TO service_role;
ALTER TABLE public.support_ticket_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "View own or staff ticket messages" ON public.support_ticket_messages;
CREATE POLICY "View own or staff ticket messages" ON public.support_ticket_messages FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR public.has_permission('manage_tickets')
    OR EXISTS (SELECT 1 FROM public.support_tickets t WHERE t.id = ticket_id AND t.user_id = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "Reply to own or staff tickets" ON public.support_ticket_messages;
CREATE POLICY "Reply to own or staff tickets" ON public.support_ticket_messages FOR INSERT TO authenticated
  WITH CHECK (
    author_id = (SELECT auth.uid())
    AND (
      public.is_admin()
      OR public.has_permission('manage_tickets')
      OR EXISTS (SELECT 1 FROM public.support_tickets t WHERE t.id = ticket_id AND t.user_id = (SELECT auth.uid()))
    )
  );

-- 4. Enhanced Announcements
ALTER TABLE public.announcements
  ADD COLUMN IF NOT EXISTS display_mode text NOT NULL DEFAULT 'banner' CHECK (display_mode IN ('banner', 'overlay')),
  ADD COLUMN IF NOT EXISTS media_path text,
  ADD COLUMN IF NOT EXISTS media_type text CHECK (media_type IS NULL OR media_type IN ('image', 'video')),
  ADD COLUMN IF NOT EXISTS starts_at timestamptz,
  ADD COLUMN IF NOT EXISTS expires_at timestamptz;

ALTER TABLE public.announcements DROP CONSTRAINT IF EXISTS announcements_kind_check;
ALTER TABLE public.announcements ADD CONSTRAINT announcements_kind_check
  CHECK (kind IN ('update', 'updates', 'feature', 'fix', 'maintenance', 'casual', 'suggestion'));

DROP POLICY IF EXISTS "Staff manage announcement media" ON storage.objects;
CREATE POLICY "Staff manage announcement media"
  ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'announcements' AND (public.is_admin() OR public.has_permission('post_announcements')))
  WITH CHECK (bucket_id = 'announcements' AND (public.is_admin() OR public.has_permission('post_announcements')));

-- 5. Mod/Staff Applications
CREATE TABLE IF NOT EXISTS public.staff_application_config (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  enabled boolean NOT NULL DEFAULT false,
  mode text NOT NULL DEFAULT 'native' CHECK (mode IN ('native', 'google_form')),
  google_form_url text,
  title text NOT NULL DEFAULT 'Staff & Moderator Application',
  description text NOT NULL DEFAULT 'Apply to help moderate and grow the SlopTube community.',
  questions jsonb NOT NULL DEFAULT '["Why do you want to join the SlopTube staff team?", "How active are you on SlopTube each week?", "Tell us about any prior moderation experience."]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.staff_application_config TO anon, authenticated;
GRANT UPDATE ON public.staff_application_config TO authenticated;
GRANT ALL ON public.staff_application_config TO service_role;
ALTER TABLE public.staff_application_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view application config" ON public.staff_application_config;
CREATE POLICY "Anyone can view application config" ON public.staff_application_config FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Staff update application config" ON public.staff_application_config;
CREATE POLICY "Staff update application config" ON public.staff_application_config FOR UPDATE TO authenticated
  USING (public.is_admin() OR public.has_permission('manage_applications'))
  WITH CHECK (public.is_admin() OR public.has_permission('manage_applications'));

INSERT INTO public.staff_application_config (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.staff_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  applicant_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  answers jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewer_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewer_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);

GRANT SELECT, INSERT, UPDATE ON public.staff_applications TO authenticated;
GRANT ALL ON public.staff_applications TO service_role;
ALTER TABLE public.staff_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Applicants and staff view applications" ON public.staff_applications;
CREATE POLICY "Applicants and staff view applications" ON public.staff_applications FOR SELECT TO authenticated
  USING (applicant_id = (SELECT auth.uid()) OR public.is_admin() OR public.has_permission('manage_applications'));

DROP POLICY IF EXISTS "Users submit own applications" ON public.staff_applications;
CREATE POLICY "Users submit own applications" ON public.staff_applications FOR INSERT TO authenticated
  WITH CHECK (applicant_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Staff review applications" ON public.staff_applications;
CREATE POLICY "Staff review applications" ON public.staff_applications FOR UPDATE TO authenticated
  USING (public.is_admin() OR public.has_permission('manage_applications'));