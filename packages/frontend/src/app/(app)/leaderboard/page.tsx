'use client';

import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { Music, Sparkles, Sun, Trophy } from 'lucide-react';
import { getApiUrl } from '../../../lib/session';

type Tab = 'tracks' | 'golden_hour' | 'spark_match';

const TABS: { key: Tab; label: string; type: string; Icon: typeof Music }[] = [
  { key: 'tracks', label: 'Top tracks', type: 'track_play', Icon: Music },
  { key: 'golden_hour', label: 'Golden Hour', type: 'golden_hour_pass', Icon: Sun },
  { key: 'spark_match', label: 'Matches', type: 'spark_match', Icon: Sparkles },
];

interface Entry {
  key: string;
  count: number;
  label: string;
}

export default function LeaderboardPage() {
  const [tab, setTab] = useState<Tab>('tracks');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const headRef = useRef<HTMLDivElement>(null);
  const activeTab = TABS.find((t) => t.key === tab)!;

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !headRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('[data-gsap]', { y: 20, opacity: 0, duration: 0.5, ease: 'power3.out', stagger: 0.07 });
    }, headRef);
    return () => ctx.revert();
  }, []);

  useEffect(() => {
    setLoading(true);
    fetch(`${getApiUrl()}/api/leaderboard?type=${activeTab.type}&period=week&limit=20`)
      .then((r) => r.json())
      .then((data) => setEntries(data.leaderboard || []))
      .catch(() => setEntries([]))
      .finally(() => setLoading(false));
  }, [tab]);

  const rankClass = (i: number) => {
    if (i === 0) return 'top-1';
    if (i === 1) return 'top-2';
    if (i === 2) return 'top-3';
    return '';
  };

  return (
    <div className="lb-wrap fade-in">
      <div className="lb-head" ref={headRef}>
        <Trophy size={32} color="var(--accent)" style={{ marginBottom: 12 }} />
        <h1>Leaderboard</h1>
        <p>Top tracks, matches, and moments this week</p>
      </div>

      <div className="lb-controls" data-gsap>
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            className="chip"
            data-on={tab === t.key}
            onClick={() => setTab(t.key)}
          >
            <t.Icon size={13} aria-hidden="true" />
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="lb-spinner">Loading...</div>
      ) : entries.length === 0 ? (
        <div className="lb-empty">
          <p>No activity yet this week.</p>
          <p style={{ fontSize: 13, marginTop: 8 }}>Start a session or drop a track to appear here.</p>
        </div>
      ) : (
        <div>
          {entries.map((entry, i) => (
            <div key={entry.key} className="lb-card" data-gsap>
              <span className={`lb-rank ${rankClass(i)}`}>#{i + 1}</span>
              <div className="lb-body">
                <div className="lb-label">{entry.label}</div>
                <div className="lb-sub">{activeTab.label}</div>
              </div>
              <span className="lb-count">{entry.count}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
