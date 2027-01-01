-- Optional setup for admin media uploads. Review and run once in Supabase SQL Editor.
-- Creates only the dedicated public-read bucket; does not alter existing tables or data.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('game-media', 'game-media', true, 20971520, array['image/*','audio/*','video/*'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
-- No anonymous upload policy is created. Uploads are performed by the authenticated server using its service key.
