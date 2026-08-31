'use client';

import Link from 'next/link';
import { Disc3 } from 'lucide-react';
import RippleButton from '../components/RippleButton';

export default function NotFound() {
  return (
    <div className="auth-wrap fade-in">
      <div className="auth-card" style={{ maxWidth: 460, textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 18 }}>
          <Disc3 size={54} color="var(--accent)" style={{ animation: 'spin 8s linear infinite' }} />
        </div>
        <h1 style={{ fontSize: 64, lineHeight: 1, letterSpacing: '-0.04em' }}>404</h1>
        <p style={{ color: 'var(--text-secondary)', marginTop: 10 }}>
          This track is not in the queue. The page you are looking for could not be found.
        </p>
        <Link href="/" style={{ display: 'block', marginTop: 26 }}>
          <RippleButton block>Back to home</RippleButton>
        </Link>
      </div>
    </div>
  );
}
