'use client';

import { useReducedMotion } from '../../hooks/useLandingAnimations';

export default function GrainOverlay() {
  const reduced = useReducedMotion();
  return (
    <div
      className={`landing-grain ${reduced ? 'landing-grain--static' : ''}`}
      aria-hidden="true"
      style={{ pointerEvents: 'none' }}
    >
      <svg
        className="landing-grain__noise"
        width="100%"
        height="100%"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <filter id="landing-grain-noise" x="-50%" y="-50%" width="200%" height="200%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.75 0.9"
            numOctaves="2"
            seed="4"
            stitchTiles="stitch"
          />
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.06 0"
          />
        </filter>
        <rect width="100%" height="100%" filter="url(#landing-grain-noise)" />
      </svg>
    </div>
  );
}
