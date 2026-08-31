'use client';

import { useEffect, useState, useRef } from 'react';
import { gsap } from 'gsap';
import { ArrowRight, Check, Compass, Headphones, Heart, Music, Shield, Sparkles, Users, X } from 'lucide-react';
import RippleButton from './RippleButton';

const STORAGE_KEY = 'bm_onboarding_done';

interface Step {
  title: string;
  icon: React.ReactNode;
  content: React.ReactNode;
}

const STEPS: Step[] = [
  {
    title: 'Welcome',
    icon: <Sparkles size={24} />,
    content: (
      <>
        <h2>Experience music together</h2>
        <p>BEAT-Match lets you listen to the same track at the same moment with anyone, anywhere. No drift, no delay.</p>
        <div className="ob-features">
          {[
            { icon: <Headphones size={18} />, label: 'Perfect sync' },
            { icon: <Heart size={18} />, label: 'Discover Sparks' },
            { icon: <Users size={18} />, label: 'Shared moments' },
          ].map((f) => (
            <div key={f.label} className="ob-feature-item" data-gsap>
              <span className="ob-feature-icon">{f.icon}</span>
              <span>{f.label}</span>
            </div>
          ))}
        </div>
      </>
    ),
  },
  {
    title: 'How it works',
    icon: <Compass size={24} />,
    content: (
      <>
        <h2>Three ways to connect</h2>
        <p>Choose how you want to experience music with others.</p>
        <div className="ob-cards">
          {[
            { n: '01', title: 'Create a Space', desc: 'Host a listening room with a 4-character code. Friends join instantly.' },
            { n: '02', title: 'Discover Sparks', desc: 'Take the music personality quiz and get matched with compatible listeners.' },
            { n: '03', title: 'Share the moment', desc: 'React, chat, and vibe together in real time.' },
          ].map((c) => (
            <div key={c.n} className="ob-card" data-gsap>
              <span className="ob-card-n">{c.n}</span>
              <div>
                <h4>{c.title}</h4>
                <p>{c.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </>
    ),
  },
  {
    title: 'Safety',
    icon: <Shield size={24} />,
    content: (
      <>
        <h2>Safe and private</h2>
        <p>Your privacy is built in from the start.</p>
        <ul className="ob-list" data-gsap>
          {[
            'Your identity stays hidden until you choose to reveal it',
            'Report or block any user at any time',
            'No personal data shared with third parties',
            'DMCA-compliant content reporting',
            'Delete your account and data at any time',
          ].map((text) => (
            <li key={text}>
              <span className="ob-check"><Check size={14} /></span>
              {text}
            </li>
          ))}
        </ul>
      </>
    ),
  },
  {
    title: 'Your vibe profile',
    icon: <Music size={24} />,
    content: (
      <>
        <h2>Find your soundmates</h2>
        <p>Take the 10-question cognitive quiz to map your music personality across 5 axes. We match you with people who share your wavelength.</p>
        <div className="ob-badges" data-gsap>
          {['Lyrical / Melodic', 'Curator / Shuffle', 'Nostalgic / Futuristic', 'HiFi / LoFi', 'Energy / Ambient'].map((b) => (
            <span key={b} className="ob-badge">{b}</span>
          ))}
        </div>
      </>
    ),
  },
  {
    title: 'Ready',
    icon: <Heart size={24} />,
    content: (
      <>
        <h2>You are all set</h2>
        <p>Start a listening space, find a Spark match, or explore what others are vibing to.</p>
      </>
    ),
  },
];

export default function OnboardingWizard() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [exiting, setExiting] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const done = localStorage.getItem(STORAGE_KEY);
    if (!done) {
      setOpen(true);
    }
  }, []);

  useEffect(() => {
    if (!open || exiting || !modalRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from(modalRef.current, { scale: 0.92, opacity: 0, duration: 0.45, ease: 'power3.out' });
    }, modalRef);
    return () => ctx.revert();
  }, [open, exiting]);

  useEffect(() => {
    if (!step || !currentRef.current) return;
    gsap.from(currentRef.current.querySelectorAll('[data-gsap]'), {
      y: 14,
      opacity: 0,
      duration: 0.4,
      ease: 'power2.out',
      stagger: 0.06,
      clearProps: 'all',
    });
  }, [step]);

  const go = (s: number) => {
    if (s < 0 || s >= STEPS.length) return;
    setStep(s);
  };

  const complete = () => {
    setExiting(true);
    gsap.to(modalRef.current, { scale: 0.92, opacity: 0, duration: 0.3, ease: 'power2.in', onComplete: () => {
      localStorage.setItem(STORAGE_KEY, 'true');
      setOpen(false);
      setExiting(false);
    }});
  };

  const skip = complete;

  if (!open) return null;

  const pct = ((step + 1) / STEPS.length) * 100;

  return (
    <div className="onboarding-overlay" ref={overlayRef}>
      <div className="onboarding-modal" ref={modalRef} role="dialog" aria-modal="true" aria-label="Onboarding tour">
        <div className="ob-head">
          <div className="ob-step-indicator">Step {step + 1} of {STEPS.length}</div>
          <button type="button" className="ob-close" onClick={skip} aria-label="Close tour">
            <X size={16} />
          </button>
        </div>

        <div className="ob-progress-track">
          <div className="ob-progress-fill" style={{ width: `${pct}%` }} />
        </div>

        <div className="ob-body" ref={currentRef}>
          <div className="ob-icon">{STEPS[step].icon}</div>
          {STEPS[step].content}
        </div>

        <div className="ob-footer">
          <button type="button" className="ob-skip" onClick={skip}>Skip tour</button>
          <div className="ob-nav">
            {step > 0 && (
              <button type="button" className="ob-prev" onClick={() => go(step - 1)} aria-label="Previous step">
                Back
              </button>
            )}
            <RippleButton onClick={() => (step < STEPS.length - 1 ? go(step + 1) : complete())}>
              {step < STEPS.length - 1 ? 'Continue' : 'Get started'}
              <ArrowRight size={16} />
            </RippleButton>
          </div>
        </div>
      </div>
    </div>
  );
}
