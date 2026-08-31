'use client';

import { Suspense, useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { gsap } from 'gsap';
import { ArrowLeft, LogIn, Eye, EyeOff, Sparkles } from 'lucide-react';
import RippleButton from '../../../components/RippleButton';
import { login as apiLogin } from '../../../lib/api';
import { useAuth } from '../../../components/AuthProvider';

function LoginContent() {
  const router = useRouter();
  const { refresh } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const heroRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !heroRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('[data-gsap]', { y: 24, opacity: 0, duration: 0.7, ease: 'power3.out', stagger: 0.09 });
    }, heroRef);
    return () => ctx.revert();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Enter your username and password');
      return;
    }
    setLoading(true);
    try {
      await apiLogin(username.trim(), password);
      await refresh();
      router.push('/sparks');
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="join-page">
      <div className="auth-card-wrapper" ref={heroRef}>
        <div className="auth-card fade-in" data-gsap>
          <div className="auth-head">
            <span className="hero-badge" data-gsap>
              <Sparkles size={12} />
              Sparks
            </span>
            <h1>Welcome back</h1>
            <p>Sign in to discover your next match.</p>
          </div>

          {error && <div className="toast toast-error" style={{ marginBottom: 16 }}>{error}</div>}

          {loading ? (
            <div aria-live="polite">
              <div className="skeleton" style={{ height: 46, marginBottom: 16 }} />
              <div className="skeleton" style={{ height: 46, marginBottom: 20 }} />
              <div className="skeleton" style={{ height: 48, borderRadius: 999 }} />
              <p className="connecting-text">Signing in</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="field">
                <label className="field-label" htmlFor="username">Username</label>
                <input
                  id="username"
                  className="input"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="your username"
                  autoComplete="username"
                  required
                />
              </div>

              <div className="field">
                <label className="field-label" htmlFor="password">Password</label>
                <div className="input-wrapper">
                  <input
                    id="password"
                    className="input"
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Your password"
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    className="input-suffix"
                    onClick={() => setShowPw((p) => !p)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    tabIndex={-1}
                  >
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <RippleButton block type="submit">
                <LogIn size={16} aria-hidden="true" />
                Sign in
              </RippleButton>
            </form>
          )}

          <div className="auth-links">
            <button type="button" className="text-link" onClick={() => router.push('/')}>
              <ArrowLeft size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              Back home
            </button>
            <button type="button" className="text-link" onClick={() => router.push('/register')}>
              No account? Register
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="spinner" />}>
      <LoginContent />
    </Suspense>
  );
}
