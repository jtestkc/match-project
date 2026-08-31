'use client';

import { ReactNode, useEffect, useRef } from 'react';
import gsap from 'gsap';

interface Props {
  children: ReactNode;
  className?: string;
}

export default function TiltCard({ children, className = '' }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const inner = el.querySelector('.tilt-inner') as HTMLElement | null;
    if (!inner) return;

    const onMove = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      const rx = (0.5 - py) * 18;
      const ry = (px - 0.5) * 18;
      gsap.set(inner, { rotationX: rx, rotationY: ry });
      el.style.setProperty('--gx', `${e.clientX - r.left}px`);
      el.style.setProperty('--gy', `${e.clientY - r.top}px`);
    };
    const onLeave = () => {
      gsap.set(inner, { rotationX: 0, rotationY: 0, clearProps: 'transform' });
    };

    el.addEventListener('mousemove', onMove);
    el.addEventListener('mouseleave', onLeave);
    return () => {
      el.removeEventListener('mousemove', onMove);
      el.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  return (
    <div
      ref={ref}
      className={`tilt-card ${className}`}
      style={{ perspective: '1000px', transformStyle: 'preserve-3d' }}
    >
      <div className="tilt-inner" style={{ transformStyle: 'preserve-3d' }}>
        {children}
      </div>
    </div>
  );
}
