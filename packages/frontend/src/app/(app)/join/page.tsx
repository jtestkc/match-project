'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { gsap } from 'gsap';
import {
  ArrowLeft,
  CheckCircle2,
  LogIn,
  MessageCircle,
  Music,
  Radio,
  RotateCcw,
  Sliders,
  Users,
} from 'lucide-react';
import RippleButton from '../../../components/RippleButton';
import {
  clearSession,
  getClientId,
  loadSession,
  saveSession,
  wsConnect,
  type StoredSession,
} from '../../../lib/session';

interface Toast {
  id: string;
  message: string;
  type: 'error' | 'info';
}

function JoinContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [sessionId, setSessionId] = useState('');
  const [username, setUsername] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [resume, setResume] = useState<StoredSession | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const heroRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fromQuery = (searchParams.get('session') || '').toUpperCase();
    const stored = loadSession();
    if (fromQuery) setSessionId(fromQuery);
    if (stored) {
      setResume(stored);
      if (!fromQuery) setSessionId(stored.sessionId);
      setUsername(stored.username);
    }
  }, [searchParams]);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !heroRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('[data-gsap]', {
        y: 24,
        opacity: 0,
        duration: 0.7,
        ease: 'power3.out',
        stagger: 0.09,
      });
    }, heroRef);
    return () => ctx.revert();
  }, []);

  useEffect(
    () => () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
      wsRef.current?.close();
    },
    [],
  );

  const showToast = (message: string, type: Toast['type'] = 'error') => {
    const id = Date.now().toString();
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  };

  const resumeSession = (stored: StoredSession) => {
    const clientId = getClientId();
    router.push(
      `/player?session=${stored.sessionId}&username=${encodeURIComponent(stored.username)}&clientId=${clientId}${stored.isHost ? '&host=true' : ''}`,
    );
  };

  const joinSession = () => {
    const code = sessionId.trim().toUpperCase();
    if (code.length < 4) {
      showToast('Enter the session code to continue');
      return;
    }
    if (!username.trim()) {
      showToast('Enter a display name to continue');
      return;
    }

    setLoading(true);
    const clientId = getClientId();
    const ws = wsConnect();
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: 'join',
          sessionId: code,
          username: username.trim(),
          pin: pin || null,
          clientId,
        }),
      );
    };

    ws.onerror = () => {
      setLoading(false);
      showToast('Could not reach the session. Check the code and your connection');
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'joined') {
          saveSession({
            sessionId: data.sessionId || code,
            username: username.trim(),
            isHost: data.role === 'host',
          });
          if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
          ws.close();
          router.push(
            `/player?session=${data.sessionId || code}&username=${encodeURIComponent(username.trim())}&clientId=${clientId}`,
          );
        } else if (data.type === 'error') {
          setLoading(false);
          showToast(data.message || 'Unable to join the session');
        }
      } catch {
        setLoading(false);
        showToast('Received an unexpected response from the server');
      }
    };

    ws.onclose = (event) => {
      setLoading(false);
      if (event.code === 1008 || event.code === 4401) {
        showToast('Session expired — please sign in again');
      }
    };

timeoutRef.current = window.setTimeout(() => {
       setLoading(false);
       showToast('The session took too long to respond');
       wsRef.current?.close();
     }, 8000);
  };

  return (
    <div className="join-page">
      <div className="toast-container">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            {t.message}
          </div>
        ))}
      </div>

      <div className="join-hero" ref={heroRef}>
        <span className="hero-badge" data-gsap>
          <span className="dot" />
          Sync in seconds
        </span>
        <h1 data-gsap>Join the room</h1>
        <p className="join-lead" data-gsap>
          Drop into a live listening session with one code. Everyone hears the same track at the same moment, like
          you are in the same room.
        </p>

        <ol className="steps">
          <li className="step" data-gsap>
            <span className="step-n">1</span>
            <div className="step-body">
              <h4>Create</h4>
              <p>A host spins up a room and gets a short session code.</p>
            </div>
          </li>
          <li className="step" data-gsap>
            <span className="step-n">2</span>
            <div className="step-body">
              <h4>Share the code</h4>
              <p>Send the code to friends — no app install required.</p>
            </div>
          </li>
          <li className="step" data-gsap>
            <span className="step-n">3</span>
            <div className="step-body">
              <h4>Listen together</h4>
              <p>Type the code, join, and the music locks to the host&apos;s playback.</p>
            </div>
          </li>
        </ol>

        <div className="feature-blurbs">
          <div className="blurb" data-gsap>
            <div className="blurb-icon">
              <Music size={17} aria-hidden="true" />
            </div>
            <h5>Perfect sync</h5>
            <p>WebRTC keeps every listener on the exact same beat.</p>
          </div>
          <div className="blurb" data-gsap>
            <div className="blurb-icon">
              <MessageCircle size={17} aria-hidden="true" />
            </div>
            <h5>Live chat</h5>
            <p>React in real time while the track plays.</p>
          </div>
          <div className="blurb" data-gsap>
            <div className="blurb-icon">
              <Sliders size={17} aria-hidden="true" />
            </div>
            <h5>Host controls</h5>
            <p>Pause, seek and skip for the whole room at once.</p>
          </div>
        </div>

        <p className="reassure" data-gsap>
          <CheckCircle2 size={16} aria-hidden="true" />
          Your playback is synced over WebRTC and WebSocket — no drift, no waiting.
        </p>
      </div>

      <div className="join-form" data-gsap>
        <div className="auth-card fade-in">
          <div className="auth-head">
            <h1>Join a session</h1>
            <p>Enter the code your host shared with you.</p>
          </div>

          {resume && (
            <button
              type="button"
              className="switch-row"
              onClick={() => resumeSession(resume)}
              style={{ width: '100%', cursor: 'pointer', textAlign: 'left', marginBottom: 20 }}
            >
              <span>
                <span className="switch-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <RotateCcw size={15} /> Resume last session
                </span>
                <span className="switch-desc">
                  {resume.sessionId} — {resume.username}
                </span>
              </span>
              <LogIn size={18} color="var(--accent)" />
            </button>
          )}

          {loading ? (
            <div aria-live="polite">
              <div className="skeleton" style={{ height: 46, marginBottom: 16 }} />
              <div className="skeleton" style={{ height: 46, marginBottom: 16 }} />
              <div className="skeleton" style={{ height: 46, marginBottom: 20 }} />
              <div className="skeleton" style={{ height: 48, borderRadius: 999 }} />
              <p
                style={{
                  textAlign: 'center',
                  marginTop: 18,
                  color: 'var(--text-secondary)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: 12,
                  textTransform: 'uppercase',
                  letterSpacing: 1,
                }}
              >
                Connecting to session
              </p>
            </div>
          ) : (
            <>
              <div className="field">
                <label className="field-label" htmlFor="code">
                  Session code
                </label>
                <input
                  id="code"
                  className="input input-code"
                  value={sessionId}
                  onChange={(e) => setSessionId(e.target.value.toUpperCase().slice(0, 8))}
                  onKeyDown={(e) => e.key === 'Enter' && joinSession()}
                  placeholder="ABCD1234"
                  maxLength={8}
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="name">
                  Display name
                </label>
                <input
                  id="name"
                  className="input"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.slice(0, 20))}
                  onKeyDown={(e) => e.key === 'Enter' && joinSession()}
                  placeholder="Your name"
                  maxLength={20}
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="pin">
                  PIN (if required)
                </label>
                <input
                  id="pin"
                  className="input input-pin"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  onKeyDown={(e) => e.key === 'Enter' && joinSession()}
                  placeholder="0000"
                  inputMode="numeric"
                  maxLength={4}
                />
              </div>

              <RippleButton block onClick={joinSession}>
                <LogIn size={16} aria-hidden="true" />
                Join session
              </RippleButton>

              <div className="auth-links">
                <button type="button" className="text-link" onClick={() => router.push('/')}>
                  <ArrowLeft size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  Back home
                </button>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    clearSession();
                    setResume(null);
                  }}
                >
                  Clear saved
                </button>
              </div>
            </>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            marginTop: 18,
            color: 'var(--text-secondary)',
            fontSize: 12.5,
          }}
        >
          <Users size={14} aria-hidden="true" />
          Want to start the room?{' '}
          <button
            type="button"
            className="text-link"
            style={{ fontSize: 12.5 }}
            onClick={() => router.push('/host')}
          >
            <Radio size={12} style={{ verticalAlign: 'middle', marginRight: 3 }} />
            Host instead
          </button>
        </div>
      </div>
    </div>
  );
}

export default function JoinPage() {
  return (
    <Suspense fallback={<div className="spinner" />}>
      <JoinContent />
    </Suspense>
  );
}
