'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { registerGsapPlugins, useReducedMotion } from '../../hooks/useLandingAnimations';
import { apiFetch } from '../../lib/api';

const SCRAMBLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789@#$%&*';
const FINAL_TAGLINE = 'Synced listening rooms with real-time chat. Drop in, hit play, stay.';
const BAR_COUNT = 48;

export default function HeroScene() {
  const rootRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const midRef = useRef<HTMLDivElement>(null);
  const foreRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const taglineRef = useRef<HTMLParagraphElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [rooms, setRooms] = useState<number | null>(null);

  const bars = useMemo(
    () =>
      Array.from({ length: BAR_COUNT }, (_, i) => ({
        h: 8 + Math.abs(Math.sin(i * 1.37)) * 72 + ((i * 7) % 11),
      })),
    [],
  );

  useEffect(() => {
    apiFetch<{ spaces: unknown[] }>('/api/spaces')
      .then((res) => setRooms(Array.isArray(res.spaces) ? res.spaces.length : null))
      .catch(() => setRooms(null));
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    registerGsapPlugins();
    if (reduced) return;

    const ctx = gsap.context(() => {
      const layers = [
        { ref: bgRef, rate: -0.3, blur: true },
        { ref: midRef, rate: 0.0, blur: false },
        { ref: foreRef, rate: 0.5, blur: false },
      ];

      layers.forEach((layer) => {
        if (!layer.ref.current) return;
        ScrollTrigger.create({
          trigger: rootRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
          onUpdate: (self) => {
            const y = self.progress * window.innerHeight * layer.rate;
            gsap.set(layer.ref.current, { y, scale: layer.blur ? 1.05 : 1 });
          },
        });
      });

      if (titleRef.current) {
        ScrollTrigger.create({
          trigger: rootRef.current,
          start: 'top 80%',
          end: 'top 20%',
          scrub: true,
          onUpdate: (self) => {
            const w = 400 + self.progress * 400;
            gsap.set(titleRef.current, { fontWeight: Math.round(w) });
          },
        });
      }

      // animated equalizer signature (waveform) — yoyo per bar
      const eqBars = rootRef.current?.querySelectorAll('.hero-eq__bar');
      if (eqBars && eqBars.length) {
        eqBars.forEach((bar) => {
          gsap.fromTo(
            bar,
            { scaleY: 0.18 },
            {
              scaleY: 1,
              duration: 1.1 + Math.random() * 1.6,
              delay: Math.random() * 1.2,
              ease: 'sine.inOut',
              yoyo: true,
              repeat: -1,
            },
          );
        });
      }
    }, rootRef);

    return () => ctx.revert();
  }, [reduced]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (reduced) return;
    const el = taglineRef.current;
    if (!el) return;
    const original = el.textContent || '';
    const frame = 16;
    let frameIndex = 0;
    const total = 800;
    const steps = Math.floor(total / frame);
    let raf = 0;

    const tick = () => {
      frameIndex++;
      if (frameIndex > steps) {
        el.textContent = original;
        return;
      }
      let out = '';
      for (let i = 0; i < original.length; i++) {
        const revealAt = (i * total) / original.length / frame;
        if (frameIndex > revealAt) {
          out += original[i];
        } else {
          out += SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
        }
      }
      el.textContent = out;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduced]);

  useEffect(() => {
    if (typeof window === 'undefined' || reduced) return;
    if (!foreRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from([titleRef.current, taglineRef.current, ctaRef.current], {
        y: 26,
        opacity: 0,
        duration: 0.7,
        ease: 'power3.out',
        stagger: 0.1,
      });
    }, rootRef);
    return () => ctx.revert();
  }, [reduced]);

  return (
    <section
      ref={rootRef}
      className="landing-hero"
      style={{ position: 'relative', height: '100vh', overflow: 'hidden' }}
      aria-label="Hero"
    >
      <div ref={bgRef} className="hero-layer hero-layer--bg" />
      <div ref={midRef} className="hero-layer hero-layer--eq" aria-hidden="true">
        <div className="hero-eq">
          {bars.map((b, i) => (
            <span key={i} className="hero-eq__bar" style={{ height: `${b.h}%` }} />
          ))}
        </div>
      </div>
      <div ref={foreRef} className="hero-layer hero-layer--fore">
        <p className="landing-hero__eyebrow velocity-skew">
          <span className="hero-eyebrow__dot" />
          {rooms === null ? 'SYNC LIVE' : `${rooms.toLocaleString()} ROOMS LISTENING NOW`}
        </p>
        <h1 ref={titleRef} className="landing-hero__title velocity-skew">
          Listen together,
          <br />
          <span className="hero-accent">feel together.</span>
        </h1>
        <p ref={taglineRef} className="landing-hero__sub velocity-skew">{FINAL_TAGLINE}</p>
        <div ref={ctaRef} className="landing-hero__cta">
          <Link href="/host" className="btn btn-primary btn-cta">Create a room</Link>
          <Link href="/join" className="btn btn-ghost btn-cta">Join a room</Link>
        </div>
      </div>
    </section>
  );
}
