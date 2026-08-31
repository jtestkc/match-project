'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { registerGsapPlugins, useReducedMotion } from '../../hooks/useLandingAnimations';
import { apiFetch } from '../../lib/api';

interface Stat {
  label: string;
  value: number;
  suffix?: string;
}

interface Digitized {
  chars: string[];
  isDigit: boolean[];
}

function formatDigits(n: number): Digitized {
  const chars = n.toLocaleString().split('');
  return { chars, isDigit: chars.map((c) => c >= '0' && c <= '9') };
}

export default function StatsOdometer() {
  const rootRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [stats, setStats] = useState<Stat[]>([
    { label: 'Active rooms', value: 0 },
    { label: 'Total listeners', value: 0 },
    { label: 'Countries', value: 12 },
    { label: 'Avg sync', value: 99, suffix: '%' },
  ]);

  useEffect(() => {
    apiFetch<{ spaces: Array<{ userCount?: number }> }>('/api/spaces')
      .then((res) => {
        const spaces = res.spaces || [];
        const listeners = spaces.reduce((acc, s) => acc + (s.userCount || 1), 0);
        setStats([
          { label: 'Active rooms', value: spaces.length },
          { label: 'Total listeners', value: listeners },
          { label: 'Countries', value: 12 },
          { label: 'Avg sync', value: 99, suffix: '%' },
        ]);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    registerGsapPlugins();
    if (reduced) return;

    const root = rootRef.current;
    if (!root) return;

    const blocks = root.querySelectorAll('.stats-block');

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            blocks.forEach((block) => {
              const digits = block.querySelectorAll('.odometer-digit');
              digits.forEach((d, i) => {
                const target = Number(d.getAttribute('data-target')) || 0;
                const obj = { v: 0 };
                gsap.fromTo(
                  obj,
                  { v: 0 },
                  {
                    v: target + 10,
                    duration: 0.9,
                    delay: i * 0.05,
                    ease: 'power2.inOut',
                    snap: { v: 1 },
                    onUpdate: () => {
                      d.textContent = String(obj.v % 10);
                    },
                  },
                );
              });
            });
            observer.disconnect();
          }
        });
      },
      { threshold: 0.55 },
    );

    observer.observe(root);
    return () => observer.disconnect();
  }, [reduced, stats]);

  return (
    <section ref={rootRef} className="stats-section landing-section">
      <p className="section-eyebrow section-eyebrow--center">
        <span className="hero-eyebrow__dot" />
        LIVE NETWORK STATE
      </p>
      <div className="stats-grid">
        {stats.map((stat) => {
          const { chars, isDigit } = formatDigits(stat.value);
          return (
            <div key={stat.label} className="stats-block">
              <div className="stats-label">{stat.label}</div>
              <div className="stats-value" data-value={stat.value}>
                {chars.map((ch, i) =>
                  isDigit[i] ? (
                    <span key={i} className="odometer-digit" data-target={ch}>
                      0
                    </span>
                  ) : (
                    <span key={i} className="odometer-sep">{ch}</span>
                  ),
                )}
                {stat.suffix ? <span className="odometer-suffix">{stat.suffix}</span> : null}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
