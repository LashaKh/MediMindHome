import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAdminStore } from '../store/useAdminStore';
import './WalkoutPoll.css';

const projectUrl = import.meta.env.VITE_SUPABASE_URL || 'https://kvsqtolsjggpyvdtdpss.supabase.co';
const endpoint = `${projectUrl}/functions/v1/walkout-poll`;

interface Clip {
  id: string;
  artist: string;
  title: string;
  version: string;
  length: string;
  lang?: string;
  audio?: string;
}

interface Poll {
  closed: boolean;
  clips: Clip[];
  results?: Record<string, number>;
  ballots?: { clipId: string; name: string }[];
}

async function request<T>(body: object, token?: string): Promise<T> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout?.(15000),
  });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

export default function WalkoutPoll({ manage = false }: { manage?: boolean }) {
  const session = useAdminStore((state) => state.jwt);
  const token = manage && useAdminStore.getState().isValid() ? session : null;
  const [poll, setPoll] = useState<Poll>();
  const [attempt, setAttempt] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [name, setName] = useState('');
  const [selected, setSelected] = useState('');
  const [message, setMessage] = useState('');
  const [working, setWorking] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const voteId = useRef('');
  const currentAudio = useRef<HTMLAudioElement>();

  useEffect(() => {
    const previous = document.title;
    document.title = manage ? 'Manage walkout voting | MediMind' : 'Pick the walkout song | MediMind';
    return () => { document.title = previous; };
  }, [manage]);

  useEffect(() => {
    if (manage && !token) return;
    let active = true;
    let loading = false;
    async function load() {
      if (loading) return;
      loading = true;
      try {
        const state = await request<Poll>({ action: manage ? 'admin' : 'state' }, token ?? undefined);
        if (!active) return;
        setPoll((current) => manage && current?.closed && !state.closed ? current : state);
        setLoadError('');
        if (state.closed) window.clearInterval(timer);
      } catch (error) {
        if (!active) return;
        if (error instanceof Error && error.message === '401' && manage) useAdminStore.getState().clear();
        else setLoadError('The poll could not load. Try again.');
      } finally {
        loading = false;
      }
    }
    const timer = manage ? window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 10_000) : undefined;
    void load();
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [attempt, manage, token]);

  async function vote(event: FormEvent) {
    event.preventDefault();
    if (working || !name.trim() || !selected) return;
    voteId.current ||= crypto.randomUUID();
    setWorking(true);
    setMessage('');
    try {
      await request({ action: 'vote', name: name.trim(), clipId: selected, id: voteId.current });
      voteId.current = '';
      setSelected('');
      setMessage('Vote saved. Pick a clip to vote again.');
    } catch (error) {
      if (error instanceof Error && error.message === '409') {
        setPoll(undefined);
        setAttempt((value) => value + 1);
      } else {
        setMessage('Your vote could not be confirmed. Please try again.');
      }
    } finally {
      setWorking(false);
    }
  }

  async function close() {
    if (working || !token) return;
    setWorking(true);
    setMessage('');
    try {
      setPoll(await request<Poll>({ action: 'close' }, token));
      setConfirmClose(false);
    } catch (error) {
      if (error instanceof Error && error.message === '401') useAdminStore.getState().clear();
      else setMessage('Closing could not be confirmed. Please try again.');
    } finally {
      setWorking(false);
    }
  }

  const canVote = Boolean(poll && !poll.closed && !manage);
  const TrackLabel = canVote ? 'label' : 'span';

  return (
    <main className="wp-page">
      <header className="wp-hero">
        <div className="wp-container">
          <h1 className="mm-display">{manage ? 'Manage walkout voting' : 'Pick the walkout song'}</h1>
          {!manage && <p>Picture the walk to the stage. Listen to the clips and vote for the one you’d want to hear.</p>}
        </div>
      </header>

      <div className="wp-container wp-content">
        {manage && !token ? <Link to="/admin?next=/admin/walkout" className="wp-button">Sign in as admin</Link>
          : loadError && !poll ? <div role="alert"><p>{loadError}</p><button type="button" className="wp-button" onClick={() => {
            setLoadError('');
            setAttempt((value) => value + 1);
          }}>Try again</button></div>
          : !poll ? <p role="status">Loading the poll…</p>
          : (
            <form className="wp-grid" onSubmit={vote}>
              <fieldset className="wp-playlist" disabled={working}>
                <legend>{poll.closed ? 'Final results' : manage ? 'Live results' : 'Choose one clip'}</legend>
                {manage && !poll.closed && <p className="wp-details" role="status">{loadError ? 'Could not refresh the totals. Retrying automatically.' : 'Refreshes every 10 seconds.'}</p>}
                <ul>
                  {poll.clips.map((clip) => {
                    const count = poll.results?.[clip.id] ?? 0;
                    return (
                      <li key={clip.id} className={`wp-track${selected === clip.id && canVote ? ' wp-selected' : ''}`}>
                        <TrackLabel className="wp-track-label">
                          {canVote && <input type="radio" name="clip" value={clip.id} checked={selected === clip.id} required onChange={() => {
                            setSelected(clip.id);
                            setMessage('');
                            voteId.current = '';
                          }} />}
                          <span><strong lang={clip.lang}>{clip.title}</strong><span className="wp-details"><span lang={clip.lang}>{clip.artist}</span> · {clip.version}</span></span>
                        </TrackLabel>
                        {clip.audio && <audio controls preload="none" controlsList="nodownload" src={clip.audio}
                          aria-label={`Listen to ${clip.title}, ${clip.version}`} onPlay={(event) => {
                            if (currentAudio.current !== event.currentTarget) currentAudio.current?.pause();
                            currentAudio.current = event.currentTarget;
                          }} />}
                        {manage || poll.closed
                          ? <span className="wp-track-value">{count} {count === 1 ? 'vote' : 'votes'}</span>
                          : <span className="wp-track-value" aria-label={`Duration ${clip.length}`}>{clip.length}</span>}
                      </li>
                    );
                  })}
                </ul>
              </fieldset>

              {canVote && <section className="wp-ballot" aria-labelledby="wp-vote-heading">
                <h2 id="wp-vote-heading">Cast your vote</h2>
                <label className="wp-name">Your name<input autoComplete="name" value={name} maxLength={80} required disabled={working} onChange={(event) => {
                  setName(event.target.value);
                  setMessage('');
                  voteId.current = '';
                }} /></label>
                <button className="wp-button" type="submit" disabled={working || !name.trim() || !selected}>{working ? 'Saving…' : 'Vote'}</button>
                <p>You can vote more than once. Results appear when voting closes. Your name is visible only to the organizer.</p>
                <p role="status">{message}</p>
              </section>}

              {manage && <aside className="wp-admin">
                {!poll.closed && <section className="wp-ballot" aria-labelledby="wp-manage-heading">
                  <h2 id="wp-manage-heading">Voting is open</h2>
                  <p>{confirmClose ? 'This will stop new votes and publish the totals for everyone with the link.' : 'The public page will show the totals once voting closes.'}</p>
                  {confirmClose ? (
                    <div className="wp-actions">
                      <button type="button" className="wp-button" disabled={working} onClick={close}>{working ? 'Closing…' : 'Close and publish'}</button>
                      <button type="button" className="wp-secondary" disabled={working} onClick={() => setConfirmClose(false)}>Cancel</button>
                    </div>
                  ) : <button type="button" className="wp-button" onClick={() => setConfirmClose(true)}>Close voting</button>}
                  <p role="status">{message}</p>
                </section>}
                <section className="wp-ballot" aria-labelledby="wp-ballots-heading">
                  <h2 id="wp-ballots-heading">Named ballots</h2>
                  {poll.ballots?.length ? <ul className="wp-names">{poll.ballots.map((ballot, index) => {
                    const clip = poll.clips.find(({ id }) => id === ballot.clipId);
                    return <li key={`${ballot.clipId}-${index}`}><strong>{ballot.name}</strong><span>{clip?.title} · {clip?.version}</span></li>;
                  })}</ul> : <p>{poll.closed ? 'No votes were cast.' : 'No votes yet.'}</p>}
                </section>
              </aside>}
            </form>
          )}
      </div>
    </main>
  );
}
