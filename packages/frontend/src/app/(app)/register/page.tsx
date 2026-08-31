'use client';

import { Suspense, useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { gsap } from 'gsap';
import { ArrowLeft, UserPlus, Eye, EyeOff, Sparkles } from 'lucide-react';
import RippleButton from '../../../components/RippleButton';
import { register as apiRegister } from '../../../lib/api';
import { useAuth } from '../../../components/AuthProvider';

function RegisterContent() {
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
      setError('Fill in all fields');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    setLoading(true);
    try {
      await apiRegister(username.trim(), password);
      await refresh();
      router.push('/sparks/quiz');
    } catch (err: any) {
      setError(err.message || 'Registration failed');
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
            <h1>Create account</h1>
            <p>Join Sparks and find your vibe match.</p>
          </div>

          {error && <div className="toast toast-error" style={{ marginBottom: 16 }}>{error}</div>}

          {loading ? (
            <div aria-live="polite">
              <div className="skeleton" style={{ height: 46, marginBottom: 16 }} />
              <div className="skeleton" style={{ height: 46, marginBottom: 16 }} />
              <div className="skeleton" style={{ height: 46, marginBottom: 20 }} />
              <div className="skeleton" style={{ height: 48, borderRadius: 999 }} />
              <p className="connecting-text">Creating account</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="field">
                <label className="field-label" htmlFor="username">Username</label>
                <input
                  id="username"
                  className="input"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.slice(0, 24))}
                  placeholder="Pick a username"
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
                    placeholder="At least 8 characters"
                    autoComplete="new-password"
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
                <UserPlus size={16} aria-hidden="true" />
                Create account
              </RippleButton>
            </form>
          )}

          <div className="auth-links">
            <button type="button" className="text-link" onClick={() => router.push('/')}>
              <ArrowLeft size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              Back home
            </button>
            <button type="button" className="text-link" onClick={() => router.push('/login')}>
              Already have an account? Sign in
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="spinner" />}>
      <RegisterContent />
    </Suspense>
  );
}
