import { useEffect, useRef } from 'react';

type Variant = 'dying' | 'growing';

const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);

function mixColor(c1: [number, number, number], c2: [number, number, number], u: number) {
  return `rgb(${Math.round(lerp(c1[0], c2[0], u))},${Math.round(lerp(c1[1], c2[1], u))},${Math.round(lerp(c1[2], c2[2], u))})`;
}

// Bezier cúbica muestreada para tallos de grosor variable
function bezierPoint(
  p0: [number, number], p1: [number, number], p2: [number, number], p3: [number, number],
  u: number
): [number, number] {
  const v = 1 - u;
  const a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u;
  return [a * p0[0] + b * p1[0] + c * p2[0] + d * p3[0], a * p0[1] + b * p1[1] + c * p2[1] + d * p3[1]];
}

function drawTaperedStem(
  ctx: CanvasRenderingContext2D,
  p0: [number, number], p1: [number, number], p2: [number, number], p3: [number, number],
  w0: number, w1: number,
  color: string,
  steps = 22
) {
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  for (let i = 0; i < steps; i++) {
    const uA = i / steps;
    const uB = (i + 1) / steps;
    const [xa, ya] = bezierPoint(p0, p1, p2, p3, uA);
    const [xb, yb] = bezierPoint(p0, p1, p2, p3, uB);
    ctx.lineWidth = lerp(w0, w1, (uA + uB) / 2);
    ctx.beginPath();
    ctx.moveTo(xa, ya);
    ctx.lineTo(xb, yb);
    ctx.stroke();
  }
}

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
    let landed: { x: number; y: number; rot: number; color: string; size: number }[] = [];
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
      if (reduced) {
        ctx.clearRect(0, 0, w, h);
        draw(variant === 'dying' ? 7.5 : 6.5);
      }
    };

    const groundY = () => h * 0.76;

    const drawSky = (heat: number) => {
      const gy = groundY() + 14;
      const g = ctx.createLinearGradient(0, 0, 0, gy);
      if (variant === 'dying') {
        g.addColorStop(0, mixColor([252, 211, 77], [251, 146, 60], heat));
        g.addColorStop(0.65, mixColor([254, 243, 199], [253, 230, 138], heat));
        g.addColorStop(1, '#fef9c3');
      } else {
        g.addColorStop(0, '#7dd3fc');
        g.addColorStop(0.6, '#bae6fd');
        g.addColorStop(1, '#e0f2fe');
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, gy);
    };

    const drawCloud = (cx: number, cy: number, s: number, alpha: number) => {
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      for (const [dx, dy, r] of [[-14, 2, 10], [0, -4, 13], [14, 1, 9], [4, 4, 10]] as const) {
        ctx.beginPath();
        ctx.arc(cx + dx * s, cy + dy * s, r * s, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // Tierra orgánica: base + montículos (esferas de tierra semienterradas)
    const drawGround = (wilt: number) => {
      const gy = groundY();
      const rich = variant === 'growing';
      const baseTop: [number, number, number] = rich ? [110, 78, 43] : [122, 86, 54];
      const baseBot: [number, number, number] = rich ? [64, 42, 22] : [86, 62, 40];

      const base = ctx.createLinearGradient(0, gy, 0, h);
      base.addColorStop(0, mixColor(baseTop, [168, 120, 74], wilt * 0.5));
      base.addColorStop(1, mixColor(baseBot, [92, 63, 39], wilt * 0.5));
      ctx.fillStyle = base;
      ctx.fillRect(0, gy + 2, w, h - gy);

      // Montículos: esferas de tierra asomando sobre la línea base
      const bumps = [
        { cx: w * 0.1, r: w * 0.16, rise: 10 },
        { cx: w * 0.32, r: w * 0.19, rise: 14 },
        { cx: w * 0.58, r: w * 0.17, rise: 9 },
        { cx: w * 0.85, r: w * 0.15, rise: 12 },
      ];
      for (const b of bumps) {
        const topY = gy - b.rise;
        const grad = ctx.createRadialGradient(b.cx - b.r * 0.25, topY - b.r * 0.2, b.r * 0.15, b.cx, topY + b.r * 0.4, b.r);
        grad.addColorStop(0, rich ? '#8b5e34' : '#a1744c');
        grad.addColorStop(0.7, rich ? '#6b4423' : '#7a5636');
        grad.addColorStop(1, rich ? '#4a2f18' : '#5c3f27');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(b.cx, topY + b.r * 0.55, b.r, Math.PI, 0);
        ctx.lineTo(b.cx + b.r, gy + 4);
        ctx.lineTo(b.cx - b.r, gy + 4);
        ctx.closePath();
        ctx.fill();
        // Terrones pequeños en la superficie del montículo
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        for (let i = 0; i < 5; i++) {
          const ang = Math.PI * (0.25 + i * 0.125);
          const tx = b.cx + Math.cos(ang) * b.r * 0.55;
          const ty = topY + b.r * 0.55 - Math.sin(ang) * b.r * 0.55;
          ctx.beginPath();
          ctx.arc(tx, ty, 1.6 + (i % 3) * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      // Grietas (seca) sobre la superficie
      if (wilt > 0.15) {
        ctx.strokeStyle = `rgba(35,20,10,${0.3 + wilt * 0.35})`;
        ctx.lineWidth = 1 + wilt * 0.8;
        for (let i = 0; i < 6; i++) {
          const cx = (w / 7) * (i + 1) + Math.sin(i * 2.3) * 9;
          const len = 8 + wilt * 14 + (i % 3) * 4;
          ctx.beginPath();
          ctx.moveTo(cx, gy + 8);
          ctx.lineTo(cx + Math.sin(i * 1.7) * 5, gy + 8 + len);
          ctx.stroke();
        }
      }

      // Briznas de hierba (sana, solo si hay crecimiento)
      if (rich) {
        ctx.strokeStyle = 'rgba(34,160,72,0.85)';
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        for (let i = 0; i < 8; i++) {
          const bx = w * 0.18 + i * (w * 0.09) + Math.sin(i * 3.1) * 6;
          if (Math.abs(bx - w * 0.45) < 16) continue; // hueco donde planta
          const bh = 8 + (i % 3) * 4;
          const sway = Math.sin(t * 0.9 + i) * 2;
          ctx.beginPath();
          ctx.moveTo(bx, gy + 2);
          ctx.quadraticCurveTo(bx + sway, gy - bh * 0.5, bx + sway * 1.8, gy - bh);
          ctx.stroke();
        }
      }
    };

    const drawSun = (heat: number) => {
      const sx = w * 0.84;
      const sy = h * 0.18;
      const r = 13 + heat * 9;
      const glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, r * 2.8);
      glow.addColorStop(0, `rgba(253,224,71,${0.6 + heat * 0.35})`);
      glow.addColorStop(1, 'rgba(253,224,71,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 2.8, 0, Math.PI * 2);
      ctx.fill();
      // Rayos
      ctx.strokeStyle = `rgba(251,191,36,${0.35 + heat * 0.3})`;
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + t * 0.15;
        ctx.beginPath();
        ctx.moveTo(sx + Math.cos(a) * (r + 4), sy + Math.sin(a) * (r + 4));
        ctx.lineTo(sx + Math.cos(a) * (r + 9 + heat * 4), sy + Math.sin(a) * (r + 9 + heat * 4));
        ctx.stroke();
      }
      ctx.fillStyle = heat > 0.6 ? '#fbbf24' : '#fde047';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
      // Ondas de calor
      if (heat > 0.25) {
        ctx.strokeStyle = `rgba(251,146,60,${0.3 * heat})`;
        ctx.lineWidth = 1.2;
        for (let i = 0; i < 3; i++) {
          const bx = sx - 22 + i * 16;
          ctx.beginPath();
          for (let k = 0; k <= 8; k++) {
            const yy = sy + 28 + k * 7;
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
      const grad = ctx.createLinearGradient(0, -5, 16, 4);
      grad.addColorStop(0, color);
      grad.addColorStop(1, 'rgba(20,90,40,0.95)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(7, -7, 17, -1.5);
      ctx.quadraticCurveTo(17, 2.5, 8, 3.5);
      ctx.quadraticCurveTo(3, 3, 0, 0);
      ctx.fill();
      // Nervadura + vena secundaria
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(1, 0.2);
      ctx.quadraticCurveTo(8, -1.5, 15, -0.8);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.12)';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(6, -0.4);
      ctx.lineTo(8, -4);
      ctx.stroke();
      ctx.restore();
    };

    const updateFalling = (dt: number) => {
      const gy = groundY();
      for (const f of falling) {
        f.vy += 55 * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.rot += f.vrot * dt;
      }
      for (let i = falling.length - 1; i >= 0; i--) {
        const f = falling[i];
        if (f.y >= gy + 10) {
          landed.push({ x: f.x, y: gy + 6 + Math.random() * 12, rot: (Math.random() - 0.5) * 2.5, color: f.color, size: f.size });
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

    // Polvo en el aire (sala seca)
    const drawDust = (heat: number) => {
      for (let i = 0; i < 10; i++) {
        const px = (i * 47 + Math.sin(t * 0.5 + i * 1.7) * 20 + t * 6) % w;
        const py = groundY() - 30 - ((i * 31 + t * 9) % (h * 0.5));
        ctx.fillStyle = `rgba(214,178,110,${0.12 + heat * 0.22})`;
        ctx.beginPath();
        ctx.arc(px, py, 1.1 + (i % 3) * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const GREEN: [number, number, number] = [74, 124, 46];
    const YELLOW: [number, number, number] = [163, 140, 62];
    const BROWN: [number, number, number] = [107, 82, 50];

    const drawDying = (time: number) => {
      const wilt = clamp01((time - 1.2) / 4.8);
      const fade = time > 8.4 ? 1 - clamp01((time - 8.4) / 1.4) : 1;
      ctx.save();
      ctx.globalAlpha = fade;

      drawSky(wilt);
      drawSun(wilt);
      drawGround(wilt);
      drawDust(wilt);

      const cx = w * 0.45;
      const gy = groundY();
      const stemH = h * 0.4;
      const bend = wilt * wilt * 26;
      const tipX = cx + bend;
      const tipY = gy - stemH * (1 - wilt * 0.42);
      const stemColor = mixColor(GREEN, wilt < 0.55 ? YELLOW : BROWN, wilt < 0.55 ? wilt / 0.55 : (wilt - 0.55) / 0.45);

      // Ramas secas secundarias
      if (wilt > 0.4) {
        ctx.strokeStyle = stemColor;
        ctx.lineCap = 'round';
        const sides = [{ p: 0.5, dir: -1 }, { p: 0.68, dir: 1 }];
        for (const s of sides) {
          const bx = lerp(cx, tipX, s.p);
          const by = lerp(gy, tipY, s.p);
          ctx.lineWidth = 1.6 - wilt * 0.6;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.quadraticCurveTo(bx + s.dir * 10, by - 6, bx + s.dir * 18, by - 10 - wilt * 4);
          ctx.stroke();
          // Tres ramitas en punta
          for (let k = -1; k <= 1; k++) {
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(bx + s.dir * 18, by - 10 - wilt * 4);
            ctx.lineTo(bx + s.dir * (22 + k * 2), by - 14 - wilt * 5 + k * 3);
            ctx.stroke();
          }
        }
      }

      // Tallo principal (grosor decreciente, se quiebra)
      drawTaperedStem(
        ctx,
        [cx, gy + 2],
        [cx + bend * 0.2, gy - stemH * 0.45],
        [tipX - bend * 0.3, gy - stemH * 0.8],
        [tipX, tipY],
        3.4 - wilt * 1.4,
        1.3 - wilt * 0.5,
        stemColor
      );

      const leafColor = mixColor(GREEN, wilt < 0.5 ? YELLOW : BROWN, wilt < 0.5 ? wilt / 0.5 : (wilt - 0.5) / 0.5);
      const positions = [0.38, 0.55, 0.72, 0.88];
      positions.forEach((p, i) => {
        const dropAt = 0.35 + i * 0.12;
        if (wilt >= dropAt + 0.18) return;
        const x = lerp(cx, tipX, p) + Math.sin(p * 3) * bend * 0.3;
        const y = lerp(gy, tipY, p);
        const scale = Math.max(0.15, 1 - wilt * 0.7);
        const droop = wilt * 1.1 + p * 0.15;
        leaf(x, y, (i % 2 === 0 ? -1 : 1) * (0.5 + droop), scale, leafColor);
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

      if (wilt > 0.6) {
        ctx.fillStyle = `rgba(107,82,50,${(wilt - 0.6) / 0.4})`;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      drawLanded();
      drawFalling();
      ctx.restore();
    };

    const drawBee = (time: number, fx: number, fy: number) => {
      // Órbita suave alrededor de la flor + aleteo
      const bx = fx + Math.cos(time * 1.1) * 30;
      const by = fy - 16 + Math.sin(time * 1.7) * 10;
      const tiltA = Math.cos(time * 1.1) > 0 ? 0.25 : -0.25;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(tiltA);
      // Alas
      const flap = 0.55 + Math.abs(Math.sin(time * 16)) * 0.45;
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(-1, -4, 3.4, 2.6 * flap, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(2.5, -4, 3, 2.3 * flap, 0.4, 0, Math.PI * 2);
      ctx.fill();
      // Cuerpo amarillo con franjas
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.6, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-1.2, -2.8, 1.5, 5.6);
      ctx.fillRect(1.4, -2.4, 1.4, 4.8);
      ctx.restore();
    };

    const drawGrowing = (time: number) => {
      const gRaw = clamp01(time / 5);
      const g = easeOut(gRaw);
      const fade = time > 8.2 ? 1 - clamp01((time - 8.2) / 1.5) : 1;

      ctx.save();
      ctx.globalAlpha = fade;

      drawSky(0);
      drawCloud((w * 0.2 + time * 6) % (w + 80) - 40, h * 0.16, 0.9, 0.85);
      drawCloud((w * 0.62 + time * 3.5) % (w + 80) - 40, h * 0.26, 0.7, 0.7);

      drawGround(0);

      const cx = w * 0.45;
      const gy = groundY();
      const stemH = h * 0.44 * g;
      const sway = Math.sin(time * 0.8) * 2.5 * g;

      if (gRaw < 0.12) {
        ctx.fillStyle = '#8b5a2b';
        ctx.beginPath();
        ctx.ellipse(cx, gy + 3, 5, 3.5, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.2)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, gy + 3, 5, 0.4, 1.6);
        ctx.stroke();
      }

      const tipX = cx + sway;
      const tipY = gy - stemH;
      if (g > 0.08) {
        const stemColor = mixColor([134, 196, 88], [22, 150, 66], g);
        drawTaperedStem(
          ctx,
          [cx, gy + 2],
          [cx - 3, gy - stemH * 0.4],
          [cx + 4 + sway, gy - stemH * 0.75],
          [tipX, tipY],
          1.6 + g * 2.4,
          1.2 + g * 0.9,
          stemColor
        );
      }

      const leafDefs = [
        { at: 0.25, p: 0.38, side: -1 },
        { at: 0.25, p: 0.38, side: 1 },
        { at: 0.42, p: 0.58, side: -1 },
        { at: 0.42, p: 0.58, side: 1 },
        { at: 0.58, p: 0.78, side: -1 },
        { at: 0.58, p: 0.78, side: 1 },
      ];
      for (const ld of leafDefs) {
        if (gRaw < ld.at) continue;
        const pop = easeOut(clamp01((gRaw - ld.at) / 0.18));
        const x = lerp(cx, tipX, ld.p);
        const y = lerp(gy, tipY, ld.p);
        const color = mixColor([120, 200, 90], [22, 150, 66], clamp01(gRaw));
        leaf(x, y, ld.side * (0.4 + (1 - ld.p) * 0.4), pop, color);
      }

      let fx = tipX;
      let fy = tipY - 3;
      if (gRaw > 0.78) {
        const bloom = easeOut(clamp01((gRaw - 0.78) / 0.22));
        fx = tipX;
        fy = tipY - 2;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + Math.sin(time * 0.5) * 0.08;
          const pr = 7 * bloom;
          const px = fx + Math.cos(a) * pr * 0.72;
          const py = fy + Math.sin(a) * pr * 0.72;
          const petal = ctx.createRadialGradient(px, py, 0.5, px, py, pr * 0.62);
          petal.addColorStop(0, '#fda4af');
          petal.addColorStop(1, i % 2 === 0 ? '#f472b6' : '#fb7185');
          ctx.fillStyle = petal;
          ctx.beginPath();
          ctx.ellipse(px, py, pr * 0.6, pr * 0.38, a, 0, Math.PI * 2);
          ctx.fill();
        }
        // Centro con granos de polen
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(fx, fy, 3.6 * bloom, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f59e0b';
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2 + 0.4;
          ctx.beginPath();
          ctx.arc(fx + Math.cos(a) * 1.8 * bloom, fy + Math.sin(a) * 1.8 * bloom, 0.7 * bloom, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Polen brillante
      if (gRaw > 0.5) {
        for (let i = 0; i < 7; i++) {
          const px = cx + Math.sin(time * 0.7 + i * 2.1) * (24 + i * 4);
          const py = gy - stemH * 0.5 - ((time * 14 + i * 23) % (h * 0.32));
          const a = 0.4 + 0.3 * Math.sin(time * 2 + i);
          ctx.fillStyle = `rgba(190,240,140,${a})`;
          ctx.beginPath();
          ctx.arc(px, py, 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = `rgba(230,250,200,${a * 0.5})`;
          ctx.beginPath();
          ctx.arc(px, py, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
        drawBee(time, fx, fy);
      }

      ctx.restore();
    };

    const draw = (time: number) => {
      if (variant === 'dying') drawDying(time);
      else drawGrowing(time);
    };

    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t = (t + dt) % CYCLE;
      if (variant === 'dying') {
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
