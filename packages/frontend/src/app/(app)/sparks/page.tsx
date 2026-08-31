'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Compass, RefreshCw, Sparkles, Users } from 'lucide-react';
import RippleButton from '../../../components/RippleButton';
import { apiFetch, isAuthenticated } from '../../../lib/api';

interface MatchResult {
  userId: string;
  username: string;
  similarity: number;
}

function SparksHomeContent() {
  const router = useRouter();
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [noProfile, setNoProfile] = useState(false);
  const [loading, setLoading] = useState(true);
  const [finding, setFinding] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isAuthenticated()) router.replace('/login');
  }, [router]);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<{ matches: MatchResult[] }>('/api/sparks/matches');
      setMatches(data.matches);
      setNoProfile(false);
    } catch (err: any) {
      setMatches([]);
      setNoProfile(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const findMatch = async () => {
    setFinding(true);
    setError('');
    try {
      const all = await apiFetch<{ matches: MatchResult[] }>('/api/sparks/matches?limit=50');
      const candidates = all.matches.filter(m => !matches.find(ex => ex.userId === m.userId));
      if (candidates.length > 0) {
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        router.push(`/sparks/detail?id=${pick.userId}&match=${pick.similarity}`);
      } else {
        setError('No new matches found right now');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to find match');
    } finally {
      setFinding(false);
    }
  };

  if (loading) {
    return (
      <div className="sparks-page">
        <div className="sparks-loading">
          <div className="spinner" />
          <p>Loading Sparks...</p>
        </div>
      </div>
    );
  }

  if (noProfile) {
    return (
      <div className="sparks-page">
        <div className="auth-card-wrapper">
          <div className="auth-card fade-in">
            <div className="auth-head">
              <span className="hero-badge"><Sparkles size={12} /> Sparks</span>
              <h1>Discover your vibe</h1>
              <p>Take the cognitive quiz to unlock your matches.</p>
            </div>
            <RippleButton block onClick={() => router.push('/sparks/quiz')}>
              <Compass size={16} />
              Take the quiz
            </RippleButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="sparks-page">
      <div className="sparks-header">
        <div>
          <h1>Your matches</h1>
          <p className="sparks-subtitle">
            <Sparkles size={13} />
            {matches.length} match{matches.length !== 1 ? 'es' : ''} found
          </p>
        </div>
        <div className="sparks-header-actions">
          <button type="button" className="btn-icon" onClick={load} aria-label="Refresh">
            <RefreshCw size={16} />
          </button>
        </div>
      </div>

      {error && <div className="toast toast-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="sparks-actions">
        <RippleButton block onClick={findMatch} loading={finding}>
          <Compass size={16} />
          {finding ? 'Searching...' : 'Find a new match'}
        </RippleButton>
      </div>

      {matches.length > 0 ? (
        <div className="match-list">
          {matches.map((m) => (
            <Link key={m.userId} href={`/sparks/detail?id=${m.userId}&match=${m.similarity}`} className="match-card">
              <div className="match-avatar">
                <Users size={22} />
              </div>
              <div className="match-info">
                <h3>{m.username}</h3>
                <div className="match-compat">
                  <span className="compat-bar">
                    <span className="compat-fill" style={{ width: `${m.similarity * 100}%` }} />
                  </span>
                  <span className="compat-pct">{Math.round(m.similarity * 100)}%</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="sparks-empty">
          <Users size={32} />
          <h3>No matches yet</h3>
          <p>More people need to take the quiz first. Check back soon!</p>
        </div>
      )}
    </div>
  );
}

export default function SparksPage() {
  return (
    <Suspense fallback={<div className="spinner" />}>
      <SparksHomeContent />
    </Suspense>
  );
}
