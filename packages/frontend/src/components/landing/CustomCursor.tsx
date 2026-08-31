'use client';

import { useReducedMotion } from '../../hooks/useLandingAnimations';
import { useEffect, useRef } from 'react';

export default function CustomCursor() {
  const reduced = useReducedMotion();
  const cursorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduced) return;
    if (typeof window === 'undefined') return;

    const state = { x: 0, y: 0, cx: 0, cy: 0 };
    let frame = 0;

    const onMove = (e: MouseEvent) => {
      state.x = e.clientX;
      state.y = e.clientY;
    };

    const onTargetEnter = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (!t) return;
      if (t.closest('a, button, .ripple')) {
        document.body.setAttribute('data-cursor', 'ring');
      } else if (t.closest('.cursor-drag')) {
        document.body.setAttribute('data-cursor', 'drag');
      } else {
        document.body.setAttribute('data-cursor', 'text');
      }
    };
    const onTargetLeave = () => {
      const cur = document.querySelector(':hover');
      const tag = cur && (cur.matches('a, button, .ripple') ? 'ring' : cur?.closest('.cursor-drag') ? 'drag' : 'text');
      if (tag) {
        document.body.setAttribute('data-cursor', tag);
      } else {
        document.body.removeAttribute('data-cursor');
      }
    };

    const loop = () => {
      const c = cursorRef.current;
      if (c) {
        state.cx += (state.x - state.cx) * 0.16;
        state.cy += (state.y - state.cy) * 0.16;
        c.style.transform = `translate3d(${state.cx}px, ${state.cy}px, 0)`;
      }
      frame = requestAnimationFrame(loop);
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseover', onTargetEnter);
    document.addEventListener('mouseout', onTargetLeave);
    frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseover', onTargetEnter);
      document.removeEventListener('mouseout', onTargetLeave);
      document.body.removeAttribute('data-cursor');
    };
  }, [reduced]);

  return (
    <div
      ref={cursorRef}
      className={`landing-cursor ${reduced ? 'landing-cursor--hidden' : ''}`}
      aria-hidden="true"
    />
  );
}
