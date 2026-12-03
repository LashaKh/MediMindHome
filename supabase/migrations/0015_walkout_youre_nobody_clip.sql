update public.walkout_poll
set clips = clips || '[{
  "id":"biggie-youre-nobody",
  "title":"You''re Nobody (Til Somebody Kills You)",
  "artist":"Biggie Smalls",
  "version":"0:05–0:40",
  "length":"0:35"
}]'::jsonb
where id and closed_at is null
  and not clips @> '[{"id":"biggie-youre-nobody"}]'::jsonb;
