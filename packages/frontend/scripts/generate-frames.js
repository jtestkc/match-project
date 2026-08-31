const { createCanvas, loadImage } = require('canvas');
const fs = require('fs');
const path = require('path');

const WIDTH = 1920;
const HEIGHT = 1080;
const FRAME_COUNT = 180;
const OUTPUT_DIR = path.join(__dirname, '..', 'public', 'frames');

function drawSpeaker(ctx, cx, cy, explodeProgress) {
  const baseSpeakerW = 300;
  const baseSpeakerH = 450;
  
  const parts = [
    { id: 'body', draw: (ctx, x, y, scale) => {
      const w = 300 * scale;
      const h = 450 * scale;
      
      const gradient = ctx.createLinearGradient(x - w/2, y - h/2, x + w/2, y + h/2);
      gradient.addColorStop(0, '#1a1a1f');
      gradient.addColorStop(0.5, '#0f0f12');
      gradient.addColorStop(1, '#08080a');
      
      ctx.beginPath();
      ctx.roundRect(x - w/2, y - h/2, w, h, 24);
      ctx.fillStyle = gradient;
      ctx.fill();
      
      ctx.strokeStyle = 'rgba(60, 255, 208, 0.2)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }},
    { id: 'tweeter', offsetY: -180, draw: (ctx, x, y, scale) => {
      const r = 50 * scale;
      
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
      gradient.addColorStop(0, '#3cffd0');
      gradient.addColorStop(0.3, '#2dd4a8');
      gradient.addColorStop(1, '#0d4a3a');
      
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = gradient;
      ctx.fill();
      
      ctx.beginPath();
      ctx.arc(x, y, r * 0.4, 0, Math.PI * 2);
      ctx.fillStyle = '#050a08';
      ctx.fill();
      
      ctx.beginPath();
      ctx.arc(x, y, r * 0.15, 0, Math.PI * 2);
      ctx.fillStyle = '#3cffd0';
      ctx.fill();
    }},
    { id: 'woofer', offsetY: 60, draw: (ctx, x, y, scale) => {
      const r = 80 * scale;
      
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
      gradient.addColorStop(0, '#252528');
      gradient.addColorStop(0.7, '#151517');
      gradient.addColorStop(1, '#0a0a0c');
      
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = gradient;
      ctx.fill();
      
      ctx.beginPath();
      ctx.arc(x, y, r * 0.6, 0, Math.PI * 2);
      ctx.strokeStyle = '#3cffd0';
      ctx.lineWidth = 3;
      ctx.stroke();
      
      ctx.beginPath();
      ctx.arc(x, y, r * 0.3, 0, Math.PI * 2);
      ctx.fillStyle = '#0a0a0c';
      ctx.fill();
      
      ctx.beginPath();
      ctx.arc(x, y, r * 0.12, 0, Math.PI * 2);
      ctx.fillStyle = '#3cffd0';
      ctx.fill();
    }},
    { id: 'grille', offsetY: -40, draw: (ctx, x, y, scale) => {
      const w = 220;
      const h = 280;
      
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x - w/2, y - h/2, w, h, 16);
      ctx.clip();
      
      for (let row = 0; row < 20; row++) {
        for (let col = 0; col < 14; col++) {
          const dotX = x - w/2 + 15 + col * 15;
          const dotY = y - h/2 + 15 + row * 14;
          ctx.beginPath();
          ctx.arc(dotX, dotY, 3, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(60, 255, 208, 0.4)';
          ctx.fill();
        }
      }
      ctx.restore();
    }},
    { id: 'led', offsetY: -220, draw: (ctx, x, y, scale) => {
      const pulse = Math.sin(Date.now() / 500) * 0.3 + 0.7;
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(60, 255, 208, ${pulse})`;
      ctx.fill();
    }}
  ];
  
  const explodeMultiplier = explodeProgress * 1.5;
  
  parts.forEach((part, i) => {
    const baseOffset = part.offsetY || 0;
    const explodeOffset = baseOffset * explodeMultiplier * (i === 0 ? 0.3 : 1);
    const finalY = cy + baseOffset + explodeOffset;
    part.draw(ctx, cx, finalY, 1);
  });
  
  return cy + 60;
}

function drawSoundWaves(ctx, cx, cy, progress) {
  const numWaves = Math.floor(progress * 5);
  const waveProgress = (progress * 5) % 1;
  
  for (let i = 0; i < numWaves; i++) {
    const baseRadius = 200;
    const spacing = 80;
    const radius = baseRadius + i * spacing + waveProgress * 80;
    
    const alpha = Math.max(0, 1 - (i / numWaves) * 0.8) * (i === numWaves - 1 ? waveProgress : 1);
    
    if (alpha > 0.05) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(60, 255, 208, ${alpha * 0.5})`;
      ctx.lineWidth = 2;
      ctx.stroke();
      
      ctx.beginPath();
      ctx.arc(cx, cy, radius - 4, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(60, 255, 208, ${alpha * 0.2})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
}

function drawText(ctx, cx, progress, text, y, fadeStart, fadeEnd) {
  const alpha = Math.max(0, Math.min(1, (progress - fadeStart) / (fadeEnd - fadeStart)));
  if (alpha <= 0) return;
  
  ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
  ctx.font = 'bold 72px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, cx, y);
}

async function generateFrame(frameNum) {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');
  
  const bgGradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  bgGradient.addColorStop(0, '#030304');
  bgGradient.addColorStop(0.5, '#0a0a0e');
  bgGradient.addColorStop(1, '#0d0d12');
  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  
  const noiseGradient = ctx.createRadialGradient(WIDTH/2, HEIGHT/2, 0, WIDTH/2, HEIGHT/2, WIDTH);
  noiseGradient.addColorStop(0, 'rgba(60, 255, 208, 0.03)');
  noiseGradient.addColorStop(1, 'transparent');
  ctx.fillStyle = noiseGradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  
  const progress = frameNum / (FRAME_COUNT - 1);
  
  drawSoundWaves(ctx, WIDTH/2, HEIGHT/2 - 40, progress);
  drawSpeaker(ctx, WIDTH/2, HEIGHT/2 - 40, progress);
  
  if (progress > 0.1) {
    drawText(ctx, WIDTH/2, progress, 'BEAT MATCH', HEIGHT - 200, 0.1, 0.2);
  }
  if (progress > 0.3) {
    drawText(ctx, WIDTH/2, progress, 'Sound Redefined', HEIGHT - 320, 0.3, 0.4);
  }
  if (progress > 0.6) {
    drawText(ctx, WIDTH/2, progress, 'Perfectly Synced', HEIGHT - 320, 0.6, 0.7);
  }
  if (progress > 0.85) {
    drawText(ctx, WIDTH/2, progress, 'Scroll to Explore ↓', HEIGHT - 80, 0.85, 0.95);
  }
  
  const buffer = canvas.toBuffer('image/jpeg', { quality: 0.9 });
  const frameName = String(frameNum + 1).padStart(4, '0');
  const outputPath = path.join(OUTPUT_DIR, `frame-${frameName}.jpg`);
  
  fs.writeFileSync(outputPath, buffer);
  
  if ((frameNum + 1) % 20 === 0 || frameNum === FRAME_COUNT - 1) {
    console.log(`Generated ${frameNum + 1}/${FRAME_COUNT} frames`);
  }
}

async function main() {
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }
  
  fs.readdirSync(OUTPUT_DIR).forEach(f => {
    if (f.endsWith('.jpg')) fs.unlinkSync(path.join(OUTPUT_DIR, f));
  });
  
  console.log(`Generating ${FRAME_COUNT} high-quality frames...`);
  
  for (let i = 0; i < FRAME_COUNT; i++) {
    await generateFrame(i);
  }
  
  console.log(`Done! ${FRAME_COUNT} frames saved to ${OUTPUT_DIR}`);
}

main().catch(console.error);