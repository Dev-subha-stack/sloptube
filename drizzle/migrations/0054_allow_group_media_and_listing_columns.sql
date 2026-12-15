GRANT INSERT (media_path, media_type) ON public.group_chat_messages TO authenticated;
GRANT UPDATE (is_public, description) ON public.group_chats TO authenticated;