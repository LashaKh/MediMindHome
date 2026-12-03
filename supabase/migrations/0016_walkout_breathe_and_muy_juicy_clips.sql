update public.walkout_poll
set clips = clips || '[{
  "id":"prodigy-breathe",
  "title":"Breathe",
  "artist":"The Prodigy",
  "version":"0:00–0:35",
  "length":"0:35"
}]'::jsonb
where id and closed_at is null
  and not clips @> '[{"id":"prodigy-breathe"}]'::jsonb;

update public.walkout_poll
set clips = clips || '[{
  "id":"muy-juicy-tranquilo",
  "title":"Muy Juicy Tranquilo",
  "artist":"Notorious B.I.G. ft. Gramatik",
  "version":"0:00–0:35",
  "length":"0:35"
}]'::jsonb
where id and closed_at is null
  and not clips @> '[{"id":"muy-juicy-tranquilo"}]'::jsonb;
