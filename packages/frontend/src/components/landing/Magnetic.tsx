'use client';

import { ReactNode, useEffect, useRef } from 'react';
import gsap from 'gsap';

interface Props {
  children: ReactNode;
  radius?: number;
}

export default function Magnetic({ children, radius = 130 }: Props) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const setX = gsap.quickTo(el, 'x', { type: 'spring', stiffness: 380, damping: 22 });
    const setY = gsap.quickTo(el, 'y', { type: 'spring', stiffness: 380, damping: 22 });

    const onMove = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < radius) {
        const strength = 1 - dist / radius;
        setX(dx * strength * 0.35);
        setY(dy * strength * 0.35);
      }
    };
    const onLeave = () => {
      setX(0);
      setY(0);
    };

    el.addEventListener('mousemove', onMove);
    el.addEventListener('mouseleave', onLeave);
    return () => {
      el.removeEventListener('mousemove', onMove);
      el.removeEventListener('mouseleave', onLeave);
      setX(0);
      setY(0);
    };
  }, [radius]);

  return (
    <span ref={ref} style={{ display: 'inline-block', cursor: 'pointer' }}>
      {children}
    </span>
  );
}
