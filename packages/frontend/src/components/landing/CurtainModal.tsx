'use client';

import { useRef } from 'react';
import gsap from 'gsap';
import { useReducedMotion } from '../../hooks/useLandingAnimations';

const BIG_R = 2000; // larger than any viewport diagonal

export default function CurtainModal() {
  const reduced = useReducedMotion();
  const overlayRef = useRef<HTMLDivElement>(null);

  function contentEl(): HTMLElement | null {
    return overlayRef.current?.querySelector('.curtain-content') as HTMLElement | null;
  }

  function open(e: React.MouseEvent) {
    const ov = overlayRef.current;
    const content = contentEl();
    if (!ov || !content) return;
    const x = e.clientX;
    const y = e.clientY;

    if (reduced) {
      ov.style.display = 'flex';
      ov.style.clipPath = `circle(${BIG_R}px at ${x}px ${y}px)`;
      content.style.opacity = '1';
      content.style.transform = 'scale(1)';
      return;
    }

    ov.style.display = 'flex';
    ov.style.clipPath = `circle(0px at ${x}px ${y}px)`;
    content.style.opacity = '0';
    content.style.transform = 'scale(0.92)';

    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const tl = gsap.timeline();
    tl.to(ov, {
      clipPath: `circle(${BIG_R}px at ${x}px ${y}px)`,
      duration: 0.65,
      ease: 'power2.inOut',
    })
      .set(content, { opacity: 1 })
      .to(content, {
        opacity: 1,
        scale: 1,
        duration: 0.45,
        ease: 'power3.out',
      }, 0)
      .to(ov, {
        clipPath: `circle(0px at ${cx}px ${cy}px)`,
        duration: 0.8,
        ease: 'power3.inOut',
        onComplete: () => {
          ov.style.display = 'none';
          ov.style.clipPath = '';
          content.style.opacity = '1';
          content.style.transform = 'scale(1)';
        },
      });
  }

  function close() {
    const ov = overlayRef.current;
    const content = contentEl();
    if (!ov || !content) return;

    if (reduced) {
      ov.style.display = 'none';
      ov.style.clipPath = '';
      return;
    }

    const rect = content.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = Math.hypot(
      Math.max(cx, window.innerWidth - cx),
      Math.max(cy, window.innerHeight - cy),
    );

    ov.style.display = 'flex';
    ov.style.clipPath = `circle(0px at ${cx}px ${cy}px)`;
    content.style.opacity = '1';
    content.style.transform = 'scale(1)';

    const tl = gsap.timeline();
    tl.to(ov, {
      clipPath: `circle(${maxR}px at ${cx}px ${cy}px)`,
      duration: 0.65,
      ease: 'power2.inOut',
    })
      .to(content, { opacity: 0, scale: 0.92, duration: 0.4, ease: 'power2.in' }, 0)
      .to(ov, {
        clipPath: `circle(0px at ${cx}px ${cy}px)`,
        duration: 0.7,
        ease: 'power3.inOut',
        onComplete: () => {
          ov.style.display = 'none';
          ov.style.clipPath = '';
          content.style.opacity = '0';
          content.style.transform = 'scale(0.92)';
        },
      });
  }

  return (
    <>
      <button type="button" className="curtain-trigger btn btn-outline" onClick={open}>
        Learn more
      </button>
      <div ref={overlayRef} className="curtain" style={{ display: 'none' }}>
        <button
          type="button"
          className="curtain-close"
          aria-label="Close"
          onClick={close}
        >
          ×
        </button>
        <div className="curtain-content">
          <h3>One-click rooms</h3>
          <p>Create a listening room and share the link. No sign-up required.</p>
          <a href="/host" className="btn btn-primary btn-cta">Create a room</a>
        </div>
      </div>
    </>
  );
}
