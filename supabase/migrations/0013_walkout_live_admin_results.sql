-- The edge function sets p_include_names only after verifying an admin session.
create or replace function public.walkout_poll_state(p_include_names boolean)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('closed', closed_at is not null, 'clips', clips)
    || case when closed_at is not null or p_include_names then jsonb_build_object('results', coalesce((
      select jsonb_object_agg(clip_id, votes) from (
        select clip_id, count(*) as votes from public.walkout_votes group by clip_id
      ) totals
    ), '{}'::jsonb)) else '{}'::jsonb end
    || case when p_include_names then jsonb_build_object('ballots', coalesce((
      select jsonb_agg(jsonb_build_object('clipId', clip_id, 'name', voter_name) order by created_at, id)
      from public.walkout_votes
    ), '[]'::jsonb)) else '{}'::jsonb end
  from public.walkout_poll where id;
$$;
