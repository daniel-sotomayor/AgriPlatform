import { useEffect, useRef } from 'react';

type Ring = number[][]; // [lon, lat] puntos del polígono

const CONTINENTS: Ring[] = [
  // Sudamérica
  [[-80, 10], [-75, 0], [-70, -15], [-65, -30], [-60, -45], [-55, -50], [-45, -35], [-40, -20], [-35, -5], [-45, 5], [-60, 10], [-75, 15]],
  // Norteamérica
  [[-165, 65], [-140, 60], [-125, 48], [-120, 35], [-105, 25], [-95, 15], [-85, 10], [-80, 25], [-75, 35], [-65, 45], [-60, 55], [-80, 70], [-110, 72], [-140, 70]],
  // África
  [[-17, 15], [0, 5], [10, -5], [15, -25], [25, -35], [35, -25], [40, -10], [45, 5], [40, 15], [35, 30], [25, 32], [10, 35], [0, 30], [-10, 25], [-15, 20]],
  // Europa + Asia
  [[-10, 36], [0, 44], [10, 45], [20, 40], [30, 36], [40, 40], [50, 45], [60, 42], [70, 38], [80, 22], [90, 22], [100, 10], [110, 20], [120, 32], [130, 45], [140, 55], [150, 60], [170, 65], [179, 66], [160, 70], [120, 72], [80, 74], [50, 70], [30, 68], [20, 66], [10, 60], [5, 58], [0, 52], [-5, 44]],
  // Australia
  [[115, -22], [130, -12], [145, -15], [150, -25], [145, -38], [135, -35], [115, -32]],
  // Groenlandia
  [[-45, 60], [-55, 70], [-40, 80], [-25, 75], [-20, 65], [-35, 60]],
];

// Estaciones de datos del monitoreo agrícola (lon, lat)
const NODES: [number, number][] = [
  [-66.9, 10.5],  // Caracas
  [-74.1, 4.7],   // Bogotá
  [-95.4, 38.9],  // EE.UU. corn belt
  [-50.2, -15.6], // Brasil central
  [-64.0, -34.0], // Argentina
  [-3.7, 40.4],   // España
  [36.8, -1.3],   // África oriental
  [77.2, 28.6],   // India
];

const NODE_ARCS: [number, number][] = [
  [0, 1], [0, 3], [0, 4], [0, 5], [1, 3], [2, 5], [5, 6], [6, 7], [3, 4],
];

function inRing(ring: Ring, lon: number, lat: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Rejilla de puntos sobre tierra (precalculada una sola vez)
const LAND_DOTS: [number, number][] = (() => {
  const dots: [number, number][] = [];
  for (let lat = -78; lat <= 78; lat += 4.5) {
    const stepLon = 4.5 / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
    for (let lon = -180; lon < 180; lon += stepLon) {
      if (CONTINENTS.some((c) => inRing(c, lon, lat))) dots.push([lon, lat]);
    }
  }
  return dots;
})();

const D2R = Math.PI / 180;
const TAU = Math.PI * 2;

// Satélites artificiales en órbita inclinada (orb: radio relativo al globo, incl en radianes)
const SATELLITES = [
  { orb: 1.36, incl: 0, speed: 0.32, phase: 0.4, size: 1.0 },
  { orb: 1.5, incl: 63 * D2R, speed: 0.24, phase: 2.2, size: 1.15 },
  { orb: 1.28, incl: 45 * D2R, speed: 0.46, phase: 4.1, size: 0.85 },
];

export default function EarthGlobe({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let rot = -20;
    let tilt = 21 * D2R;
    let mouseX = 0;
    let mouseY = 0;
    let t = 0;
    let raf = 0;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(r.width * dpr));
      canvas.height = Math.max(1, Math.floor(r.height * dpr));
    };
    resize();
    window.addEventListener('resize', resize);

    const onPointer = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      mouseX = ((e.clientX - r.left) / r.width - 0.5) * 14;
      mouseY = ((e.clientY - r.top) / r.height - 0.5) * 10;
    };
    canvas.addEventListener('pointermove', onPointer);
    canvas.addEventListener('pointerleave', () => { mouseX = 0; mouseY = 0; });

    const project = (lon: number, lat: number, cx: number, cy: number, R: number) => {
      const lam = (lon + rot) * D2R;
      const phi = lat * D2R;
      const x = Math.cos(phi) * Math.sin(lam);
      const y = Math.sin(phi);
      const z = Math.cos(phi) * Math.cos(lam);
      const ct = Math.cos(tilt);
      const st = Math.sin(tilt);
      const y2 = y * ct - z * st;
      const z2 = y * st + z * ct;
      return { x: cx + x * R, y: cy - y2 * R, z: z2 };
    };

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      const R = Math.min(w, h) * 0.4;
      t += 0.016;
      ctx.clearRect(0, 0, w, h);

      // Atmósfera
      const glow = ctx.createRadialGradient(cx, cy, R * 0.95, cx, cy, R * 1.35);
      glow.addColorStop(0, 'rgba(34,197,94,0.30)');
      glow.addColorStop(0.5, 'rgba(56,189,248,0.12)');
      glow.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.35, 0, TAU);
      ctx.fill();

      // Océano / esfera
      const sea = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.05, cx, cy, R);
      sea.addColorStop(0, 'rgba(56,189,248,0.55)');
      sea.addColorStop(0.55, 'rgba(30,64,175,0.75)');
      sea.addColorStop(1, 'rgba(15,23,42,0.95)');
      ctx.fillStyle = sea;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.clip();

      // Rejilla meridianos/paralelos
      ctx.strokeStyle = 'rgba(148,163,184,0.18)';
      ctx.lineWidth = Math.max(1, dpr * 0.5);
      for (let lat = -60; lat <= 60; lat += 30) {
        ctx.beginPath();
        let started = false;
        for (let lon = -180; lon <= 180; lon += 6) {
          const p = project(lon, lat, cx, cy, R);
          if (p.z > 0) {
            if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
          } else started = false;
        }
        ctx.stroke();
      }
      for (let lon = -180; lon < 180; lon += 30) {
        ctx.beginPath();
        let started = false;
        for (let lat = -85; lat <= 85; lat += 5) {
          const p = project(lon, lat, cx, cy, R);
          if (p.z > 0) {
            if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
          } else started = false;
        }
        ctx.stroke();
      }

      // Puntos de masa terrestre (dot-globe)
      const dotR = Math.max(0.7 * dpr, R * 0.004);
      for (let i = 0; i < LAND_DOTS.length; i++) {
        const [lon, lat] = LAND_DOTS[i];
        const p = project(lon, lat, cx, cy, R);
        if (p.z <= 0.02) continue;
        const fade = Math.min(1, p.z * 3);
        ctx.fillStyle = `rgba(74,222,128,${(0.28 + 0.6 * p.z) * fade})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, dotR * (0.7 + 0.6 * p.z), 0, TAU);
        ctx.fill();
      }

      // Contornos de continentes
      ctx.strokeStyle = 'rgba(134,239,172,0.5)';
      ctx.lineWidth = Math.max(1, dpr * 0.7);
      for (const ring of CONTINENTS) {
        ctx.beginPath();
        let started = false;
        for (let i = 0; i <= ring.length; i++) {
          const [lon, lat] = ring[i % ring.length];
          const p = project(lon, lat, cx, cy, R);
          if (p.z > 0) {
            if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
          } else started = false;
        }
        ctx.stroke();
      }

      // Arcos de datos entre estaciones
      const projNodes = NODES.map(([lon, lat]) => project(lon, lat, cx, cy, R));
      ctx.lineWidth = Math.max(1, dpr * 0.7);
      for (const [a, b] of NODE_ARCS) {
        const pa = projNodes[a];
        const pb = projNodes[b];
        if (pa.z <= 0 || pb.z <= 0) continue;
        const mx = (pa.x + pb.x) / 2;
        const my = (pa.y + pb.y) / 2;
        const dx = mx - cx;
        const dy = my - cy;
        const d = Math.hypot(dx, dy) || 1;
        const lift = R * 0.28;
        const qx = mx + (dx / d) * lift;
        const qy = my + (dy / d) * lift;
        ctx.strokeStyle = 'rgba(56,200,232,0.55)';
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.quadraticCurveTo(qx, qy, pb.x, pb.y);
        ctx.stroke();

        // Pulso viajando por el arco
        if (!reduced) {
          const ph = (t * 0.5 + a * 0.13 + b * 0.07) % 1;
          const u = 1 - ph;
          const px = u * u * pa.x + 2 * u * ph * qx + ph * ph * pb.x;
          const py = u * u * pa.y + 2 * u * ph * qy + ph * ph * pb.y;
          ctx.fillStyle = 'rgba(125,211,252,0.95)';
          ctx.beginPath();
          ctx.arc(px, py, 2.1 * dpr, 0, TAU);
          ctx.fill();
        }
      }

      // Estaciones con glow pulsante
      for (let i = 0; i < projNodes.length; i++) {
        const p = projNodes[i];
        if (p.z <= 0) continue;
        const pulse = reduced ? 0.6 : 0.55 + 0.45 * Math.sin(t * 2.4 + i * 1.1);
        ctx.fillStyle = `rgba(45,212,191,${0.85 * pulse})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3 * dpr * (0.8 + 0.4 * pulse), 0, TAU);
        ctx.fill();
        ctx.strokeStyle = `rgba(45,212,191,${0.4 * pulse})`;
        ctx.lineWidth = dpr;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 7 * dpr * (0.7 + 0.5 * pulse), 0, TAU);
        ctx.stroke();
      }

      // Viñeta de sombra (terminador)
      const shade = ctx.createRadialGradient(cx - R * 0.4, cy - R * 0.45, R * 0.2, cx, cy, R * 1.05);
      shade.addColorStop(0, 'rgba(0,0,0,0)');
      shade.addColorStop(0.75, 'rgba(2,6,23,0.18)');
      shade.addColorStop(1, 'rgba(2,6,23,0.6)');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      // Satélites orbitando la Tierra (fuera del clip: se ocultan tras el disco)
      const st = Math.sin(tilt);
      const ct = Math.cos(tilt);
      const satPos = (sat: (typeof SATELLITES)[number], angle: number) => {
        const ox = Math.cos(angle) * sat.orb;
        const oy = Math.sin(angle) * sat.orb;
        const py = oy * Math.cos(sat.incl);
        const pz = oy * Math.sin(sat.incl);
        const y2 = py * ct - pz * st;
        const z2 = py * st + pz * ct;
        return { x: cx + ox * R, y: cy - y2 * R, z: z2 };
      };
      const tt = reduced ? 0 : t;
      for (const sat of SATELLITES) {
        const angle = tt * sat.speed + sat.phase;
        // Anillo de órbita (tenue, más claro de frente)
        ctx.lineWidth = Math.max(0.6, dpr * 0.6);
        let prev: ReturnType<typeof satPos> | null = null;
        for (let k = 0; k <= 64; k++) {
          const p = satPos(sat, (k / 64) * TAU);
          if (prev) {
            ctx.strokeStyle = prev.z > 0 && p.z > 0
              ? 'rgba(125,211,252,0.28)'
              : 'rgba(125,211,252,0.1)';
            ctx.beginPath();
            ctx.moveTo(prev.x, prev.y);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
          }
          prev = p;
        }
        // Cuerpo del satélite
        const p = satPos(sat, angle);
        const behind = p.z <= 0;
        const distToCenter = Math.hypot(p.x - cx, p.y - cy);
        if (behind && distToCenter < R * 0.985) continue; // oculto tras la Tierra
        const s = sat.size * dpr;
        const alpha = behind ? 0.55 : 1;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.sin(angle) * 0.35 + angle * 0.08);
        ctx.shadowColor = 'rgba(125,211,252,0.8)';
        ctx.shadowBlur = 8 * dpr;
        // Paneles solares
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(-11.5 * s, -1.7 * s, 6.5 * s, 3.4 * s);
        ctx.fillRect(5 * s, -1.7 * s, 6.5 * s, 3.4 * s);
        // Cuerpo
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-4.2 * s, -2.6 * s, 8.4 * s, 5.2 * s);
        // Antena
        ctx.shadowBlur = 4 * dpr;
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(0, -4 * s, 1.5 * s, 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      // Borde de la esfera
      ctx.strokeStyle = 'rgba(148,197,255,0.35)';
      ctx.lineWidth = dpr;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.stroke();

      if (!reduced) {
        rot += 0.1;
        tilt = (21 + mouseY) * D2R;
        rot += mouseX * 0.02;
      }
      raf = requestAnimationFrame(draw);
    };

    draw();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointermove', onPointer);
    };
  }, []);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
