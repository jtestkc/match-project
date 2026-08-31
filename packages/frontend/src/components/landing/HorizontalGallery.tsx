'use client';

import { useRef, useEffect } from 'react';
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import OglDisplacementImage from './OglDisplacementImage';
import { registerGsapPlugins, useReducedMotion } from '../../hooks/useLandingAnimations';

interface Item {
  id: string;
  title: string;
  tag: string;
}

const ITEMS: Item[] = [
  { id: 'live', title: 'Live Listening', tag: '0ms drift' },
  { id: 'chat', title: 'Voice Chat', tag: 'Social' },
  { id: 'sync', title: 'Perfect Sync', tag: 'Real-time' },
  { id: 'video', title: 'WebRTC Video', tag: 'Face-to-face' },
  { id: 'spikes', title: 'Spikey Moments', tag: 'Discovery' },
];

function thumbSrc(seed: number): string {
  const colors = ['3cffd0', '5200ff', 'f6b94a', 'ff5d6c'];
  const c = colors[seed % colors.length];
  let bars = '';
  for (let i = 0; i < 24; i++) {
    const h = 12 + (Math.abs(Math.sin(i * (1.37 + seed * 0.4)) * 90) % 88);
    const x = 20 + i * 19;
    const y = 270 - 40 - h;
    bars += `<rect x="${x}" y="${y}" width="12" height="${h}" rx="2" fill="%23${c}" fill-opacity="0.85"/>`;
  }
  return `data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="480" height="270" viewBox="0 0 480 270"%3E%3Cdefs%3E%3ClinearGradient id="g${seed}" x1="0" y1="0" x2="1" y2="1"%3E%3Cstop offset="0" stop-color="%23${c}" stop-opacity="0.5"/%3E%3Cstop offset="1" stop-color="%2307090d"/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width="480" height="270" fill="url(%23g${seed})"/%3E%3Cline x1="20" y1="200" x2="460" y2="200" stroke="%23ffffff" stroke-opacity="0.06"/%3E%3Cline x1="20" y1="170" x2="460" y2="170" stroke="%23ffffff" stroke-opacity="0.04"/%3E${bars}%3C/svg%3E`;
}

export default function HorizontalGallery() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const activeItemRef = useRef<HTMLElement | null>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    registerGsapPlugins();
    if (reduced) return;

    const section = sectionRef.current;
    const track = trackRef.current;
    if (!section || !track) return;

    if (!window.matchMedia('(hover: hover)').matches) return;

    const ctx = gsap.context(() => {
      const distance = track.scrollWidth - track.offsetWidth;
      if (distance <= 0) return;

      gsap.to(track, {
        x: -distance,
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: `+=${distance}`,
          pin: true,
          scrub: true,
          anticipatePin: 1,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [reduced]);

  function openDetail(item: HTMLElement) {
    const detail = detailRef.current;
    const track = trackRef.current;
    if (!detail || !track) return;
    activeItemRef.current = item;

    const state = Flip.getState([item]);
    item.setAttribute('data-detail', 'open');
    detail.removeAttribute('hidden');
    track.classList.add('is-detail');

    Flip.from(state, {
      targets: [item],
      duration: 0.8,
      ease: 'power3.out',
    });
  }

  function closeDetail() {
    const item = activeItemRef.current;
    const detail = detailRef.current;
    const track = trackRef.current;
    if (!item || !detail || !track) return;

    const state = Flip.getState([item]);
    item.setAttribute('data-detail', 'closed');
    detail.setAttribute('hidden', '');
    track.classList.remove('is-detail');
    track.appendChild(item);

    Flip.from(state, {
      targets: [item],
      duration: 0.6,
      ease: 'power3.out',
      onComplete: () => {
        item.removeAttribute('data-detail');
        activeItemRef.current = null;
      },
    });
  }

  return (
    <section ref={sectionRef} className="gallery-section">
      <div className="gallery-head">
        <p className="section-eyebrow">
          <span className="hero-eyebrow__dot" />
          ROOM SCENES
        </p>
        <h2 className="gallery-heading">One room, every mood</h2>
      </div>
      <div ref={trackRef} className="gallery-track">
        {ITEMS.map((it, i) => (
          <article
            key={it.id}
            className="gallery-item"
            data-flip-id={it.id}
            data-index={i}
            onClick={(e) => openDetail(e.currentTarget as HTMLElement)}
          >
            <OglDisplacementImage src={thumbSrc(i)} alt={it.title} className="gallery-thumb" />
            <div className="gallery-caption">
              <span className="gallery-tag">{it.tag}</span>
              <h3>{it.title}</h3>
            </div>
          </article>
        ))}
      </div>

      <div ref={detailRef} className="gallery-detail" hidden>
        <button
          type="button"
          className="gallery-close"
          aria-label="Close"
          onClick={closeDetail}
        >
          ×
        </button>
      </div>
    </section>
  );
}
