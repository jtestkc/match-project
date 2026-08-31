'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { gsap } from 'gsap';
import { Activity, LogIn, Radio, Sparkles, User, Waves } from 'lucide-react';
import { apiFetch } from '../../lib/api';

interface Space {
  id: string;
  hostName?: string;
  host?: string;
  userCount?: number;
  videoTitle?: string;
  createdAt?: number;
}

export default function FeedPage() {
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [loading, setLoading] = useState(true);
  const headRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduce && headRef.current) {
      const ctx = gsap.context(() => {
        gsap.from('[data-gsap]', { y: 22, opacity: 0, duration: 0.6, ease: 'power3.out', stagger: 0.08 });
      }, headRef);
      return () => ctx.revert();
    }
  }, [loading]);

  useEffect(() => {
    apiFetch<{ spaces: Space[] }>('/api/spaces')
      .then((res) => setSpaces(res.spaces || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="feed-page" ref={headRef}>
      <header className="feed-head" data-gsap>
        <h1>BEAT Match</h1>
        <p>Listen together, in perfect sync.</p>
        <div className="hero-cta" style={{ marginTop: 16 }}>
          <Link href="/host" className="btn btn-primary">
            <Radio size={16} /> Create Session
          </Link>
          <Link href="/join" className="btn btn-ghost">
            <LogIn size={16} /> Join Session
          </Link>
          <Link href="/download" className="btn btn-ghost">
            <Waves size={16} /> Get the App
          </Link>
        </div>
      </header>

      <section className="feed-section" data-gsap>
        <h2 className="feed-section-title"><Activity size={16} /> Active Sessions</h2>
        {loading ? (
          <p className="feed-empty">Loading sessions...</p>
        ) : spaces.length === 0 ? (
          <div className="feed-empty">
            <p>No active sessions right now.</p>
            <Link href="/host" className="btn btn-primary" style={{ marginTop: 12, display: 'inline-flex' }}>
              <Radio size={16} /> Start one
            </Link>
          </div>
        ) : (
          <div className="feed-grid">
            {spaces.map((s) => (
              <Link key={s.id} href={`/join?code=${s.id}`} className="feed-card">
                <span className="feed-card-host">{s.hostName || s.host || 'Host'}</span>
                <span className="feed-card-desc">{s.videoTitle || 'Listening room'}</span>
                <span className="feed-card-meta">
                  <User size={12} /> {s.userCount || 1} listening
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="feed-section" data-gsap>
        <h2 className="feed-section-title"><Sparkles size={16} /> Sparks</h2>
        <div className="feed-empty">
          <p>Discover your music match.</p>
          <Link href="/sparks/quiz" className="btn btn-primary" style={{ marginTop: 12, display: 'inline-flex' }}>
            <Sparkles size={16} /> Take the quiz
          </Link>
        </div>
      </section>

      <footer className="site-footer" style={{ marginTop: 48, borderTop: '1px solid var(--border)', paddingTop: 24, display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-secondary)' }}>
        <div>BEAT MATCH</div>
        <div><a href="/help">Help</a> · <a href="/settings">Privacy</a> · <Link href="/download">Download App</Link> · {new Date().getFullYear()}</div>
      </footer>
    </div>
  );
}
