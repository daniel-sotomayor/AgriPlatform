import { useEffect, useRef } from 'react';

type Variant = 'dying' | 'growing';

const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);

function mixColor(c1: [number, number, number], c2: [number, number, number], u: number) {
  return `rgb(${Math.round(lerp(c1[0], c2[0], u))},${Math.round(lerp(c1[1], c2[1], u))},${Math.round(lerp(c1[2], c2[2], u))})`;
}

// Ciclo completo (s): crecimiento/marchitez, pausa, fundido, reinicio
const CYCLE = 10;

export default function PlantScene({ variant, className }: { variant: Variant; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let raf = 0;
    let t = 0;
    let w = 0;
    let h = 0;
    let dpr = 1;
    // Hojas caídas (solo dying): posiciones ya en el suelo
    let landed: { x: number; y: number; rot: number; color: string; size: number }[] = [];
    // Hojas en caída
    let falling: { x: number; y: number; vx: number; vy: number; rot: number; vrot: number; color: string; size: number }[] = [];

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduced) draw(variant === 'dying' ? 7.5 : 6.5); // frames estáticos
    };

    const groundY = () => h * 0.78;

    const drawGround = (wilt: number) => {
      const gy = groundY();
      const grad = ctx.createLinearGradient(0, gy, 0, h);
      grad.addColorStop(0, wilt > 0.5 ? '#7a5636' : '#6b4423');
      grad.addColorStop(1, wilt > 0.5 ? '#5c3f27' : '#4a2f18');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, gy + 4);
      ctx.quadraticCurveTo(w * 0.5, gy - 8, w, gy + 4);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      // Grietas (más abiertas con wilt)
      ctx.strokeStyle = `rgba(35,20,10,${0.35 + wilt * 0.35})`;
      ctx.lineWidth = 1 + wilt;
      const cracks = 7;
      for (let i = 0; i < cracks; i++) {
        const cx = (w / (cracks + 1)) * (i + 1) + Math.sin(i * 2.3) * 8;
        const len = 10 + wilt * 18 + (i % 3) * 5;
        ctx.beginPath();
        ctx.moveTo(cx, gy + 6);
        ctx.lineTo(cx + Math.sin(i * 1.7) * 4, gy + 6 + len);
        ctx.moveTo(cx + 3, gy + 10);
        ctx.lineTo(cx + 3 + Math.cos(i * 2.1) * 5, gy + 10 + len * 0.6);
        ctx.stroke();
      }
      // Motas de tierra
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      for (let i = 0; i < 14; i++) {
        ctx.fillRect((i * 53) % w, gy + 8 + ((i * 17) % Math.max(1, h - gy - 10)), 2, 2);
      }
    };

    const drawSun = (heat: number) => {
      const sx = w * 0.82;
      const sy = h * 0.2;
      const r = 14 + heat * 10;
      const glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, r * 2.6);
      glow.addColorStop(0, `rgba(253,224,71,${0.55 + heat * 0.4})`);
      glow.addColorStop(1, 'rgba(253,224,71,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = heat > 0.6 ? '#fbbf24' : '#fde047';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
      // Ondas de calor subiendo
      if (heat > 0.25) {
        ctx.strokeStyle = `rgba(251,191,36,${0.25 * heat})`;
        ctx.lineWidth = 1.2;
        for (let i = 0; i < 3; i++) {
          const bx = sx - 22 + i * 16;
          ctx.beginPath();
          for (let k = 0; k <= 8; k++) {
            const yy = sy + 26 + k * 7;
            const xx = bx + Math.sin(k * 0.9 + t * 3 + i) * 4;
            if (k === 0) ctx.moveTo(xx, yy);
            else ctx.lineTo(xx, yy);
          }
          ctx.stroke();
        }
      }
    };

    const leaf = (x: number, y: number, angle: number, scale: number, color: string) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, scale);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(9, -6, 18, 0);
      ctx.quadraticCurveTo(9, 6, 0, 0);
      ctx.fill();
      // nervadura
      ctx.strokeStyle = 'rgba(0,0,0,0.15)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(1, 0);
      ctx.lineTo(15, 0);
      ctx.stroke();
      ctx.restore();
    };

    const updateFalling = (dt: number) => {
      const gy = groundY();
      for (const f of falling) {
        f.vy += 55 * dt; // gravedad
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.rot += f.vrot * dt;
      }
      // Aterrizar
      for (let i = falling.length - 1; i >= 0; i--) {
        const f = falling[i];
        if (f.y >= gy + 10) {
          landed.push({ x: f.x, y: gy + 8 + Math.random() * 10, rot: (Math.random() - 0.5) * 2.5, color: f.color, size: f.size });
          falling.splice(i, 1);
        }
      }
    };

    const drawLanded = () => {
      for (const l of landed) leaf(l.x, l.y, l.rot, l.size, l.color);
    };

    const drawFalling = () => {
      for (const f of falling) leaf(f.x, f.y, f.rot, f.size, f.color);
    };

    const GREEN: [number, number, number] = [74, 124, 46];
    const YELLOW: [number, number, number] = [163, 140, 62];
    const BROWN: [number, number, number] = [107, 82, 50];

    const drawDying = (time: number) => {
      const wilt = clamp01((time - 1.2) / 4.8); // 0 verde → 1 seca
      const fade = time > 8.4 ? 1 - clamp01((time - 8.4) / 1.4) : 1;
      ctx.save();
      ctx.globalAlpha = fade;

      drawSun(wilt);
      drawGround(wilt);

      const cx = w * 0.45;
      const gy = groundY();
      const stemH = h * 0.42;
      const bend = wilt * wilt * 26;
      const tipX = cx + bend;
      const tipY = gy - stemH * (1 - wilt * 0.42);
      const stemColor = mixColor(GREEN, wilt < 0.55 ? YELLOW : BROWN, wilt < 0.55 ? wilt / 0.55 : (wilt - 0.55) / 0.45);

      // Tallo (se quiebra hacia la punta)
      ctx.strokeStyle = stemColor;
      ctx.lineWidth = 3.2 - wilt * 1.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, gy + 2);
      ctx.bezierCurveTo(cx + bend * 0.2, gy - stemH * 0.45, tipX - bend * 0.3, gy - stemH * 0.8, tipX, tipY);
      ctx.stroke();

      // Hojas marchitando y cayendo
      const leafColor = mixColor(GREEN, wilt < 0.5 ? YELLOW : BROWN, wilt < 0.5 ? wilt / 0.5 : (wilt - 0.5) / 0.5);
      const positions = [0.4, 0.58, 0.76, 0.92];
      positions.forEach((p, i) => {
        const dropAt = 0.35 + i * 0.12;
        if (wilt >= dropAt + 0.18) return; // ya cayó
        const x = lerp(cx, tipX, p) + Math.sin(p * 3) * bend * 0.3;
        const y = lerp(gy, tipY, p);
        const scale = Math.max(0.15, 1 - wilt * 0.75);
        const droop = wilt * 1.1 + p * 0.15;
        leaf(x, y, (i % 2 === 0 ? -1 : 1) * (0.5 + droop), scale, leafColor);
        // Spawn de hoja cayendo
        if (wilt >= dropAt && wilt < dropAt + 0.06 && falling.length < 10) {
          falling.push({
            x, y,
            vx: (i % 2 === 0 ? -1 : 1) * (14 + Math.random() * 10),
            vy: -6,
            rot: 0,
            vrot: (Math.random() - 0.5) * 5,
            color: leafColor,
            size: 0.85,
          });
        }
      });

      // Puntas secas del tallo
      if (wilt > 0.6) {
        ctx.fillStyle = BROWN ? `rgba(107,82,50,${(wilt - 0.6) / 0.4})` : stemColor;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      drawLanded();
      drawFalling();
      ctx.restore();
    };

    const drawGrowing = (time: number) => {
      const gRaw = clamp01(time / 5); // crece en 5s
      const g = easeOut(gRaw);
      const fade = time > 8.2 ? 1 - clamp01((time - 8.2) / 1.5) : 1;

      ctx.save();
      ctx.globalAlpha = fade;

      drawGround(0);

      const cx = w * 0.45;
      const gy = groundY();
      const stemH = h * 0.46 * g;

      // Semilla → brote
      if (gRaw < 0.12) {
        ctx.fillStyle = '#8b5a2b';
        ctx.beginPath();
        ctx.ellipse(cx, gy + 3, 5, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Tallo
      if (g > 0.08) {
        const stemColor = mixColor([134, 196, 88], [34, 160, 72], g);
        ctx.strokeStyle = stemColor;
        ctx.lineWidth = 1.6 + g * 2.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, gy + 2);
        const sway = Math.sin(time * 0.8) * 2.5 * g; // balanceo suave
        ctx.bezierCurveTo(cx - 3, gy - stemH * 0.4, cx + 4 + sway, gy - stemH * 0.75, cx + sway, gy - stemH);
        ctx.stroke();
      }

      // Hojas escalonadas
      const leafDefs = [
        { at: 0.25, p: 0.4, side: -1 },
        { at: 0.25, p: 0.4, side: 1 },
        { at: 0.45, p: 0.62, side: -1 },
        { at: 0.45, p: 0.62, side: 1 },
        { at: 0.62, p: 0.82, side: -1 },
        { at: 0.62, p: 0.82, side: 1 },
      ];
      const sway = Math.sin(time * 0.8) * 2.5 * g;
      for (const ld of leafDefs) {
        if (gRaw < ld.at) continue;
        const pop = easeOut(clamp01((gRaw - ld.at) / 0.18));
        const x = cx + lerp(0, sway, ld.p) + (ld.p - 0.4) * 4;
        const y = gy - stemH * ld.p;
        const color = mixColor([134, 196, 88], [22, 140, 64], clamp01(gRaw));
        leaf(x, y, ld.side * (0.45 + (1 - ld.p) * 0.35), pop, color);
      }

      // Flor
      if (gRaw > 0.78) {
        const bloom = easeOut(clamp01((gRaw - 0.78) / 0.22));
        const fx = cx + sway;
        const fy = gy - stemH - 3;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + Math.sin(time * 0.5) * 0.08;
          const pr = 6.5 * bloom;
          ctx.fillStyle = i % 2 === 0 ? '#f472b6' : '#fb7185';
          ctx.beginPath();
          ctx.ellipse(fx + Math.cos(a) * pr * 0.75, fy + Math.sin(a) * pr * 0.75, pr * 0.62, pr * 0.4, a, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(fx, fy, 3.4 * bloom, 0, Math.PI * 2);
        ctx.fill();
      }

      // Polen / partículas de vida
      if (gRaw > 0.5) {
        for (let i = 0; i < 6; i++) {
          const px = cx + Math.sin(time * 0.7 + i * 2.1) * (26 + i * 5);
          const py = gy - stemH * 0.5 - ((time * 14 + i * 23) % (h * 0.35));
          const a = 0.35 + 0.3 * Math.sin(time * 2 + i);
          ctx.fillStyle = `rgba(190,240,140,${a})`;
          ctx.beginPath();
          ctx.arc(px, py, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    };

    let last = performance.now();
    const draw = (time: number) => {
      if (variant === 'dying') drawDying(time);
      else drawGrowing(time);
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t = (t + dt) % CYCLE;
      if (variant === 'dying') {
        // Reiniciar partículas al inicio del ciclo
        if (t < dt * 2) {
          landed = [];
          falling = [];
        }
        updateFalling(dt);
      }
      ctx.clearRect(0, 0, w, h);
      draw(t);
      raf = requestAnimationFrame(frame);
    };

    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();
    if (!reduced) raf = requestAnimationFrame(frame);
    else {
      ctx.clearRect(0, 0, w, h);
      draw(variant === 'dying' ? 7.5 : 6.5);
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [variant]);

  return (
    <canvas
      ref={canvasRef}
      data-testid={variant === 'dying' ? 'plant-dying' : 'plant-growing'}
      className={className}
      aria-hidden="true"
    />
  );
}
