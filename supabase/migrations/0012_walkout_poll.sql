create table public.walkout_poll (
  id boolean primary key default true check (id),
  clips jsonb not null check (jsonb_typeof(clips) = 'array'),
  closed_at timestamptz
);

create table public.walkout_votes (
  id uuid primary key,
  clip_id text not null,
  voter_name text not null check (char_length(voter_name) between 1 and 80),
  created_at timestamptz not null default now()
);

alter table public.walkout_poll enable row level security;
alter table public.walkout_votes enable row level security;
revoke all on public.walkout_poll, public.walkout_votes from public, anon, authenticated, service_role;

insert into public.walkout_poll (clips) values ('[
  {"id":"kutaiseli-instrumental","title":"მე ქუთაისელი ვარ","artist":"შავი პრინცი","version":"Instrumental","length":"0:35","lang":"ka"},
  {"id":"krezus-skins","title":"SKINS","artist":"KREZUS","version":"0:45–1:20","length":"0:35"},
  {"id":"neon-getting-around","title":"Getting Around","artist":"Neon","version":"Piet Bervoets & Benno De Goey Mix · 2:17–2:52","length":"0:35"},
  {"id":"klubb-kings","title":"It''s Time 2 Get Funky","artist":"Da Klubb Kings","version":"Klubb Mix · 2:50–3:25","length":"0:35"},
  {"id":"hypnotize","title":"Hypnotize","artist":"The Notorious B.I.G.","version":"Intro","length":"0:32"}
]'::jsonb);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('walkout-audio', 'walkout-audio', false, 2000000, array['audio/mpeg']);

create function public.walkout_poll_state(p_include_names boolean)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('closed', closed_at is not null, 'clips', clips)
    || case when closed_at is not null then jsonb_build_object('results', coalesce((
      select jsonb_object_agg(clip_id, votes) from (
        select clip_id, count(*) as votes from public.walkout_votes group by clip_id
      ) totals
    ), '{}'::jsonb)) else '{}'::jsonb end
    || case when closed_at is not null and p_include_names then jsonb_build_object('ballots', coalesce((
      select jsonb_agg(jsonb_build_object('clipId', clip_id, 'name', voter_name) order by created_at, id)
      from public.walkout_votes
    ), '[]'::jsonb)) else '{}'::jsonb end
  from public.walkout_poll where id;
$$;

create function public.walkout_cast_vote(p_id uuid, p_clip text, p_name text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  poll public.walkout_poll;
begin
  -- Accept simultaneous votes. Closing waits for any in-progress vote to finish.
  select * into strict poll from public.walkout_poll where id for share;
  if p_id is null or coalesce(char_length(btrim(p_name)), 0) not between 1 and 80
    or not exists (select 1 from jsonb_array_elements(poll.clips) clip where clip->>'id' = p_clip) then
    return 'invalid';
  end if;

  if poll.closed_at is null then
    insert into public.walkout_votes (id, clip_id, voter_name)
    values (p_id, p_clip, btrim(p_name)) on conflict (id) do nothing;
  end if;

  if exists (select 1 from public.walkout_votes where id = p_id and clip_id = p_clip and voter_name = btrim(p_name)) then
    return 'saved';
  end if;
  if poll.closed_at is not null then return 'closed'; end if;
  return 'invalid';
end;
$$;

create function public.walkout_close_poll()
returns void language sql security definer set search_path = '' as $$
  update public.walkout_poll set closed_at = now() where id and closed_at is null;
$$;

revoke all on function public.walkout_poll_state(boolean), public.walkout_cast_vote(uuid, text, text),
  public.walkout_close_poll() from public, anon, authenticated;
grant execute on function public.walkout_poll_state(boolean), public.walkout_cast_vote(uuid, text, text),
  public.walkout_close_poll() to service_role;
