DO $$
DECLARE definition text;
BEGIN
  SELECT pg_get_functiondef('public.create_upload(text,bigint,text)'::regprocedure) INTO definition;
  IF position('ELSE 52428800 END' in definition) = 0 THEN
    RAISE EXCEPTION 'Expected upload limit not found; refusing unrelated changes';
  END IF;
  EXECUTE replace(definition, 'ELSE 52428800 END', 'ELSE 104857600 END');
END;
$$;