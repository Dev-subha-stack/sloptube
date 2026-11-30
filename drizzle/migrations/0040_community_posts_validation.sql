REVOKE INSERT, UPDATE ON public.community_posts FROM authenticated;
GRANT INSERT (channel_id, author_id, body, image_path, poll_options) ON public.community_posts TO authenticated;
CREATE OR REPLACE FUNCTION public.community_post_validate()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE option_value jsonb;
BEGIN
  IF NEW.image_path IS NOT NULL AND NEW.image_path !~ ('^' || NEW.author_id::text || '/[0-9]{1,16}\.(png|jpg|jpeg|webp|gif)$') THEN
    RAISE EXCEPTION 'post_image_invalid';
  END IF;
  IF NEW.poll_options IS NOT NULL THEN
    IF jsonb_typeof(NEW.poll_options) <> 'array' OR jsonb_array_length(NEW.poll_options) NOT BETWEEN 2 AND 5 THEN
      RAISE EXCEPTION 'post_poll_invalid';
    END IF;
    FOR option_value IN SELECT value FROM jsonb_array_elements(NEW.poll_options) LOOP
      IF jsonb_typeof(option_value) <> 'string' OR char_length(trim(option_value #>> '{}')) NOT BETWEEN 1 AND 80 THEN
        RAISE EXCEPTION 'post_poll_invalid';
      END IF;
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER community_post_validate_before BEFORE INSERT OR UPDATE ON public.community_posts FOR EACH ROW EXECUTE FUNCTION public.community_post_validate();
CREATE OR REPLACE FUNCTION public.community_poll_vote_validate()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE options jsonb;
BEGIN
  SELECT poll_options INTO options FROM public.community_posts WHERE id = NEW.post_id;
  IF options IS NULL OR NEW.option_index < 0 OR NEW.option_index >= jsonb_array_length(options) THEN
    RAISE EXCEPTION 'post_vote_invalid';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER community_poll_vote_validate_before BEFORE INSERT OR UPDATE ON public.community_post_votes FOR EACH ROW EXECUTE FUNCTION public.community_poll_vote_validate();