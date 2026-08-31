'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { gsap } from 'gsap';
import {
  Check,
  Copy,
  LogIn,
  LogOut,
  MessageCircle,
  Music,
  Pause,
  Play,
  Send,
  Share2,
  SkipBack,
  SkipForward,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { WebRTCManager } from './webrtc';
import RippleButton from '../../../components/RippleButton';
import { getClientId, saveSession, wsConnect } from '../../../lib/session';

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
  getVolume: () => number;
  setVolume: (v: number) => void;
  loadVideoById: (videoId: string, startSeconds?: number) => void;
  cueVideoById: (videoId: string, startSeconds?: number) => void;
  unMute: () => void;
  mute: () => void;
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

function PlayerContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [username, setUsername] = useState(searchParams.get('username') || '');
  const [sessionCode, setSessionCode] = useState(searchParams.get('session') || '');
  const [pin, setPin] = useState('');
  const [connecting, setConnecting] = useState(false);

  const [connected, setConnected] = useState(false);
  const [wsConnected, setWsConnected] = useState(false);
  const [users, setUsers] = useState<User[]>([]);
  const [isHost, setIsHost] = useState(false);
  const [copied, setCopied] = useState(false);

  const [videoId, setVideoId] = useState('');
  const [videoTitle, setVideoTitle] = useState('');
  const [videoAuthor, setVideoAuthor] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playerReady, setPlayerReady] = useState(false);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [volume, setVolume] = useState(100);
  const [audioHint, setAudioHint] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);

const wsRef = useRef<WebSocket | null>(null);
  const rtcRef = useRef<WebRTCManager | null>(null);
  const playerRef = useRef<YouTubePlayer | null>(null);
  const ytMountRef = useRef<HTMLDivElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const isPlayingRef = useRef(false);
  const videoIdRef = useRef('');
  const usernameRef = useRef(username);
  const sessionCodeRef = useRef(sessionCode);
  const clientIdRef = useRef('');
  const shellRef = useRef<HTMLDivElement | null>(null);
  const volumeRef = useRef(100);
  const positionRef = useRef(0);
  const mutedRef = useRef(true);
  const enableAudioRef = useRef<() => void>(() => {});
  const [syncTick, setSyncTick] = useState(0);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const connectRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    usernameRef.current = username;
    sessionCodeRef.current = sessionCode;
  }, [username, sessionCode]);

  useEffect(() => {
    clientIdRef.current = getClientId();
  }, []);

  const showToast = (message: string, type: Toast['type'] = 'info') => {
    const id = Date.now().toString() + Math.random().toString(36).slice(2, 5);
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  };

  const applySync = (data: Record<string, unknown> & { type?: string }) => {
    const cmd = data.command;
    if (data.videoId && data.videoId !== videoIdRef.current) {
      setVideoId(String(data.videoId));
      setVideoTitle(String(data.videoTitle || ''));
      videoIdRef.current = String(data.videoId);
    }
    if (data.videoAuthor) setVideoAuthor(String(data.videoAuthor));
    if (cmd === 'play') {
      const pos = typeof data.position === 'number' ? (data.position as number) : positionRef.current;
      positionRef.current = pos;
      setCurrentTime(pos);
      setIsPlaying(true);
      isPlayingRef.current = true;
      setSyncTick((t) => t + 1);
    } else if (cmd === 'pause') {
      setIsPlaying(false);
      isPlayingRef.current = false;
      setSyncTick((t) => t + 1);
} else if (cmd === 'skipforward' || cmd === 'skipback' || cmd === 'seek') {
       const pos = typeof data.position === 'number' ? (data.position as number) : playerRef.current?.getCurrentTime() ?? 0;
       positionRef.current = pos;
       setCurrentTime(pos);
       playerRef.current?.seekTo(pos, true);
     } else if (cmd === 'heartbeat') {
       const pos = typeof data.position === 'number' ? (data.position as number) : positionRef.current;
       positionRef.current = pos;
       setSyncTick((t) => t + 1);
     }
  };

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

  // Entrance reveal
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !shellRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('[data-gsap]', {
        y: 26,
        opacity: 0,
        duration: 0.7,
        ease: 'power3.out',
        stagger: 0.1,
      });
    }, shellRef);
    return () => ctx.revert();
  }, [connected]);

  const sendSync = (command: string, overrideVideoId?: string, overridePosition?: number) => {
    const activeVideo = overrideVideoId || videoIdRef.current;
    const payload: Record<string, unknown> = {
      type: 'sync',
      command,
      state: isPlayingRef.current ? 'playing' : 'paused',
    };
    if (activeVideo) {
      payload.videoId = activeVideo;
      payload.videoTitle = videoTitle;
      payload.videoAuthor = videoAuthor;
      if (overridePosition !== undefined) {
        payload.position = overridePosition;
      } else {
        payload.position = playerRef.current?.getCurrentTime?.() ?? currentTime;
      }
    }
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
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
      ws.send(
        JSON.stringify({
          type: 'join',
          sessionId: sessionCodeRef.current.toUpperCase(),
          username: usernameRef.current.trim(),
          pin: pin || null,
          clientId: clientIdRef.current,
        }),
      );
    };

    ws.onerror = () => {
      setConnecting(false);
      showToast('Could not reach the server. Check your connection', 'error');
    };

    ws.onclose = (event) => {
      setWsConnected(false);
      setIsHost(false);
      if (event.code === 1008 || event.code === 4401) {
        setConnecting(false);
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
        case 'joined': {
          setConnected(true);
          setConnecting(false);
          setIsHost(Boolean(data.isHost));
          setUsers((data.users as User[]) || []);
          saveSession({
            sessionId: sessionCodeRef.current.toUpperCase(),
            username: usernameRef.current.trim(),
            isHost: Boolean(data.isHost),
          });
          if (!rtcRef.current && wsRef.current) {
            rtcRef.current = new WebRTCManager(wsRef.current);
            rtcRef.current.onPeerReady = (peerId) => {
              wsRef.current?.send(JSON.stringify({ type: 'request_sync', target: peerId }));
            };
            rtcRef.current.onSyncMessage = (msg) => applySync(msg);
          }
          if (data.videoId) {
            setVideoId(String(data.videoId));
            setVideoTitle(String(data.videoTitle || ''));
            videoIdRef.current = String(data.videoId);
          }
          if (data.currentState === 'playing') {
            setIsPlaying(true);
            isPlayingRef.current = true;
          } else if (data.currentState === 'paused') {
            setIsPlaying(false);
            isPlayingRef.current = false;
          }
          if (typeof data.position === 'number') {
            positionRef.current = data.position;
            setCurrentTime(data.position);
          }
          break;
        }
        case 'state-init': {
          const payload = (data.payload as Record<string, unknown>) || {};
          if (payload.videoId) {
            setVideoId(String(payload.videoId));
            setVideoTitle(String(payload.videoTitle || ''));
            videoIdRef.current = String(payload.videoId);
          }
          const nowPlaying = Boolean(payload.videoId);
          const playing = (payload.currentState === 'playing') && nowPlaying;
          setIsPlaying(playing);
          isPlayingRef.current = playing;
          const pos = nowPlaying && typeof payload.currentPosition === 'number' ? (payload.currentPosition as number) : 0;
          positionRef.current = pos;
          setCurrentTime(pos);
          setSyncTick((t) => t + 1);
          break;
        }
        case 'user_joined': {
          setUsers((data.users as User[]) || []);
          if (data.username) showToast(`${data.username} joined`);
          break;
        }
        case 'user_left': {
          setUsers((data.users as User[]) || []);
          if (data.username) showToast(`${data.username} left`, 'leave');
          break;
        }
        case 'sync': {
          applySync(data);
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
        case 'promoted_to_host':
          setIsHost(true);
          setUsers((data.users as User[]) || []);
          showToast('You are now the host', 'info');
          // Send the promoted guest to the full host studio, reusing the same
          // per-tab clientId so the backend restores their host session.
          router.push(`/host?session=${encodeURIComponent(sessionCode.toUpperCase())}`);
          break;
        case 'new_host':
          setUsers((data.users as User[]) || []);
          break;
        case 'error':
          setConnecting(false);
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
          if (isHost) {
            sendSync(isPlayingRef.current ? 'play' : 'pause');
          }
          break;
        default:
          break;
      }
    };
  };
  connectRef.current = connect;

  const join = () => {
    if (!username.trim()) {
      showToast('Enter your name');
      return;
    }
    if (!sessionCode.trim()) {
      showToast('Enter the session code');
      return;
    }
    setConnecting(true);
    connect();
    window.setTimeout(() => setConnecting((c) => (connected ? false : c)), 8000);
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(sessionCode.toUpperCase());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast('Copy is not available in this browser', 'error');
    }
  };

  const togglePlay = () => {
    if (!isHost) return;
    const next = !isPlayingRef.current;
    isPlayingRef.current = next;
    setIsPlaying(next);
    sendSync(next ? 'play' : 'pause');
  };

  const hostSkip = (delta: number) => {
    if (!isHost) return;
    const next = Math.max(0, (playerRef.current?.getCurrentTime() ?? currentTime) + delta);
    setCurrentTime(next);
    playerRef.current?.seekTo(next, true);
    sendSync(delta > 0 ? 'skipforward' : 'skipback', undefined, next);
  };

  const hostSeekTo = (pos: number) => {
    if (!isHost) return;
    setCurrentTime(pos);
    playerRef.current?.seekTo(pos, true);
    sendSync('seek', undefined, pos);
  };

  const setVol = (v: number) => {
    setVolume(v);
    if (playerRef.current) {
      playerRef.current.setVolume(v);
      if (v === 0) playerRef.current.mute();
      else playerRef.current.unMute();
    }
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

  // YouTube player
  useEffect(() => {
    if (!connected || !ytMountRef.current) return;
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
            const p = e.target;
            p.setVolume(volumeRef.current);
            p.mute();
            mutedRef.current = true;
            if (isPlayingRef.current) p.playVideo();
            if (!isHost) setAudioHint(true);
          },
          onStateChange: (e: { data: number }) => {
            if (!isHost) return;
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

    const enableAudio = () => {
      const p = playerRef.current;
      if (p && mutedRef.current) {
        p.setVolume(volumeRef.current);
        p.unMute();
        mutedRef.current = false;
        setAudioHint(false);
      }
      window.removeEventListener('pointerdown', enableAudio);
      window.removeEventListener('keydown', enableAudio);
    };
    enableAudioRef.current = enableAudio;
    window.addEventListener('pointerdown', enableAudio);
    window.addEventListener('keydown', enableAudio);

    return () => {
      window.removeEventListener('pointerdown', enableAudio);
      window.removeEventListener('keydown', enableAudio);
      playerRef.current?.destroy?.();
      playerRef.current = null;
      mount.innerHTML = '';
      setPlayerReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected]);

  useEffect(() => {
    if (!playerRef.current || !playerReady || !videoId) return;
    if (isPlaying) playerRef.current.loadVideoById(videoId);
    else playerRef.current.cueVideoById(videoId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId, playerReady]);

  useEffect(() => {
    if (!playerRef.current || !playerReady || !videoId) return;
    const p = playerRef.current;
    const state = p.getPlayerState();
    if (isPlaying) {
      if (state !== YT_PLAYING && state !== YT_BUFFERING) {
        if (Math.abs(p.getCurrentTime() - positionRef.current) > 1.5) {
          p.seekTo(positionRef.current, true);
        }
        p.playVideo();
      }
    } else if (state === YT_PLAYING) {
      p.pauseVideo();
    }
  }, [isPlaying, videoId, playerReady, syncTick]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      const p = playerRef.current;
      if (!p || typeof p.getPlayerState !== 'function') return;
      // Duration is known as soon as video metadata loads (cued or playing),
      // not only while actively playing — otherwise the end-time label stays
      // 0:00 and start/end look identical.
      const dur = p.getDuration();
      if (dur > 0) setDuration(dur);
      if (p.getPlayerState() === YT_PLAYING) {
        setCurrentTime(p.getCurrentTime() || 0);
      }
    }, 500);
    return () => window.clearInterval(interval);
  }, [playerReady]);

  if (!connected) {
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
            <h1>Join a session</h1>
            <p>Enter the code your host shared with you.</p>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="join-name">
              Your name
            </label>
            <input
              id="join-name"
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value.slice(0, 20))}
              onKeyDown={(e) => e.key === 'Enter' && join()}
              placeholder="Your name"
              maxLength={20}
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="join-code">
              Session code
            </label>
            <input
              id="join-code"
              className="input input-code"
              value={sessionCode}
              onChange={(e) => setSessionCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))}
              onKeyDown={(e) => e.key === 'Enter' && join()}
              placeholder="CODE1234"
              maxLength={8}
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="join-pin">
              PIN (if required)
            </label>
            <input
              id="join-pin"
              className="input input-pin"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              onKeyDown={(e) => e.key === 'Enter' && join()}
              placeholder="0000"
              inputMode="numeric"
              maxLength={4}
            />
          </div>

          <RippleButton block loading={connecting} onClick={join}>
            <LogIn size={16} aria-hidden="true" />
            Join session
          </RippleButton>
        </div>
      </div>
    );
  }

  const spinning = isPlaying && Boolean(videoId);
  const pct = duration > 0 ? (currentTime / duration) * 100 : 0;
  const progressStyle = { ['--progress' as string]: `${pct}%` } as React.CSSProperties;

  return (
    <div className="player-shell fade-in" ref={shellRef}>
      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            {t.message}
          </div>
        ))}
      </div>

      <div className="player-bar" data-gsap>
        <div className="player-id">
          <span className="pill">
            <Users size={13} /> {users.length} {users.length === 1 ? 'listener' : 'listeners'}
          </span>
          <button type="button" className="icon-btn" onClick={copyCode} aria-label="Copy session code">
            {copied ? <Check size={15} /> : <Copy size={15} />}
          </button>
          <span className="code-sm">{sessionCode.toUpperCase()}</span>
          <button type="button" className="icon-btn" onClick={() => {
            const url = `${window.location.origin}/join?session=${sessionCode}`;
            if (typeof navigator !== 'undefined' && navigator.share) {
              navigator.share({ title: 'Join my BEAT-Match session', url }).catch(() => {});
            } else {
              navigator.clipboard.writeText(url).then(() => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1800);
              }).catch(() => showToast('Could not copy link', 'error'));
            }
          }} aria-label="Share session link" title="Share session link">
            <Share2 size={15} />
          </button>
        </div>
        <div className="player-bar-right">
          <span className="status-dot" data-on={wsConnected} aria-label={wsConnected ? 'Connected' : 'Disconnected'} />
          {isHost && <span className="host-badge">Host</span>}
          <button type="button" className="btn btn-danger" style={{ padding: '9px 18px' }} onClick={leave}>
            <LogOut size={14} aria-hidden="true" />
            Leave
          </button>
        </div>
      </div>

      <section className="now-stage panel" data-gsap>
        <span className="sync-pill">
          <span className="sync-dot" />
          Synced · {users.length} {users.length === 1 ? 'listener' : 'listeners'}
        </span>

        <div className={`vinyl lg ${spinning ? 'spinning' : ''}`}>
          <div className="vinyl-label">
            {videoId ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`https://img.youtube.com/vi/${videoId}/mqdefault.jpg`} alt="" />
            ) : (
              <Music size={34} color="var(--text-secondary)" />
            )}
          </div>
          <span className="vinyl-hole" />
        </div>

        <h1 className="stage-title">{videoTitle || 'Waiting for the host'}</h1>
        <p className="stage-channel">{videoAuthor || (videoId ? 'Live session' : 'Nothing playing yet')}</p>

        <div className="progress" style={progressStyle}>
          <div className="progress-fill" />
          <div className="progress-knob" />
          <input
            type="range"
            className="progress-input"
            min={0}
            max={duration || 100}
            value={currentTime}
            disabled={!videoId}
            onChange={(e) => setCurrentTime(parseFloat(e.target.value))}
            onMouseUp={(e) => isHost && hostSeekTo(parseFloat((e.target as HTMLInputElement).value))}
            onTouchEnd={(e) => isHost && hostSeekTo(parseFloat((e.target as HTMLInputElement).value))}
            aria-label="Seek"
          />
        </div>
        <div className="time-row">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>

        <div className="transport">
          {isHost ? (
            <>
              <button type="button" className="t-btn" disabled={!videoId} onClick={() => hostSkip(-10)} aria-label="Back 10 seconds">
                <SkipBack size={17} />
              </button>
              <button type="button" className="t-btn t-play" disabled={!videoId} onClick={togglePlay} aria-label={isPlaying ? 'Pause' : 'Play'}>
                {isPlaying ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" style={{ marginLeft: 2 }} />}
              </button>
              <button type="button" className="t-btn" disabled={!videoId} onClick={() => hostSkip(10)} aria-label="Forward 10 seconds">
                <SkipForward size={17} />
              </button>
            </>
          ) : (
            <span className="subtle">Only the host controls playback</span>
          )}
        </div>

        {isHost && (
          <div className="vol-row">
            <Volume2 size={16} color="var(--text-secondary)" />
            <input
              type="range"
              className="vol-slider"
              min={0}
              max={100}
              value={volume}
              onChange={(e) => setVol(parseFloat(e.target.value))}
              aria-label="Volume"
            />
            <span className="vol-val">{volume}</span>
          </div>
        )}

<div className="player-dock">
           <button
             type="button"
             className="dock-btn"
             data-active={chatOpen}
             onClick={() => setChatOpen((v) => !v)}
             aria-expanded={chatOpen}
           >
             <MessageCircle size={16} aria-hidden="true" />
             Chat
           </button>
         </div>

        <div
          aria-hidden="true"
          style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0, pointerEvents: 'none' }}
        >
          <div ref={ytMountRef} />
        </div>
      </section>

      {audioHint && !isHost && (
        <button type="button" className="audio-hint" onClick={() => enableAudioRef.current()} aria-label="Enable sound">
          <Volume2 size={15} aria-hidden="true" />
          Tap to enable sound
        </button>
      )}

{/* Queue drawer removed — backend has no queue concept */}

      {/* Chat drawer */}
      <aside className={`drawer drawer-right ${chatOpen ? 'open' : ''}`} aria-hidden={!chatOpen}>
        <div className="drawer-head">
          <h3>
            <MessageCircle size={16} aria-hidden="true" style={{ verticalAlign: 'middle', marginRight: 8 }} />
            Chat
          </h3>
          <button type="button" className="icon-btn" onClick={() => setChatOpen(false)} aria-label="Close chat">
            <X size={16} />
          </button>
        </div>
        <div className="drawer-body">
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
      </aside>
    </div>
  );
}

export default function PlayerPage() {
  return (
    <Suspense
      fallback={
        <div className="auth-wrap">
          <div className="auth-card">
            <div className="chat-empty">Loading session…</div>
          </div>
        </div>
      }
    >
      <PlayerContent />
    </Suspense>
  );
}
