'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { gsap } from 'gsap';
import { ArrowDownToLine, Check, Smartphone, Tablet, TriangleAlert } from 'lucide-react';

const APK_URL = '/apk/beat-match-release.apk';

export default function DownloadPage() {
  const [ua, setUa] = useState<{ android: boolean; ios: boolean }>({ android: false, ios: false });
  const [copied, setCopied] = useState(false);
  const headRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduce && headRef.current) {
      const ctx = gsap.context(() => {
        gsap.from('[data-gsap]', { y: 22, opacity: 0, duration: 0.6, ease: 'power3.out', stagger: 0.08 });
      }, headRef);
      return () => ctx.revert();
    }
  }, []);

  useEffect(() => {
    const u = navigator.userAgent;
    setUa({ android: /android/i.test(u), ios: /iphone|ipad|ipod/i.test(u) });
  }, []);

  const handleCopy = () => {
    navigator.clipboard?.writeText(APK_URL).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {});
  };

  return (
    <div className="feed-page" ref={headRef}>
      <header className="feed-head" data-gsap>
        <h1>Get the app</h1>
        <p>Listen together, in perfect sync — on your phone.</p>
      </header>

      {ua.ios && (
        <section className="feed-section" data-gsap>
          <div className="download-note" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <TriangleAlert size={15} /> You&apos;re on iPhone — the Android build won&apos;t install here. The App Store version is coming soon.
          </div>
        </section>
      )}

      <section className="feed-section" data-gsap>
        <h2 className="feed-section-title"><Smartphone size={16} /> Android</h2>
        <div className="download-card">
          <div className="download-card-body">
            <h3>BEAT Match</h3>
            <p className="download-card-desc">
              Host and join listening sessions, discover sparks, and vibe together in real time.
            </p>
            <ul className="download-features">
              <li><Check size={13} /> Sync listening rooms</li>
              <li><Check size={13} /> Sparks music matchmaking</li>
              <li><Check size={13} /> Works on Android 8.0+</li>
            </ul>
          </div>
          <a href={APK_URL} download className="btn btn-primary download-btn">
            <ArrowDownToLine size={16} /> {ua.android ? 'Download for Android' : 'Download APK'}
          </a>
            <p className="download-meta">
              ~74 MB · release build · install by allowing &ldquo;unknown sources&rdquo;
            </p>
          <p className="download-meta">
            Link: <code>{APK_URL}</code> <button className="btn btn-ghost btn-sm" onClick={handleCopy} style={{ marginLeft: 6 }}>{copied ? <Check size={13} /> : 'Copy'}</button>
          </p>
        </div>
        <div className="download-soon">
          <span className="download-soon-tag">Play Store</span>
          <p>Coming soon to the Google Play Store</p>
        </div>
      </section>

      <section className="feed-section" data-gsap>
        <h2 className="feed-section-title"><Tablet size={16} /> iPhone</h2>
        <div className="download-card download-card-muted">
          <div className="download-card-body">
            <h3>BEAT Match for iOS</h3>
            <p className="download-card-desc">
              The iPhone and iPad app is in the works.
            </p>
          </div>
          <div className="download-soon download-soon-inline">
            <span className="download-soon-tag">App Store</span>
            <p>Coming soon to the Apple App Store</p>
          </div>
        </div>
      </section>

      <footer className="site-footer" style={{ marginTop: 48, borderTop: '1px solid var(--border)', paddingTop: 24, display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-secondary)' }}>
        <div>BEAT MATCH</div>
        <div><Link href="/">Home</Link> · <a href="/help">Help</a> · {new Date().getFullYear()}</div>
      </footer>
    </div>
  );
}
