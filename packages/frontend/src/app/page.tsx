'use client';

import { useEffect } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import GrainOverlay from '../components/landing/GrainOverlay';
import CustomCursor from '../components/landing/CustomCursor';
import HeroScene from '../components/landing/HeroScene';
import FeatureStack from '../components/landing/FeatureStack';
import StatsOdometer from '../components/landing/StatsOdometer';
import HorizontalGallery from '../components/landing/HorizontalGallery';
import CurtainModal from '../components/landing/CurtainModal';
import ScrollVelocitySkew from '../components/landing/ScrollVelocitySkew';
import { registerGsapPlugins, useReducedMotion } from '../hooks/useLandingAnimations';

export default function HomePage() {
  const reduced = useReducedMotion();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    registerGsapPlugins();

    const lenis = new Lenis({
      duration: 1.2,
      wheelMultiplier: 1,
      touchMultiplier: 2,
      smoothWheel: true,
    });

    const onScroll = () => ScrollTrigger.update();
    lenis.on('scroll', onScroll);

    if (reduced) {
      return () => {
        lenis.off('scroll', onScroll);
        lenis.destroy();
      };
    }

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.off('scroll', onScroll);
      lenis.destroy();
    };
  }, [reduced]);

  return (
    <div className="landing">
      <GrainOverlay />
      <CustomCursor />
      <ScrollVelocitySkew />

      <HeroScene />
      <FeatureStack />
      <StatsOdometer />
      <HorizontalGallery />

      <section className="landing-section" style={{ padding: '64px 5%' }}>
        <div className="curtain-cta">
          <CurtainModal />
        </div>
      </section>

      <footer className="landing-footer">
        <span>BEAT MATCH</span>
        <span>Home</span>
      </footer>
    </div>
  );
}
