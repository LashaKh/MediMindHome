update public.walkout_poll
set clips = clips || '[{
  "id":"insurgent-2024",
  "title":"INSURGENT 2024",
  "artist":"Trap / rap beat",
  "version":"0:05–0:40",
  "length":"0:35"
}]'::jsonb
where id and closed_at is null
  and not clips @> '[{"id":"insurgent-2024"}]'::jsonb;
