'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { gsap } from 'gsap';
import {
  AlertTriangle,
  Bell,
  Check,
  Download,
  Eye,
  LogOut,
  Moon,
  Palette,
  Plug,
  Shield,
  Sun,
  Trash2,
  User,
  Wifi,
} from 'lucide-react';
import { clearSession, loadSession } from '../../../lib/session';
import { useTheme } from '../../../components/ThemeProvider';
import RippleButton from '../../../components/RippleButton';
import { apiFetch, clearToken, isAuthenticated } from '../../../lib/api';

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [notifications, setNotifications] = useState(true);
  const [saved, setSaved] = useState(false);
  const [session, setSession] = useState<{ sessionId: string; isHost: boolean } | null>(null);
  const [visibility, setVisibility] = useState<'public' | 'anonymous'>('public');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);

  const pageRef = useRef<HTMLDivElement>(null);
  const authed = isAuthenticated();

  useEffect(() => {
    try {
      const raw = localStorage.getItem('bm-username');
      if (raw) setUsername(raw);
    } catch {}
    try {
      const raw = localStorage.getItem('bm-notifications');
      if (raw !== null) setNotifications(raw === 'true');
    } catch {}
    try {
      const raw = localStorage.getItem('bm-visibility');
      if (raw === 'anonymous' || raw === 'public') setVisibility(raw);
    } catch {}
    const stored = loadSession();
    if (stored) setSession({ sessionId: stored.sessionId, isHost: stored.isHost });
  }, []);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !pageRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('[data-gsap]', { y: 22, opacity: 0, duration: 0.6, ease: 'power3.out', stagger: 0.08 });
    }, pageRef);
    return () => ctx.revert();
  }, []);

  const saveUsername = () => {
    try {
      localStorage.setItem('bm-username', username.trim().slice(0, 20));
      setSaved(true);
      window.setTimeout(() => setSaved(false), 1800);
    } catch {}
  };

  const toggleNotifications = () => {
    const next = !notifications;
    setNotifications(next);
    try { localStorage.setItem('bm-notifications', String(next)); } catch {}
  };

  const setVis = (v: 'public' | 'anonymous') => {
    setVisibility(v);
    try { localStorage.setItem('bm-visibility', v); } catch {}
  };

  const leaveSession = () => {
    clearSession();
    setSession(null);
    router.push('/');
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const data = await apiFetch<{ data: any }>('/api/auth/export');
      const blob = new Blob([JSON.stringify(data.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `beatmatch-export-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert('Failed to export data. Are you signed in?');
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await apiFetch('/api/auth/account', { method: 'DELETE' });
      clearToken();
      clearSession();
      router.push('/');
    } catch {
      alert('Failed to delete account. Try again later.');
      setDeleting(false);
    }
  };

  return (
    <div className="settings-page" ref={pageRef}>
      <header className="settings-head" data-gsap>
        <h1>Settings</h1>
        <p>Tune your BEAT-Match experience.</p>
      </header>

      <div className="settings-grid">
        <section className="settings-card span-2" data-gsap>
          <div className="card-title">
            <span className="ct-icon"><Palette size={17} /></span>
            Appearance
          </div>
          <div className="field" style={{ marginBottom: 0 }}>
            <span className="field-label">Theme</span>
            <div className="seg seg-block" role="group" aria-label="Theme">
              <button type="button" data-on={theme === 'dark'} onClick={() => setTheme('dark')} style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
                <Moon size={15} /> Dark
              </button>
              <button type="button" data-on={theme === 'light'} onClick={() => setTheme('light')} style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
                <Sun size={15} /> Light
              </button>
            </div>
          </div>
        </section>

        <section className="settings-card" data-gsap>
          <div className="card-title">
            <span className="ct-icon"><User size={17} /></span>
            Account
          </div>
          <div className="field" style={{ marginBottom: 16 }}>
            <span className="field-label">Display name</span>
            <div className="chat-input">
              <input className="input" value={username} onChange={(e) => setUsername(e.target.value.slice(0, 20))} onKeyDown={(e) => e.key === 'Enter' && saveUsername()} placeholder="Your name" maxLength={20} />
              <RippleButton onClick={saveUsername} disabled={!username.trim()}>
                {saved ? <Check size={16} /> : 'Save'}
              </RippleButton>
            </div>
          </div>
          <div className="conn-row" style={{ marginBottom: 0 }}>
            <span className="conn-label">Signed in as</span>
            <span className="conn-value">{username || 'Guest'}</span>
          </div>
        </section>

        {authed && (
          <section className="settings-card" data-gsap>
            <div className="card-title">
              <span className="ct-icon"><Shield size={17} /></span>
              Privacy
            </div>
            <div className="field" style={{ marginBottom: 16 }}>
              <span className="field-label">Profile visibility</span>
              <div className="seg seg-block" role="group" aria-label="Visibility">
                <button type="button" data-on={visibility === 'public'} onClick={() => setVis('public')} style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
                  <Eye size={15} /> Public
                </button>
                <button type="button" data-on={visibility === 'anonymous'} onClick={() => setVis('anonymous')} style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
                  <Eye size={15} /> Anonymous
                </button>
              </div>
            </div>
            <div className="conn-row" style={{ marginBottom: 12 }}>
              <span className="conn-label">Export your data</span>
              <RippleButton variant="ghost" onClick={handleExport} loading={exporting}>
                <Download size={14} /> Export
              </RippleButton>
            </div>
            <div className="danger-zone">
              <button type="button" className="text-link danger-link" onClick={() => setShowDeleteConfirm(true)}>
                <Trash2 size={14} /> Delete account
              </button>
            </div>
          </section>
        )}

        <section className="settings-card" data-gsap>
          <div className="card-title">
            <span className="ct-icon"><Bell size={17} /></span>
            Notifications
          </div>
          <div className="switch-row" style={{ marginBottom: 0 }}>
            <span>
              <span className="switch-title">Desktop notifications</span>
              <span className="switch-desc">Alert when listeners join or leave</span>
            </span>
            <button type="button" className="switch" data-on={notifications} aria-pressed={notifications} aria-label="Toggle notifications" onClick={toggleNotifications}>
              <span className="knob" />
            </button>
          </div>
        </section>

        <section className="settings-card span-2" data-gsap>
          <div className="card-title">
            <span className="ct-icon"><Plug size={17} /></span>
            Connection
          </div>
          {session ? (
            <>
              <div className="conn-row">
                <span className="conn-label">Active session</span>
                <span className="conn-value">{session.sessionId}</span>
              </div>
              <div className="status-line" style={{ marginBottom: 16 }}>
                <Wifi size={15} aria-hidden="true" style={{ color: 'var(--accent)' }} />
                {session.isHost ? 'You are hosting this room' : 'Connected as a listener'}
              </div>
              <RippleButton variant="danger" onClick={leaveSession}>
                <LogOut size={15} /> Leave session
              </RippleButton>
            </>
          ) : (
            <p className="conn-label" style={{ marginBottom: 16 }}>
              No active session. Join or host a room to see your live connection here.
            </p>
          )}
        </section>
      </div>

      <footer className="legal" data-gsap>
        BEAT-Match syncs YouTube playback across listeners in real time. You are responsible for the content you
        play. Not affiliated with YouTube or Google.{' '}
        <a href="/help">Help</a> · <a href="/settings">Privacy</a> · <a href="/settings">Terms</a>
      </footer>

      {showDeleteConfirm && (
        <div className="confirm-overlay" onClick={() => setShowDeleteConfirm(false)}>
          <div className="confirm-dialog" onClick={(e) => e.stopPropagation()}>
            <AlertTriangle size={28} style={{ color: 'var(--danger)', marginBottom: 12 }} />
            <h3>Delete your account?</h3>
            <p>This permanently removes your profile, cognitive data, and matches. This cannot be undone.</p>
            <div className="confirm-actions">
              <RippleButton variant="ghost" onClick={() => setShowDeleteConfirm(false)}>
                Cancel
              </RippleButton>
              <RippleButton variant="danger" onClick={handleDelete} loading={deleting}>
                <Trash2 size={15} /> Delete
              </RippleButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
