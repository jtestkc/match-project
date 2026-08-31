'use client';

import { useEffect, useRef, useState } from 'react';

interface Props {
  src: string;
  alt: string;
  className?: string;
}

const vertex = `
attribute vec2 uv;
attribute vec2 position;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4( position, 1.0, 1.0 );
}
`;

const fragment = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uMap;
uniform sampler2D uNoise;
uniform float uTime;
uniform vec2 uMouse;
uniform vec2 uResolution;
uniform float uHover;
void main() {
  vec2 uv = vUv;
  float strength = uHover * 0.12;
  vec2 mouse = uMouse / uResolution;
  vec2 shift = (mouse - 0.5) * strength;
  vec4 col = texture2D( uMap, uv + shift );
  float n = texture2D( uNoise, uv * 5.0 + uTime * 0.04 ).r;
  col.r = texture2D( uMap, uv + n * 0.015 ).r;
  col.b = texture2D( uMap, uv - n * 0.015 ).b;
  gl_FragColor = col;
}
`;

function makeNoiseCanvas(size = 64): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let i = 0; i < data.length; i += 4) {
    const v = 80 + Math.random() * 60;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

export default function OglDisplacementImage({ src, alt, className }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mql.matches) return;

    let cancelled = false;
    let raf = 0;
    let mouseX = 0;
    let mouseY = 0;

    (async () => {
      const ogl = await import('ogl');
      const canvas = canvasRef.current;
      const wrap = wrapRef.current;
      if (!canvas || !wrap || cancelled) return;

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      img.src = src;

      img.onload = () => {
        if (cancelled) return;
        try {
          const renderer = new ogl.Renderer({
            canvas,
            alpha: true,
            antialias: true,
            dpr: window.devicePixelRatio,
          });
          const gl = renderer.gl;
          const camera = new ogl.Camera(gl, {
            aspect: 1,
            left: -1,
            right: 1,
            top: 1,
            bottom: -1,
            near: 0.1,
            far: 10,
          });
          camera.position.z = 1;
          const scene = new ogl.Transform();

          const mapTex = new ogl.Texture(gl, {
            image: img,
            minFilter: gl.LINEAR,
            magFilter: gl.LINEAR,
            wrapS: gl.CLAMP_TO_EDGE,
            wrapT: gl.CLAMP_TO_EDGE,
          });
          const noiseTex = new ogl.Texture(gl, { image: makeNoiseCanvas() });

          const program = new ogl.Program(gl, {
            vertex,
            fragment,
            uniforms: {
              uMap: { value: mapTex },
              uNoise: { value: noiseTex },
              uTime: { value: 0 },
              uMouse: { value: new ogl.Vec2(0, 0) },
              uResolution: { value: new ogl.Vec2(0, 0) },
              uHover: { value: 0 },
            },
            transparent: true,
            depthTest: false,
          });

          const geometry = new ogl.Plane(gl, { width: 1, height: 1 });
          const mesh = new ogl.Mesh(gl, { geometry, program });
          mesh.setParent(scene);

          const applySize = () => {
            const w = wrap.clientWidth || 1;
            const h = wrap.clientHeight || 1;
            canvas.style.width = `${w}px`;
            canvas.style.height = `${h}px`;
            renderer.setSize(w, h);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            program.uniforms.uResolution.value = new ogl.Vec2(w, h);
          };
          applySize();
          window.addEventListener('resize', applySize);

          const onMove = (e: MouseEvent) => {
            const rect = canvas.getBoundingClientRect();
            mouseX = (e.clientX - rect.left) * (window.devicePixelRatio || 1);
            mouseY = (e.clientY - rect.top) * (window.devicePixelRatio || 1);
            program.uniforms.uMouse.value = new ogl.Vec2(mouseX, mouseY);
            program.uniforms.uHover.value = 1;
          };
          const onLeave = () => {
            program.uniforms.uHover.value = 0;
          };
          canvas.addEventListener('mousemove', onMove);
          canvas.addEventListener('mouseleave', onLeave);

          const start = performance.now();
          const render = () => {
            if (cancelled) return;
            program.uniforms.uTime.value = (performance.now() - start) / 1000;
            renderer.render({ scene, camera });
            raf = requestAnimationFrame(render);
          };
          raf = requestAnimationFrame(render);
        } catch {
          /* fall back to static <img> (already rendered in DOM) */
        }
      };
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [src]);

  return (
    <div ref={wrapRef} className={`ogl-image-wrap ${className || ''}`}>
      <img src={src} alt={alt} className="ogl-image__fallback" aria-hidden={!mounted} />
      <canvas ref={canvasRef} className="ogl-image__canvas" />
    </div>
  );
}
