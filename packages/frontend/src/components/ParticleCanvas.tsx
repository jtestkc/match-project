'use client';

import { useEffect, useRef } from 'react';

type IconType = 'note' | 'eq' | 'speaker' | 'headphones' | 'wave';

interface MusicIcon {
  type: IconType;
  x: number;
  y: number;
  vy: number;
  vx: number;
  baseSize: number;
  rot: number;
  rotSpeed: number;
  beat: number;
  beatSpeed: number;
  alpha: number;
  glyph: string;
}

const GLYPHS = ['♪', '♫', '♩', '♬'];
const TYPES: IconType[] = ['note', 'eq', 'speaker', 'headphones', 'wave'];

function rand(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function makeIcon(width: number, height: number): MusicIcon {
  return {
    type: TYPES[Math.floor(Math.random() * TYPES.length)],
    x: rand(0, width),
    y: rand(0, height),
    vy: rand(0.12, 0.42),
    vx: rand(-0.08, 0.08),
    baseSize: rand(22, 52),
    rot: rand(0, Math.PI * 2),
    rotSpeed: rand(-0.004, 0.004),
    beat: rand(0, Math.PI * 2),
    beatSpeed: rand(0.02, 0.05),
    alpha: rand(0.06, 0.17),
    glyph: GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
  };
}

export default function ParticleCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef(0);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const readVar = (name: string, fallback: string) => {
      const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      return raw || fallback;
    };
    let mint = readVar('--accent', '#3cffd0');
    let violet = readVar('--violet', '#5200ff');
    let amber = readVar('--amber', '#f6b94a');

    let icons: MusicIcon[] = [];

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.max(22, Math.min(30, Math.round((width * height) / 48000)));
      icons = Array.from({ length: count }, () => makeIcon(width, height));
    };
    resize();

    const makeFill = (size: number) => {
      const g = ctx.createLinearGradient(0, -size * 0.5, 0, size * 0.5);
      g.addColorStop(0, mint);
      g.addColorStop(1, violet);
      return g;
    };

    const strokeRoundRect = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };

    const drawNote = (size: number) => {
      ctx.font = `700 ${size}px "Space Grotesk", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(1, size * 0.06);
      ctx.fillText('♪', 0, -size * 0.18);
      ctx.strokeText('♪', 0, -size * 0.18);
    };

    const drawEq = (size: number, t: number, beat: number) => {
      const bars = 4;
      const bw = size * 0.14;
      const gap = size * 0.12;
      const total = bars * bw + (bars - 1) * gap;
      let ox = -total / 2;
      ctx.lineWidth = Math.max(1, size * 0.05);
      for (let i = 0; i < bars; i++) {
        const h = (0.28 + 0.72 * Math.abs(Math.sin(t * 0.05 + i * 1.3 + beat))) * size * 0.8;
        strokeRoundRect(ox, -h / 2, bw, h, bw / 2);
        ox += bw + gap;
      }
    };

    const drawSpeaker = (size: number) => {
      ctx.lineWidth = Math.max(1, size * 0.06);
      ctx.beginPath();
      ctx.moveTo(-size * 0.28, -size * 0.16);
      ctx.lineTo(-size * 0.06, -size * 0.16);
      ctx.lineTo(size * 0.2, -size * 0.36);
      ctx.lineTo(size * 0.2, size * 0.36);
      ctx.lineTo(-size * 0.06, size * 0.16);
      ctx.lineTo(-size * 0.28, size * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(size * 0.2, 0, size * 0.32, -0.6, 0.6);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(size * 0.2, 0, size * 0.46, -0.5, 0.5);
      ctx.stroke();
    };

    const drawHeadphones = (size: number) => {
      ctx.lineWidth = Math.max(1, size * 0.1);
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.4, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-size * 0.4, 0, size * 0.2, -Math.PI / 2, Math.PI / 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(size * 0.4, 0, size * 0.2, Math.PI / 2, -Math.PI / 2);
      ctx.fill();
      ctx.stroke();
    };

    const drawWave = (size: number, t: number, beat: number) => {
      ctx.lineWidth = size * 0.07;
      ctx.beginPath();
      const w = size;
      for (let i = 0; i <= 24; i++) {
        const px = -w / 2 + (i / 24) * w;
        const py = Math.sin((i / 24) * Math.PI * 4 + t * 0.05 + beat) * size * 0.22;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    };

    const drawIcon = (icon: MusicIcon, t: number) => {
      const beatScale = 1 + 0.12 * Math.sin(icon.beat);
      ctx.save();
      ctx.translate(icon.x, icon.y);
      ctx.rotate(icon.rot);
      ctx.scale(beatScale, beatScale);
      ctx.globalAlpha = icon.alpha;
      ctx.fillStyle = makeFill(icon.baseSize);
      ctx.strokeStyle = amber;
      ctx.shadowColor = amber;
      ctx.shadowBlur = icon.baseSize * 0.3;
      switch (icon.type) {
        case 'note':
          drawNote(icon.baseSize);
          break;
        case 'eq':
          drawEq(icon.baseSize, t, icon.beat);
          break;
        case 'speaker':
          drawSpeaker(icon.baseSize);
          break;
        case 'headphones':
          drawHeadphones(icon.baseSize);
          break;
        case 'wave':
          drawWave(icon.baseSize, t, icon.beat);
          break;
      }
      ctx.restore();
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);
      for (const icon of icons) {
        icon.y -= icon.vy;
        icon.x += icon.vx;
        icon.rot += icon.rotSpeed;
        icon.beat += icon.beatSpeed;
        if (icon.y < -icon.baseSize) {
          icon.y = height + icon.baseSize;
          icon.x = rand(0, width);
        }
        if (icon.x < -icon.baseSize) icon.x = width + icon.baseSize;
        if (icon.x > width + icon.baseSize) icon.x = -icon.baseSize;
        drawIcon(icon, t);
      }
      ctx.globalAlpha = 1;
    };

    const renderStatic = () => {
      ctx.clearRect(0, 0, width, height);
      for (const icon of icons) {
        drawIcon(icon, 0);
      }
      ctx.globalAlpha = 1;
    };

    const loop = (t: number) => {
      draw(t);
      rafRef.current = requestAnimationFrame(loop);
    };

    if (reduce) {
      renderStatic();
    } else {
      rafRef.current = requestAnimationFrame(loop);
    }

    const onResize = () => resize();
    window.addEventListener('resize', onResize);

    const observer = new MutationObserver(() => {
      mint = readVar('--accent', '#3cffd0');
      violet = readVar('--violet', '#5200ff');
      amber = readVar('--amber', '#f6b94a');
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener('resize', onResize);
      observer.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className="particle-canvas" aria-hidden="true" />;
}
