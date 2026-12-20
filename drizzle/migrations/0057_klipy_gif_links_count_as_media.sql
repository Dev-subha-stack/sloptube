-- Recognise KLIPY GIF media URLs in the same Slop+ Community-chat rule.
-- Existing Gifsnap and uploaded GIF URLs remain supported.
CREATE OR REPLACE FUNCTION public.group_message_media_check()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE k text;
BEGIN
  IF TG_OP = 'UPDATE' AND (new.media_path IS DISTINCT FROM old.media_path OR new.media_type IS DISTINCT FROM old.media_type) THEN
    RAISE EXCEPTION 'group_bad_media';
  END IF;
  IF new.media_path IS NOT NULL AND TG_OP = 'INSERT'
     AND new.media_path !~ ('^' || new.group_id::text || '/' || new.sender_id::text || '/[0-9]{1,16}\.(png|jpg|webp|gif|mp4|webm)$') THEN
    RAISE EXCEPTION 'group_bad_media';
  END IF;
  IF (TG_OP = 'INSERT' AND new.media_path IS NOT NULL)
     OR ((new.body LIKE '%/api/public/images/gifs/%'
          OR new.body ILIKE '%media.gifsnap.com/%'
          OR new.body ~* 'https://static(1|2)?\.klipy\.com/')
         AND (TG_OP = 'INSERT' OR new.body IS DISTINCT FROM old.body)) THEN
    SELECT g.kind INTO k FROM public.group_chats g WHERE g.id = new.group_id;
    IF k = 'global_all' AND NOT (public.is_slop_plus(new.sender_id) OR public.has_role(new.sender_id, 'admin'::public.app_role)) THEN
      RAISE EXCEPTION 'group_media_slop_plus';
    END IF;
  END IF;
  RETURN new;
END $$;
REVOKE EXECUTE ON FUNCTION public.group_message_media_check() FROM public, anon, authenticated;
