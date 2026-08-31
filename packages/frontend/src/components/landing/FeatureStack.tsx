'use client';

import { useMemo, useRef, useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import SplitType from 'split-type';
import TiltCard from './TiltCard';
import Magnetic from './Magnetic';
import { registerGsapPlugins, useReducedMotion } from '../../hooks/useLandingAnimations';

interface Feature {
  eyebrow: string;
  eyebrowValue: string;
  title: string;
  desc: string;
  seed: number;
}

const FEATURES: Feature[] = [
  {
    eyebrow: 'SYNC DRIFT',
    eyebrowValue: '0ms',
    title: 'Synced Playback',
    desc: 'Everyone hears the same moment, every time. Host seeks, guests follow.',
    seed: 1.37,
  },
  {
    eyebrow: 'CHAT LATENCY',
    eyebrowValue: '<40ms',
    title: 'Live Chat',
    desc: 'React in real time without interrupting the music.',
    seed: 2.61,
  },
  {
    eyebrow: 'VIDEO',
    eyebrowValue: '720p',
    title: 'WebRTC Video',
    desc: 'Turn on cameras for a face-to-face listen.',
    seed: 3.89,
  },
];

function FeatureWave({ seed }: { seed: number }) {
  const bars = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => ({
        h: 6 + Math.abs(Math.sin(i * seed)) * 78 + ((i * 13) % 17),
        delay: (i % 6) * 0.08,
      })),
    [seed],
  );
  return (
    <div className="feature-wave" aria-hidden="true">
      {bars.map((b, i) => (
        <span
          key={i}
          className="feature-wave__bar"
          style={{ height: `${b.h}%`, animationDelay: `${b.delay}s` }}
        />
      ))}
    </div>
  );
}

export default function FeatureStack() {
  const rootRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    registerGsapPlugins();
    if (reduced) return;

    const root = rootRef.current;
    if (!root) return;

    const splits: SplitType[] = [];

    const ctx = gsap.context(() => {
      root.querySelectorAll('.feature-title').forEach((title) => {
        const split = new SplitType(title as HTMLElement, { types: 'chars' });
        const chars = split.chars;
        if (chars && chars.length) {
          splits.push(split);
          gsap.from(chars, {
            y: 22,
            opacity: 0,
            duration: 0.7,
            stagger: 0.03,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: title,
              start: 'top 82%',
              toggleActions: 'play none none reverse',
            },
          });
        }
      });

      root.querySelectorAll('.feature-card').forEach((card) => {
        ScrollTrigger.create({
          trigger: card,
          start: 'top center',
          end: 'bottom center',
          scrub: true,
          onUpdate: (self) => {
            const scale = 1 - 0.04 * self.progress;
            gsap.set(card, { scale });
          },
        });
      });
    }, rootRef);

    return () => {
      ctx.revert();
      splits.forEach((s) => s.revert());
    };
  }, [reduced]);

  return (
    <div ref={rootRef} className="feature-stack">
      {FEATURES.map((f) => (
        <section key={f.title} className="feature-card" data-feature>
          <div className="feature-layout">
            <TiltCard className="feature-illustration">
              <FeatureWave seed={f.seed} />
            </TiltCard>
            <div className="feature-content">
              <p className="feature-eyebrow">
                <span className="feature-eyebrow__label">{f.eyebrow}</span>
                <span className="feature-eyebrow__value">{f.eyebrowValue}</span>
              </p>
              <h2 className="feature-title">{f.title}</h2>
              <p className="feature-desc">{f.desc}</p>
              <Magnetic>
                <a href="/host" className="btn btn-outline btn-cta">
                  Start listening
                </a>
              </Magnetic>
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
