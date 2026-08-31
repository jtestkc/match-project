'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { gsap } from 'gsap';
import {
  Check,
  Copy,
  Link2,
  LogOut,
  Music,
  Pause,
  Play,
  Radio,
  Search,
  Send,
  Share2,
  SkipBack,
  SkipForward,
  Users,
  Zap,
} from 'lucide-react';
import { WebRTCManager } from '../player/webrtc';
import RippleButton from '../../../components/RippleButton';
import { getApiUrl, getClientId, saveSession, wsConnect } from '../../../lib/session';

declare global {
  interface Window {
    YT: {
      Player: new (el: HTMLElement | string, config: Record<string, unknown>) => unknown;
    };
    onYouTubeIframeAPIReady: () => void;
  }
}

interface YouTubePlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  loadVideoById: (videoId: string, startSeconds?: number) => void;
  cueVideoById: (videoId: string, startSeconds?: number) => void;
  unMute: () => void;
  destroy?: () => void;
}

interface User {
  username: string;
  isHost: boolean;
  clientId?: string;
}

interface ChatMessage {
  id: string;
  username: string;
  message: string;
}

interface VideoResult {
  id: string;
  title: string;
  author: string;
  thumbnail: string;
}

interface Toast {
  id: string;
  message: string;
  type: 'info' | 'error' | 'leave';
}

const YT_PLAYING = 1;
const YT_PAUSED = 2;
const YT_BUFFERING = 3;
const YT_ENDED = 0;

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds)) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function HostPage() {
  const router = useRouter();

  const [username, setUsername] = useState('');
  const [requirePin, setRequirePin] = useState(false);
  const [pin, setPin] = useState('');
  const [maxUsers, setMaxUsers] = useState(10);
  const [creating, setCreating] = useState(false);

  const [sessionId, setSessionId] = useState('');
  const [wsConnected, setWsConnected] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [copied, setCopied] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [inviteCopied, setInviteCopied] = useState(false);
  const [generatingInvite, setGeneratingInvite] = useState(false);

  const [videoId, setVideoId] = useState('');
  const [videoTitle, setVideoTitle] = useState('');
  const [videoAuthor, setVideoAuthor] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playerReady, setPlayerReady] = useState(false);
  const [isSeeking, setIsSeeking] = useState(false);

  const [searchMode, setSearchMode] = useState<'video' | 'music'>('music');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<VideoResult[]>([]);
  const [searching, setSearching] = useState(false);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [toasts, setToasts] = useState<Toast[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const rtcRef = useRef<WebRTCManager | null>(null);
  const playerRef = useRef<YouTubePlayer | null>(null);
  const ytMountRef = useRef<HTMLDivElement>(null);
  const isPlayingRef = useRef(false);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const studioRef = useRef<HTMLDivElement>(null);
  const clientIdRef = useRef('');
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const connectRef = useRef<(() => void) | null>(null);

  const showToast = (message: string, type: Toast['type'] = 'info') => {
    const id = Date.now().toString() + Math.random().toString(36).slice(2, 5);
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  };

  useEffect(() => {
    clientIdRef.current = getClientId();
  }, []);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages]);

useEffect(
     () => () => {
       if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
       wsRef.current?.close();
       rtcRef.current?.disconnectAll();
     },
     [],
   );

  // Entrance stagger
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !studioRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('[data-gsap]', {
        y: 26,
        opacity: 0,
        duration: 0.7,
        ease: 'power3.out',
        stagger: 0.1,
      });
    }, studioRef);
    return () => ctx.revert();
  }, [sessionId]);

  const sendSync = (command: string, overrideVideoId?: string, overridePosition?: number) => {
    const activeVideo = overrideVideoId || videoId;
    const pos = playerRef.current?.getCurrentTime?.() ?? currentTime;
    const payload: Record<string, unknown> = {
      type: 'sync',
      command,
      state: command === 'play' ? 'playing' : command === 'pause' ? 'paused' : isPlayingRef.current ? 'playing' : 'paused',
    };
    if (activeVideo) {
      payload.videoId = activeVideo;
      payload.videoTitle = videoTitle;
      payload.videoAuthor = videoAuthor;
      if (overridePosition !== undefined) payload.position = overridePosition;
      else if (command === 'skipforward') payload.position = Math.min(pos + 10, duration || pos + 10);
      else if (command === 'skipback') payload.position = Math.max(pos - 10, 0);
      else payload.position = command === 'seek' ? currentTime : pos;
    }
    rtcRef.current?.broadcastSync(payload);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
    if (command === 'play') {
      setIsPlaying(true);
      isPlayingRef.current = true;
    } else if (command === 'pause') {
      setIsPlaying(false);
      isPlayingRef.current = false;
    }
  };

  const connect = () => {
    const ws = wsConnect();
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
      reconnectAttemptRef.current = 0;
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      const rejoinCode = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('session') : null;
      if (rejoinCode) {
        ws.send(
          JSON.stringify({
            type: 'join',
            sessionId: rejoinCode.toUpperCase(),
            username: username.trim(),
            pin: requirePin ? pin : null,
            clientId: clientIdRef.current,
          }),
        );
      } else {
        ws.send(
          JSON.stringify({
            type: 'create',
            username: username.trim(),
            pin: requirePin ? pin : null,
            maxUsers,
            clientId: clientIdRef.current,
          }),
        );
      }
    };

    ws.onerror = () => {
      setCreating(false);
      showToast('Could not reach the server. Check your connection', 'error');
    };

    ws.onclose = (event) => {
      setWsConnected(false);
      if (event.code === 1008 || event.code === 4401) {
        setCreating(false);
        showToast('Session expired — please sign in again', 'error');
      } else {
        const attempt = reconnectAttemptRef.current;
        const delay = Math.min(1000 * Math.pow(2, attempt), 30000);
        reconnectTimerRef.current = window.setTimeout(() => {
          reconnectAttemptRef.current++;
          connectRef.current?.();
        }, delay);
      }
    };

    ws.onmessage = (event) => {
      let data: Record<string, unknown> & { type?: string };
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }

      switch (data.type) {
        case 'created': {
          const sid = String(data.sessionId || '');
          setSessionId(sid);
          setCreating(false);
          const serverUsers = (data.users as User[] | undefined) || [];
          setUsers(
            serverUsers.length
              ? serverUsers
              : [{ username: String(data.username || username), isHost: true, clientId: String(data.clientId || '') }],
          );
          saveSession({ sessionId: sid, username: username.trim(), isHost: true });
          if (!rtcRef.current && wsRef.current) {
            rtcRef.current = new WebRTCManager(wsRef.current);
          }
          break;
        }
        case 'user_joined': {
          const list = (data.users as User[]) || [];
          setUsers(list);
          if (rtcRef.current) {
            list.forEach((u) => {
              if (!u.isHost && u.clientId && !rtcRef.current!.hasPeer(u.clientId)) {
                rtcRef.current!.connectToPeer(u.clientId, true);
              }
            });
          }
          if (data.username && data.username !== username) {
            showToast(`${data.username} joined the session`);
          }
          break;
        }
        case 'user_left': {
          setUsers((data.users as User[]) || []);
          if (data.username) showToast(`${data.username} left the session`, 'leave');
          break;
        }
        case 'chat':
          setChatMessages((prev) => [
            ...prev,
            {
              id: Date.now().toString() + Math.random().toString(36).slice(2, 5),
              username: String(data.username || ''),
              message: String(data.message || ''),
            },
          ]);
          break;
        case 'host_transferred':
          setUsers((data.users as User[]) || []);
          break;
        case 'error':
          setCreating(false);
          showToast(String(data.message || 'Something went wrong'), 'error');
          break;
        case 'offer':
          rtcRef.current?.handleOffer(String(data.sender), data.offer as RTCSessionDescriptionInit);
          break;
        case 'answer':
          rtcRef.current?.handleAnswer(String(data.sender), data.answer as RTCSessionDescriptionInit);
          break;
        case 'ice-candidate':
          rtcRef.current?.handleIceCandidate(String(data.sender), data.candidate as RTCIceCandidateInit);
          break;
        case 'request_sync':
          sendSync(isPlayingRef.current ? 'play' : 'pause');
          break;
        default:
          break;
      }
    };
  };
  connectRef.current = connect;

  const createSession = () => {
    if (!username.trim()) {
      showToast('Enter your name to start');
      return;
    }
    if (requirePin && pin.length !== 4) {
      showToast('Enter a 4-digit PIN to continue');
      return;
    }
    setCreating(true);
    connect();
    window.setTimeout(() => setCreating((c) => (sessionId ? false : c)), 8000);
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(sessionId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('Copy is not available in this browser', 'error');
    }
  };

  const runSearch = async () => {
    if (!query.trim()) return;
    setSearching(true);
    setResults([]);
    try {
      const endpoint = searchMode === 'music' ? '/api/youtube/music-search' : '/api/youtube/search';
      const res = await fetch(`${getApiUrl()}${endpoint}?q=${encodeURIComponent(query.trim())}`);
      const data = await res.json();
      if (Array.isArray(data.videos)) {
        setResults(data.videos as VideoResult[]);
        if (data.videos.length === 0) showToast('No results found');
      } else if (data.error) {
        showToast(String(data.error), 'error');
      }
    } catch {
      showToast('Search is unavailable right now', 'error');
    } finally {
      setSearching(false);
    }
  };

  const selectTrack = (result: VideoResult) => {
    setVideoId(result.id);
    setVideoTitle(result.title);
    setVideoAuthor(result.author);
    setResults([]);
    setQuery('');
    setIsPlaying(true);
    isPlayingRef.current = true;
    sendSync('play', result.id);
    showToast(`Now playing ${result.title}`);
  };

  const togglePlay = () => sendSync(isPlaying ? 'pause' : 'play');

  const skip = (delta: number) => {
    const next = Math.max(0, Math.min(duration || currentTime + delta, currentTime + delta));
    setCurrentTime(next);
    playerRef.current?.seekTo(next, true);
    sendSync(delta > 0 ? 'skipforward' : 'skipback', undefined, next);
  };

  const onSeekCommit = (value: number) => {
    setIsSeeking(false);
    setCurrentTime(value);
    playerRef.current?.seekTo(value, true);
    sendSync('seek', undefined, value);
  };

  const sendChat = () => {
    const message = chatInput.trim();
    if (!message || wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: 'chat', message }));
    setChatInput('');
  };

  const leave = () => {
    wsRef.current?.send(JSON.stringify({ type: 'disconnect' }));
    wsRef.current?.close();
    router.push('/');
  };

  const generateInvite = async () => {
    try {
      setGeneratingInvite(true);
      const res = await fetch(`${getApiUrl()}/api/spaces/${sessionId}/invite`, { method: 'POST' });
      const data = await res.json();
      if (data.invite) {
        setInviteCode(data.invite.code);
      } else {
        showToast('Failed to create invite link', 'error');
      }
    } catch {
      showToast('Could not create invite link', 'error');
    } finally {
      setGeneratingInvite(false);
    }
  };

  const shareSession = async () => {
    const shareUrl = inviteCode
      ? `${window.location.origin}/join?invite=${inviteCode}`
      : `${window.location.origin}/join?session=${sessionId}`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'Join my BEAT-Match session', url: shareUrl });
        return;
      } catch { /* user cancelled */ }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setInviteCopied(true);
      window.setTimeout(() => setInviteCopied(false), 1800);
    } catch {
      showToast('Copy is not available in this browser', 'error');
    }
  };

  // YouTube player lifecycle
  useEffect(() => {
    if (!sessionId || !ytMountRef.current) return;
    const mount = ytMountRef.current;
    if (playerRef.current) return;

    const target = document.createElement('div');
    target.style.width = '100%';
    target.style.height = '100%';
    mount.appendChild(target);

    const initPlayer = () => {
      if (playerRef.current) return;
      playerRef.current = new window.YT.Player(target, {
        height: '100%',
        width: '100%',
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          modestbranding: 1,
          playsinline: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: (e: { target: YouTubePlayer }) => {
            setPlayerReady(true);
            e.target.unMute?.();
          },
          onStateChange: (e: { data: number }) => {
            if (e.data === YT_PLAYING && !isPlayingRef.current) {
              setIsPlaying(true);
              isPlayingRef.current = true;
              sendSync('play');
            } else if ((e.data === YT_PAUSED || e.data === YT_ENDED) && isPlayingRef.current) {
              setIsPlaying(false);
              isPlayingRef.current = false;
              sendSync('pause');
            }
          },
        },
      }) as YouTubePlayer;
    };

    if (!window.YT) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(tag);
      window.onYouTubeIframeAPIReady = initPlayer;
    } else {
      initPlayer();
    }

    return () => {
      playerRef.current?.destroy?.();
      playerRef.current = null;
      mount.innerHTML = '';
      setPlayerReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  // Load track when it changes
  useEffect(() => {
    if (!playerRef.current || !playerReady || !videoId) return;
    if (isPlayingRef.current) playerRef.current.loadVideoById(videoId);
    else playerRef.current.cueVideoById(videoId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId, playerReady]);

  // Apply play/pause
  useEffect(() => {
    if (!playerRef.current || !playerReady || !videoId) return;
    const state = playerRef.current.getPlayerState();
    if (isPlaying && state !== YT_PLAYING && state !== YT_BUFFERING) playerRef.current.playVideo();
    else if (!isPlaying && state === YT_PLAYING) playerRef.current.pauseVideo();
  }, [isPlaying, videoId, playerReady]);

  // Track progress
  useEffect(() => {
    const interval = window.setInterval(() => {
      const p = playerRef.current;
      if (isSeeking || !p) return;
      if (typeof p.getPlayerState !== 'function') return;
      const dur = p.getDuration();
      if (dur > 0) setDuration(dur);
      if (p.getPlayerState() === YT_PLAYING) {
        setCurrentTime(p.getCurrentTime() || 0);
      }
    }, 500);
    return () => window.clearInterval(interval);
  }, [isSeeking, playerReady]);

  // Heartbeat
  useEffect(() => {
    if (!isPlaying || !videoId) return;
    const interval = window.setInterval(() => sendSync('heartbeat'), 1000);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, videoId]);

  if (!sessionId) {
    return (
      <div className="auth-wrap fade-in">
        <div className="toast-container">
          {toasts.map((t) => (
            <div key={t.id} className={`toast toast-${t.type}`}>
              {t.message}
            </div>
          ))}
        </div>

        <div className="auth-card">
          <div className="auth-head">
            <h1>Host a session</h1>
            <p>Create a room and share the code with your listeners.</p>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="host-name">
              Your name
            </label>
            <input
              id="host-name"
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value.slice(0, 20))}
              onKeyDown={(e) => e.key === 'Enter' && createSession()}
              placeholder="Your name"
              maxLength={20}
            />
          </div>

          <div className="switch-row">
            <span>
              <span className="switch-title">Private session</span>
              <span className="switch-desc">Require a PIN to join</span>
            </span>
            <button
              type="button"
              className="switch"
              data-on={requirePin}
              aria-pressed={requirePin}
              aria-label="Toggle private session"
              onClick={() => {
                setRequirePin((v) => !v);
                setPin('');
              }}
            >
              <span className="knob" />
            </button>
          </div>

          {requirePin && (
            <div className="field">
              <label className="field-label" htmlFor="host-pin">
                4-digit PIN
              </label>
              <input
                id="host-pin"
                className="input input-pin"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="0000"
                inputMode="numeric"
                maxLength={4}
              />
            </div>
          )}

          <div className="field">
            <span className="field-label">Max listeners — {maxUsers}</span>
            <div className="chip-row">
              {[2, 5, 10, 15, 20].map((n) => (
                <button key={n} type="button" className="chip" data-on={maxUsers === n} onClick={() => setMaxUsers(n)}>
                  {n}
                </button>
              ))}
            </div>
          </div>

          <RippleButton block loading={creating} onClick={createSession}>
            <Radio size={16} aria-hidden="true" />
            Create session
          </RippleButton>
        </div>
      </div>
    );
  }

  const spinning = isPlaying && Boolean(videoId);

  return (
    <div className="studio fade-in" ref={studioRef}>
      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            {t.message}
          </div>
        ))}
      </div>

      <div className="studio-bar" data-gsap>
        <div className="studio-code">
          <span className="overline">Code</span>
          <span className="code">{sessionId}</span>
          <button type="button" className="icon-btn" onClick={copyCode} aria-label="Copy session code">
            {copied ? <Check size={15} /> : <Copy size={15} />}
          </button>
        </div>
        <div className="share-row" style={{ margin: 0 }}>
          {!inviteCode ? (
            <button type="button" className="icon-btn" onClick={generateInvite} disabled={generatingInvite} aria-label="Generate invite link" title="Generate invite link">
              <Share2 size={15} />
            </button>
          ) : (
            <button type="button" className="icon-btn" onClick={shareSession} aria-label="Share invite link" title="Share invite link">
              {inviteCopied ? <Check size={15} /> : <Share2 size={15} />}
            </button>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginLeft: 'auto' }}>
          <span className="pill">
            <Users size={13} /> {users.length} {users.length === 1 ? 'listener' : 'listeners'}
          </span>
          <span className="status-dot" data-on={wsConnected} aria-label={wsConnected ? 'Connected' : 'Disconnected'} />
          <button type="button" className="btn btn-danger" style={{ padding: '9px 18px' }} onClick={leave}>
            <LogOut size={14} aria-hidden="true" />
            Leave
          </button>
        </div>
      </div>
      {inviteCode && (
        <div className="studio-hint" data-gsap style={{ marginTop: -10, padding: '10px 18px' }}>
          <div className="hint-icon" aria-hidden="true">
            <Link2 size={16} />
          </div>
          <div>
            <p style={{ fontSize: 13 }}>
              Invite link: <code style={{ color: 'var(--accent)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                {window.location.origin}/join?invite={inviteCode}
              </code>
            </p>
          </div>
        </div>
      )}

      <div className="studio-hint" data-gsap>
        <div className="hint-icon" aria-hidden="true">
          <Zap size={18} />
        </div>
        <div>
          <h4>How sync works</h4>
          <p>
            Your playback is broadcast to every listener in real time over WebRTC and WebSocket. Hit play and the whole room
            follows the same frame.
          </p>
          <div className="share-note">
            <Link2 size={14} aria-hidden="true" />
            Share this code — friends join at /join and drop in on the exact same beat.
          </div>
        </div>
      </div>

      <div className="studio-grid">
        {/* Search + queue */}
        <section className="panel" aria-label="Search music" data-gsap>
          <div className="panel-title">
            <span>Find music</span>
          </div>
          <div className="search-row">
            <div className="seg" role="group" aria-label="Search mode">
              <button type="button" data-on={searchMode === 'music'} onClick={() => setSearchMode('music')}>
                Music
              </button>
              <button type="button" data-on={searchMode === 'video'} onClick={() => setSearchMode('video')}>
                Video
              </button>
            </div>
          </div>
          <div className="chat-input" style={{ marginTop: 8 }}>
            <input
              className="input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && runSearch()}
              placeholder="Search a track or artist"
              aria-label="Search query"
            />
            <RippleButton variant="ghost" loading={searching} onClick={runSearch} aria-label="Search">
              <Search size={16} aria-hidden="true" />
            </RippleButton>
          </div>

          <div className="result-list">
            {searching
              ? [0, 1, 2, 3].map((i) => (
                  <div key={i} className="result">
                    <div className="skeleton" style={{ width: 84, height: 48 }} />
                    <div style={{ flex: 1 }}>
                      <div className="skeleton" style={{ height: 12, width: '80%', marginBottom: 8 }} />
                      <div className="skeleton" style={{ height: 10, width: '40%' }} />
                    </div>
                  </div>
                ))
              : results.map((r) => (
                  <button key={r.id} type="button" className="result" onClick={() => selectTrack(r)} style={{ textAlign: 'left' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={r.thumbnail} alt="" />
                    <div style={{ flex: 1 }}>
                      <div className="r-title">{r.title}</div>
                      <div className="r-author">{r.author}</div>
                    </div>
                  </button>
                ))}
            {!searching && results.length === 0 && (
              <div className="chat-empty" style={{ margin: '32px auto' }}>
                Search to build your queue
              </div>
            )}
          </div>
        </section>

        {/* Now playing */}
        <section className="panel now-playing" aria-label="Now playing" data-gsap>
          <div className="panel-title" style={{ width: '100%' }}>
            <span>Now playing</span>
          </div>
          <div className={`vinyl ${spinning ? 'spinning' : ''}`}>
            <div className="vinyl-label">
              {videoId ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`https://img.youtube.com/vi/${videoId}/mqdefault.jpg`} alt="" />
              ) : (
                <Music size={26} color="var(--text-secondary)" />
              )}
            </div>
            <span className="vinyl-hole" />
          </div>

          <div className="track-name">{videoTitle || 'No track selected'}</div>
          <div className="track-sub">{videoId ? (isPlaying ? 'Playing' : 'Paused') : 'Pick a song to begin'}</div>
          <div className="np-channel">{videoAuthor || (videoId ? 'Live session' : '—')}</div>

          <input
            type="range"
            className="seekbar"
            min={0}
            max={duration || 100}
            value={currentTime}
            disabled={!videoId}
            onChange={(e) => setCurrentTime(parseFloat(e.target.value))}
            onMouseDown={() => setIsSeeking(true)}
            onTouchStart={() => setIsSeeking(true)}
            onMouseUp={(e) => onSeekCommit(parseFloat((e.target as HTMLInputElement).value))}
            onTouchEnd={(e) => onSeekCommit(parseFloat((e.target as HTMLInputElement).value))}
            aria-label="Seek"
          />
          <div className="time-row">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>

          <div className="transport">
            <button type="button" className="t-btn" disabled={!videoId} onClick={() => skip(-10)} aria-label="Back 10 seconds">
              <SkipBack size={17} />
            </button>
            <button type="button" className="t-btn t-play" disabled={!videoId} onClick={togglePlay} aria-label={isPlaying ? 'Pause' : 'Play'}>
              {isPlaying ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" style={{ marginLeft: 2 }} />}
            </button>
            <button type="button" className="t-btn" disabled={!videoId} onClick={() => skip(10)} aria-label="Forward 10 seconds">
              <SkipForward size={17} />
            </button>
          </div>

          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              width: 1,
              height: 1,
              overflow: 'hidden',
              opacity: 0,
              pointerEvents: 'none',
            }}
          >
            <div ref={ytMountRef} />
          </div>
        </section>

        {/* Chat */}
        <section className="panel" aria-label="Live chat" data-gsap>
          <div className="panel-title">
            <span>Live chat</span>
            <span style={{ color: 'var(--accent)' }}>{users.length} online</span>
          </div>
          <div className="chat">
            <div className="chat-scroll" ref={chatScrollRef}>
              {chatMessages.length === 0 ? (
                <div className="chat-empty">No messages yet</div>
              ) : (
                chatMessages.map((m) => (
                  <div key={m.id} className="chat-msg">
                    <span className={`c-name ${m.username === username ? 'self' : ''}`}>{m.username}</span>
                    <span className="c-body">{m.message}</span>
                  </div>
                ))
              )}
            </div>
            <div className="chat-input">
              <input
                className="input"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendChat()}
                placeholder="Message the room"
                aria-label="Chat message"
              />
              <RippleButton onClick={sendChat} disabled={!chatInput.trim()} aria-label="Send message">
                <Send size={16} aria-hidden="true" />
              </RippleButton>
            </div>
          </div>
        </section>
      </div>

      <div className="tips-row" data-gsap>
        <div className="tip">
          <h5>Start the room</h5>
          <p>Pick a track and everyone connected hears it instantly, in sync.</p>
        </div>
        <div className="tip">
          <h5>Keep control</h5>
          <p>Pause, seek or skip — the new state pushes to every listener at once.</p>
        </div>
        <div className="tip">
          <h5>Stay together</h5>
          <p>If the host leaves, a listener is promoted so the music never stops.</p>
        </div>
      </div>
    </div>
  );
}
