'use client';

import { useEffect } from 'react';
import gsap from 'gsap';
import { useReducedMotion } from '../../hooks/useLandingAnimations';

export default function ScrollVelocitySkew() {
  const reduced = useReducedMotion();

  useEffect(() => {
    if (typeof window === 'undefined' || reduced) return;
    const targets = document.querySelectorAll('.velocity-skew');
    if (!targets.length) return;

    const setters = Array.from(targets).map((t) =>
      gsap.quickTo(t, 'skewY', { duration: 0.3, ease: 'power3.out' }),
    );

    let last = window.scrollY;
    let raf = 0;

    const loop = () => {
      const now = window.scrollY;
      const delta = now - last;
      last = now;
      const v = Math.abs(delta);
      if (v > 0.04) {
        const amount = Math.min(1.6, v * 0.12);
        const sign = delta > 0 ? 1 : -1;
        setters.forEach((s) => s(amount * sign));
      } else {
        setters.forEach((s) => s(0));
      }
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      setters.forEach((s) => s(0));
    };
  }, [reduced]);

  return null;
}
