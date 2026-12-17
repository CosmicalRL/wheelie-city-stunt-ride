// Framework-free canvas game: simulation + drawing. React only feeds input and shows menus.
import { BIKES, PAINTS, TRICKS, type BikeDef } from "./data";
import {
  LOOP_OUT,
  SCRAPE_MIN,
  SWEET_MAX,
  SWEET_MIN,
  inSweetSpot,
  multiplier,
  newPhys,
  newScore,
  stepPhysics,
  stepScore,
  type PhysState,
  type ScoreState,
} from "./physics";

export interface GameInput {
  gas: boolean;
  brake: boolean;
  /** index into TRICKS, -1 for none */
  trick: number;
}

export interface RunSummary {
  distance: number;
  cash: number;
  newBest: boolean;
}

export interface GameCallbacks {
  onBank(amount: number): void;
  onOver(summary: RunSummary): void;
}

type Pt = [number, number];
interface Pose {
  hip: Pt;
  sh: Pt;
  h1: Pt;
  h2: Pt;
  f1: Pt;
  f2: Pt;
}
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
}
interface Popup {
  text: string;
  color: string;
  life: number;
}

const R = 30; // wheel radius in world units
const WHEELBASE = 104;
const PX_PER_FT = 14;
const BAR: Pt = [80, -64];
const PEG: Pt = [40, -8];

const POSES: Record<string, Pose> = {
  ride: { hip: [24, -52], sh: [46, -90], h1: BAR, h2: BAR, f1: PEG, f2: PEG },
  onehand: { hip: [24, -52], sh: [42, -92], h1: [4, -114], h2: BAR, f1: PEG, f2: PEG },
  seatstand: { hip: [20, -86], sh: [52, -116], h1: BAR, h2: BAR, f1: [30, -52], f2: [16, -52] },
  kneeknock: { hip: [24, -52], sh: [46, -90], h1: BAR, h2: BAR, f1: [66, -30], f2: [8, -16] },
  nohand: { hip: [24, -52], sh: [34, -95], h1: [64, -128], h2: [2, -124], f1: PEG, f2: PEG },
  crash: { hip: [20, -56], sh: [30, -96], h1: [60, -132], h2: [0, -124], f1: [62, -24], f2: [50, -44] },
};
const TRICK_POSES = ["onehand", "seatstand", "kneeknock", "nohand"];

const C = {
  white: "#ffffff",
  red: "#ff3b30",
  green: "#3ddc84",
  amber: "#ffc23d",
  dim: "rgba(255,255,255,0.6)",
};

const DISPLAY = "Unbounded, system-ui, sans-serif";
const BODY = '"Hanken Grotesk", system-ui, sans-serif';

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const fmt = (n: number) => Math.floor(n).toLocaleString("en-US");

/** Two-bone joint (elbow or knee) between a and b. */
function joint(a: Pt, b: Pt, l1: number, l2: number, dir: number): Pt {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.max(0.001, Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01));
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * dir;
  const ux = dx / d;
  const uy = dy / d;
  return [a[0] + ux * along - uy * off, a[1] + uy * along + ux * off];
}

export class Game {
  input: GameInput = { gas: false, brake: false, trick: -1 };
  totalCash = 0;
  best = 0;

  private ctx: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private s = 1;
  private u = 1;
  private gy = 0;
  private bikeX = 0;
  private mode: "attract" | "run" | "over" = "attract";
  private paused = false;
  private phys: PhysState = newPhys(28);
  private score: ScoreState = newScore();
  private camX = 0;
  private wheelRot = 0;
  private t = 0;
  private distance = 0;
  private runCash = 0;
  private overT = 0;
  private reported = false;
  private danger = false;
  private braked = false;
  private pose: Pose = structuredClone(POSES["ride"]!);
  private particles: Particle[] = [];
  private popups: Popup[] = [];
  private bike: BikeDef = BIKES[0]!;
  private paint = PAINTS[0]!.color;
  private raf = 0;
  private last = 0;
  private observer: ResizeObserver;

  constructor(
    private canvas: HTMLCanvasElement,
    private cbs: GameCallbacks,
  ) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not supported");
    this.ctx = ctx;
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    this.resize();
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.observer.disconnect();
  }

  setLoadout(bikeId: string, paintId: string) {
    this.bike = BIKES.find((b) => b.id === bikeId) ?? BIKES[0]!;
    this.paint = (PAINTS.find((p) => p.id === paintId) ?? PAINTS[0]!).color;
  }

  setPaused(p: boolean) {
    this.paused = p;
  }

  startRun() {
    this.mode = "run";
    this.paused = false;
    this.phys = newPhys(12);
    this.score = newScore();
    this.distance = 0;
    this.runCash = 0;
    this.overT = 0;
    this.reported = false;
    this.danger = false;
    this.particles = [];
    this.popups = [];
  }

  toMenu() {
    this.mode = "attract";
    this.paused = false;
    this.phys = newPhys(28);
    this.score = newScore();
    this.particles = [];
    this.popups = [];
  }

  /** Read-only snapshot for checks and debugging. */
  snapshot() {
    return {
      mode: this.mode,
      angle: this.phys.angle,
      speed: this.phys.speed,
      distance: this.distance,
      combo: this.score.combo,
      level: this.score.level,
      runCash: this.runCash,
    };
  }

  private resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = Math.max(1, rect.width);
    this.h = Math.max(1, rect.height);
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const portrait = this.h > this.w;
    this.s = Math.min(2.2, this.h * 0.0022, this.w * 0.0028);
    this.u = Math.max(0.85, Math.min(1.7, Math.min(this.w, this.h) / 420));
    this.gy = this.h * (portrait ? 0.56 : 0.78);
    this.bikeX = this.w * (portrait ? 0.3 : 0.4);
  }

  private frame = (now: number) => {
    const dt = Math.min(0.033, (now - this.last) / 1000 || 0);
    this.last = now;
    if (!this.paused) this.update(dt);
    this.render();
    this.raf = requestAnimationFrame(this.frame);
  };

  private popup(text: string, color: string) {
    this.popups.push({ text, color, life: 1.6 });
    if (this.popups.length > 3) this.popups.shift();
  }

  private update(dt: number) {
    this.t += dt;
    const p = this.phys;
    let target = "ride";

    if (this.mode === "over") {
      p.omega = Math.max(0, p.omega - 260 * dt);
      p.angle = Math.min(176, p.angle + (p.angle < 176 ? Math.max(p.omega, 160) : 0) * dt);
      p.speed = Math.max(0, p.speed - 34 * dt);
      if (p.speed > 3) this.sparks(3);
      target = "crash";
      this.overT += dt;
      if (this.overT > 1.3 && !this.reported) {
        this.reported = true;
        const newBest = this.distance > this.best;
        if (newBest) this.best = Math.floor(this.distance);
        this.cbs.onOver({ distance: Math.floor(this.distance), cash: this.runCash, newBest });
      }
    } else {
      const attract = this.mode === "attract";
      const input = attract
        ? { gas: p.angle < 63 + Math.sin(this.t * 1.3) * 5 && p.omega < 30, brake: false, trick: -1 }
        : this.input;
      const trick = TRICKS[input.trick];
      const sens = trick?.sens ?? 0;
      if (trick && p.angle > 12) target = TRICK_POSES[input.trick] ?? "ride";
      const active = trick && p.angle > 12 ? trick : undefined;
      for (let i = 0; i < 2; i++) {
        const wobble = active ? (Math.random() - 0.5) * sens * 1400 : 0;
        stepPhysics(p, input, this.bike, active ? sens : 0, dt / 2, wobble);
      }
      if (attract) p.speed = Math.min(p.speed, 30);

      if (!attract) {
        const banked = stepScore(this.score, p.angle, p.speed, active?.bonus ?? 0, dt);
        if (banked > 0) {
          this.runCash += banked;
          this.totalCash += banked;
          this.cbs.onBank(banked);
          this.popup(`Banked +$${fmt(banked)}`, C.green);
          this.dust();
        }
        if (p.angle >= 82) {
          if (!this.danger) this.braked = false;
          this.danger = true;
          if (input.brake) this.braked = true;
        } else if (this.danger && p.angle < 74) {
          this.danger = false;
          if (this.braked) {
            this.score.combo += 200;
            this.popup("Brake save +200", C.amber);
          }
        }
        if (p.crashed) {
          this.mode = "over";
          this.score.combo = 0;
          this.popup("Looped out", C.red);
        }
      }
      if (p.angle >= SCRAPE_MIN) this.sparks(5);
    }

    const dx = p.speed * 1.467 * dt;
    this.distance += this.mode === "attract" ? 0 : dx;
    this.camX += dx * PX_PER_FT;
    this.wheelRot += (dx * PX_PER_FT) / R;

    const k = 1 - Math.exp(-dt * 11);
    const to = POSES[target] ?? POSES["ride"]!;
    for (const key of ["hip", "sh", "h1", "h2", "f1", "f2"] as const) {
      this.pose[key][0] = lerp(this.pose[key][0], to[key][0], k);
      this.pose[key][1] = lerp(this.pose[key][1], to[key][1], k);
    }

    for (const q of this.particles) {
      q.life -= dt;
      q.vy += 900 * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      if (q.y > 0) {
        q.y = 0;
        q.vy *= -0.35;
      }
    }
    this.particles = this.particles.filter((q) => q.life > 0);
    for (const q of this.popups) q.life -= dt;
    this.popups = this.popups.filter((q) => q.life > 0);
  }

  // Particle coordinates are in world units relative to the rear tyre's contact point.
  private sparks(n: number) {
    for (let i = 0; i < n; i++) {
      const max = 0.25 + Math.random() * 0.35;
      this.particles.push({
        x: -30 + Math.random() * 8,
        y: -2,
        vx: -(120 + Math.random() * 380) - this.phys.speed * 4,
        vy: -(60 + Math.random() * 300),
        life: max,
        max,
        color: Math.random() > 0.5 ? "#ffd75a" : "#ff8a2a",
      });
    }
  }

  private dust() {
    for (let i = 0; i < 10; i++) {
      const max = 0.4 + Math.random() * 0.3;
      this.particles.push({
        x: WHEELBASE + (Math.random() - 0.5) * 30,
        y: -2,
        vx: -(40 + Math.random() * 200),
        vy: -(40 + Math.random() * 120),
        life: max,
        max,
        color: "rgba(210,210,225,0.7)",
      });
    }
  }

  // ---------------------------------------------------------------- drawing

  private render() {
    const { ctx, w, h } = this;
    ctx.clearRect(0, 0, w, h);
    this.drawSky();
    this.drawCity();
    this.drawRoad();
    this.drawBike();
    this.drawParticles();
    this.drawSpeedLines();
    if (this.mode !== "attract") this.drawHud();
  }

  private drawSky() {
    const { ctx, w, h, gy } = this;
    const g = ctx.createLinearGradient(0, 0, 0, gy);
    g.addColorStop(0, "#090b1c");
    g.addColorStop(0.55, "#241a40");
    g.addColorStop(1, "#5a3a62");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const x = hash(i * 3.1) * w;
      const y = hash(i * 7.7) * gy * 0.7;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(this.t * (0.4 + hash(i) * 1.2) + i));
      ctx.fillStyle = `rgba(255,255,255,${(0.25 + hash(i * 1.9) * 0.6) * tw})`;
      const r = 0.6 + hash(i * 5.3) * 1.2;
      ctx.fillRect(x, y, r, r);
    }
    const mx = w * 0.76;
    const my = gy * 0.22;
    const mr = Math.max(14, 26 * this.s);
    const glow = ctx.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 4);
    glow.addColorStop(0, "rgba(220,215,255,0.22)");
    glow.addColorStop(1, "rgba(220,215,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(mx - mr * 4, my - mr * 4, mr * 8, mr * 8);
    ctx.fillStyle = "#d9d6e8";
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(150,145,180,0.5)";
    for (const [ox, oy, rr] of [
      [-0.3, -0.2, 0.22],
      [0.25, 0.3, 0.16],
      [0.35, -0.35, 0.1],
    ] as const) {
      ctx.beginPath();
      ctx.arc(mx + ox * mr, my + oy * mr, rr * mr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private buildings(
    par: number,
    slot: number,
    minH: number,
    maxH: number,
    body: string,
    lit: string | null,
    seed: number,
  ) {
    const { ctx, s, w } = this;
    const baseY = this.gy - 34 * s;
    const off = this.camX * par;
    const first = Math.floor(off / slot) - 1;
    const n = Math.ceil(w / (slot * s)) + 3;
    for (let i = first; i < first + n; i++) {
      const bw = slot * (0.66 + 0.34 * hash(i * 2.1 + seed));
      const bh = minH + (maxH - minH) * hash(i * 1.37 + seed);
      const x = (i * slot - off) * s;
      const y = baseY - bh * s;
      ctx.fillStyle = body;
      ctx.fillRect(x, y, bw * s + 1, bh * s + 1);
      if (hash(i * 4.4 + seed) > 0.6) {
        ctx.fillRect(x + bw * 0.2 * s, y - 14 * s, bw * 0.25 * s, 14 * s);
        ctx.fillRect(x + bw * 0.7 * s, y - 30 * s, 2 * s, 30 * s);
      }
      if (!lit) continue;
      const cols = Math.floor((bw - 10) / 22);
      const rows = Math.floor((bh - 12) / 28);
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const v = hash(i * 13.3 + c * 7.1 + r * 3.7 + seed);
          if (v < 0.5) continue;
          ctx.fillStyle = v > 0.93 ? "#8fd8ff" : lit;
          ctx.globalAlpha = 0.45 + v * 0.5;
          ctx.fillRect(x + (10 + c * 22) * s, y + (12 + r * 28) * s, 10 * s, 14 * s);
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  private drawCity() {
    const { ctx, s, w, gy } = this;
    this.buildings(0.05, 150, 180, 380, "#17162d", null, 11);
    this.buildings(0.14, 190, 130, 300, "#1f1d3a", "#f3c26b", 37);
    // street-level shops
    const baseY = gy - 34 * s;
    const slot = 230;
    const off = this.camX * 0.42;
    const first = Math.floor(off / slot) - 1;
    const neon = ["#ff4d8d", "#39d5ff", "#ffc23d", "#8cff6b"];
    for (let i = first; i < first + Math.ceil(w / (slot * s)) + 3; i++) {
      const bw = slot * (0.78 + 0.2 * hash(i * 3.3));
      const bh = 70 + 60 * hash(i * 5.9);
      const x = (i * slot - off) * s;
      const y = baseY - bh * s;
      ctx.fillStyle = "#2b2848";
      ctx.fillRect(x, y, bw * s, bh * s + 1);
      ctx.fillStyle = "#3a365c";
      ctx.fillRect(x, y, bw * s, 6 * s);
      // shop window
      ctx.fillStyle = "rgba(255,214,140,0.85)";
      ctx.fillRect(x + 14 * s, baseY - 42 * s, bw * 0.5 * s, 30 * s);
      ctx.fillStyle = "#1a1830";
      ctx.fillRect(x + (bw * 0.5 + 26) * s, baseY - 46 * s, 22 * s, 46 * s);
      // awning + neon sign
      const col = neon[Math.floor(hash(i * 9.1) * neon.length)] ?? "#ff4d8d";
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.18;
      ctx.fillRect(x + 8 * s, baseY - 68 * s, bw * 0.62 * s, 24 * s);
      ctx.globalAlpha = 1;
      ctx.fillRect(x + 14 * s, baseY - 62 * s, bw * 0.5 * s, 10 * s);
    }
  }

  private drawRoad() {
    const { ctx, s, w, h, gy } = this;
    const baseY = gy - 34 * s;
    const roadY = gy - 20 * s;
    // sidewalk
    ctx.fillStyle = "#3b3955";
    ctx.fillRect(0, baseY, w, roadY - baseY);
    ctx.fillStyle = "#55526f";
    ctx.fillRect(0, roadY - 3 * s, w, 3 * s);
    // asphalt
    const g = ctx.createLinearGradient(0, roadY, 0, h);
    g.addColorStop(0, "#25252f");
    g.addColorStop(0.5, "#1a1a22");
    g.addColorStop(1, "#101016");
    ctx.fillStyle = g;
    ctx.fillRect(0, roadY, w, h - roadY);
    ctx.fillStyle = "rgba(255,255,255,0.28)";
    ctx.fillRect(0, roadY + 8 * s, w, 2 * s);
    // lane dashes
    const period = 150;
    const start = -((this.camX % period) + period) % period;
    ctx.fillStyle = "rgba(255,255,255,0.6)";
    for (let x = start; x * s < w; x += period) ctx.fillRect(x * s, gy + 46 * s, 70 * s, 5 * s);
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fillRect(0, gy + 150 * s, w, 3 * s);
    // street lamps
    const gap = 470;
    const first = Math.floor(this.camX / gap) - 1;
    for (let i = first; i < first + Math.ceil(w / (gap * s)) + 3; i++) {
      const x = (i * gap - this.camX) * s;
      const top = baseY - 170 * s;
      const cone = ctx.createLinearGradient(0, top, 0, roadY);
      cone.addColorStop(0, "rgba(255,221,150,0.3)");
      cone.addColorStop(1, "rgba(255,221,150,0)");
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(x + 30 * s, top + 4 * s);
      ctx.lineTo(x + 110 * s, roadY);
      ctx.lineTo(x - 50 * s, roadY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#14131f";
      ctx.fillRect(x - 2.5 * s, top, 5 * s, baseY - top + 8 * s);
      ctx.fillRect(x - 2.5 * s, top, 36 * s, 4 * s);
      ctx.fillStyle = "#ffe2a3";
      ctx.fillRect(x + 22 * s, top + 4 * s, 14 * s, 4 * s);
    }
  }

  private drawBike() {
    const { ctx, s, gy } = this;
    const a = (this.phys.angle * Math.PI) / 180;
    const look = this.bike.look;
    const paint = this.paint;
    const x = this.bikeX;

    // crisp ground shadow
    const front = Math.cos(a) * WHEELBASE;
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.beginPath();
    ctx.ellipse(
      x + (Math.min(0, front) + Math.max(WHEELBASE * 0.25, front)) * 0.5 * s,
      gy + 3 * s,
      (Math.abs(front) * 0.5 + 44) * s,
      7 * s,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    ctx.save();
    ctx.translate(x, gy - R * s);
    ctx.scale(s, s);
    ctx.rotate(-a);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const line = (pts: Pt[], color: string, width: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.stroke();
    };
    const poly = (pts: Pt[], color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.closePath();
      ctx.fill();
    };

    const P = this.pose;
    const neck: Pt = [P.sh[0] + (P.sh[0] - P.hip[0]) * 0.1, P.sh[1] + (P.sh[1] - P.hip[1]) * 0.1];

    // far-side limbs
    line([P.hip, joint(P.hip, P.f2, 30, 32, -1), P.f2], "#3f5d86", 9);
    line([P.sh, joint(P.sh, P.h2, 30, 30, 1), P.h2], "#b9b5ab", 7);

    // wheels
    for (const wx of [0, WHEELBASE]) {
      ctx.save();
      ctx.translate(wx, 0);
      ctx.rotate(a + this.wheelRot);
      ctx.strokeStyle = "#0d0d12";
      ctx.lineWidth = look.tyre;
      ctx.beginPath();
      ctx.arc(0, 0, R - look.tyre / 2, 0, Math.PI * 2);
      ctx.stroke();
      if (look.knobby) {
        ctx.setLineDash([4, 4.2]);
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, R, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.strokeStyle = "#a9aebd";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, R - look.tyre - 1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(190,195,210,0.75)";
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const sa = (i / 10) * Math.PI * 2;
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(sa) * (R - look.tyre - 1), Math.sin(sa) * (R - look.tyre - 1));
      }
      ctx.stroke();
      ctx.fillStyle = "#6c7182";
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1a1b22";
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // chassis
    line([[0, 0], [42, -10]], "#3a3d4a", 6);
    line([[30, -14], [36, -40]], "#d9a23a", 4);
    line([[104, 0], [80, -60]], "#c3c7d3", 5);
    line([[92, -30], [80, -60]], "#2a2c36", 7);
    line([[40, -10], [34, -44], [74, -54], [68, -10]], "#30323d", 5);
    poly([[38, -34], [66, -36], [70, -6], [40, -4]], "#22242c");
    poly([[44, -30], [60, -31], [62, -12], [46, -11]], "#3b3e4c");
    if (look.highPipe) {
      ctx.strokeStyle = "#7c8294";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(60, -20);
      ctx.quadraticCurveTo(40, -44, 2, -36);
      ctx.stroke();
    } else {
      line([[58, -8], [22, -6]], "#7c8294", 5);
      line([[22, -6], [-2, -12]], "#555a69", 8);
    }
    if (look.tank > 1.2) poly([[40, -4], [70, -6], [62, 6], [46, 6]], paint);

    // rear fender / tail: its tip touches the ground near 85°
    ctx.strokeStyle = paint;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(30, -44);
    ctx.quadraticCurveTo(0, -48, -33, -29);
    ctx.stroke();
    poly([[12, -44], [34, -46], [32, -26], [18, -30]], paint);
    line([[4, -48], [46, -50]], "#0e0e13", 8);

    // tank
    ctx.save();
    ctx.translate(60, -47);
    ctx.scale(look.tank, look.tank);
    poly([[-16, -3], [0, -11], [16, -7], [18, 3], [-4, 9], [-16, 5]], paint);
    line([[-10, -3], [8, -8]], "rgba(255,255,255,0.35)", 2);
    ctx.restore();

    // front fender, plate, bars
    if (look.highFender) {
      ctx.strokeStyle = paint;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(80, -46);
      ctx.quadraticCurveTo(100, -50, 120, -38);
      ctx.stroke();
    } else {
      ctx.strokeStyle = paint;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(WHEELBASE, 0, R + 5, -Math.PI * 0.85, -Math.PI * 0.3);
      ctx.stroke();
    }
    poly([[84, -68], [93, -63], [91, -50], [83, -52]], "#e9ebf2");
    line([[80, -60], [78, -67]], "#2a2c36", 4);
    ctx.fillStyle = "#101014";
    ctx.beginPath();
    ctx.arc(BAR[0], BAR[1], 4, 0, Math.PI * 2);
    ctx.fill();

    // rider
    line([P.hip, joint(P.hip, P.f1, 30, 32, -1), P.f1], "#5b82b8", 10);
    line([P.f1, [P.f1[0] + 10, P.f1[1] + 1]], "#f1f1f4", 7);
    line([P.hip, neck], "#ece9e1", 17);
    const head: Pt = [
      neck[0] + (P.sh[0] - P.hip[0]) * 0.28 + 3,
      neck[1] + (P.sh[1] - P.hip[1]) * 0.28,
    ];
    ctx.fillStyle = "#15151c";
    ctx.beginPath();
    ctx.arc(head[0], head[1], 11.5, 0, Math.PI * 2);
    ctx.fill();
    poly(
      [
        [head[0] + 2, head[1] - 5],
        [head[0] + 12, head[1] - 3],
        [head[0] + 12, head[1] + 4],
        [head[0] + 3, head[1] + 3],
      ],
      "#8a5a3c",
    );
    poly(
      [
        [head[0] + 4, head[1] + 3],
        [head[0] + 15, head[1] + 4],
        [head[0] + 12, head[1] + 11],
        [head[0] + 2, head[1] + 10],
      ],
      "#15151c",
    );
    const elbow = joint(P.sh, P.h1, 30, 30, 1);
    line([P.sh, elbow], "#ece9e1", 8);
    line([elbow, P.h1], "#8a5a3c", 6);
    ctx.restore();
  }

  private drawParticles() {
    const { ctx, s, gy } = this;
    ctx.lineCap = "round";
    for (const q of this.particles) {
      ctx.globalAlpha = Math.max(0, q.life / q.max);
      ctx.strokeStyle = q.color;
      ctx.lineWidth = 2.2 * s;
      const x = this.bikeX + q.x * s;
      const y = gy + q.y * s;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - q.vx * 0.02 * s, y - q.vy * 0.02 * s);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  private drawSpeedLines() {
    const { ctx, w, h } = this;
    const k = Math.min(1, Math.max(0, (this.phys.speed - 18) / 45));
    if (k <= 0) return;
    ctx.strokeStyle = "#ffffff";
    ctx.lineCap = "round";
    for (let i = 0; i < 16; i++) {
      const len = (60 + hash(i * 2.3) * 160) * this.s * (0.5 + k);
      const span = w + len;
      const x = w - ((this.camX * this.s * (1.5 + hash(i * 4.1)) + hash(i * 9.7) * span) % span);
      const y = h * (0.12 + hash(i * 6.3) * 0.86);
      ctx.globalAlpha = k * (0.08 + hash(i * 8.9) * 0.2);
      ctx.lineWidth = (1 + hash(i * 1.7) * 2) * this.s;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  private drawHud() {
    const { ctx, w, u } = this;
    const pad = 14 * u;
    const top = 12 * u;
    const narrow = w < 640;
    const input = this.input;
    const trick = this.phys.angle > 12 ? TRICKS[input.trick] : undefined;
    const mult = multiplier(this.score, trick?.bonus ?? 0);
    ctx.textBaseline = "top";

    // combo score, multiplier, flow
    ctx.textAlign = "left";
    ctx.fillStyle = C.white;
    ctx.font = `900 ${30 * u}px ${DISPLAY}`;
    ctx.fillText(fmt(this.score.combo), pad, top);
    ctx.fillStyle = C.red;
    ctx.font = `900 ${17 * u}px ${DISPLAY}`;
    const multText = `×${mult}`;
    ctx.fillText(multText, pad, top + 40 * u);
    const bx = pad + ctx.measureText(multText).width + 10 * u;
    const bw = 120 * u;
    const by = top + 47 * u;
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, 5 * u, 3 * u);
    ctx.fill();
    const fill = bw * this.score.flow;
    if (fill > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(bx, by, fill, 5 * u, 3 * u);
      ctx.clip();
      ctx.fillStyle = C.red;
      ctx.fillRect(bx, by, fill, 5 * u);
      ctx.fillStyle = C.white;
      for (let x = bx - 10 * u; x < bx + fill; x += 16 * u) {
        ctx.beginPath();
        ctx.moveTo(x + 8 * u, by);
        ctx.lineTo(x + 14 * u, by);
        ctx.lineTo(x + 10 * u, by + 5 * u);
        ctx.lineTo(x + 4 * u, by + 5 * u);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.fillStyle = C.dim;
    ctx.font = `600 ${12 * u}px ${BODY}`;
    ctx.fillText("Flow", bx + bw + 8 * u, top + 42 * u);
    ctx.fillStyle = C.green;
    ctx.font = `800 ${15 * u}px ${BODY}`;
    ctx.fillText(`$${fmt(this.totalCash)}`, pad, top + 66 * u);
    const cw = ctx.measureText(`$${fmt(this.totalCash)}`).width;
    ctx.fillStyle = C.dim;
    ctx.font = `600 ${12 * u}px ${BODY}`;
    ctx.fillText("cash", pad + cw + 6 * u, top + 68 * u);

    // distance (left of the pause button)
    const rx = w - pad - 54 * u;
    ctx.textAlign = "right";
    ctx.fillStyle = C.dim;
    ctx.font = `700 ${12 * u}px ${BODY}`;
    ctx.fillText("ft", rx, top + 16 * u);
    const ftW = ctx.measureText("ft").width + 5 * u;
    ctx.fillStyle = C.white;
    ctx.font = `900 ${30 * u}px ${DISPLAY}`;
    ctx.fillText(fmt(this.distance), rx - ftW, top);
    ctx.fillStyle = C.dim;
    ctx.font = `600 ${13 * u}px ${BODY}`;
    ctx.fillText(`Best ${fmt(Math.max(this.best, this.distance))} ft`, rx, top + 42 * u);

    // speedo
    const sy = top + 94 * u;
    ctx.fillStyle = "#0b0b10";
    ctx.beginPath();
    ctx.roundRect(pad, sy, 104 * u, 50 * u, 9 * u);
    ctx.fill();
    ctx.fillStyle = "#d5d9df";
    ctx.beginPath();
    ctx.roundRect(pad + 6 * u, sy + 6 * u, 92 * u, 38 * u, 4 * u);
    ctx.fill();
    ctx.fillStyle = "#17181d";
    ctx.textAlign = "left";
    ctx.font = `700 ${8 * u}px ${BODY}`;
    ctx.fillText(this.bike.name.toUpperCase(), pad + 11 * u, sy + 9 * u);
    ctx.textAlign = "right";
    ctx.fillText("MPH", pad + 93 * u, sy + 30 * u);
    ctx.font = `800 ${24 * u}px ${BODY}`;
    ctx.fillText(String(Math.round(this.phys.speed)), pad + 72 * u, sy + 17 * u);

    // balance gauge
    const r = 46 * u;
    const cx = w / 2;
    const cy = (narrow ? top + 150 * u : top + 4 * u) + r;
    const ang = (deg: number) => Math.PI + (Math.min(100, Math.max(0, deg)) / 100) * Math.PI;
    ctx.fillStyle = "rgba(8,8,14,0.8)";
    ctx.beginPath();
    ctx.arc(cx, cy, r + 8 * u, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.lineCap = "butt";
    ctx.lineWidth = 7 * u;
    const arc = (from: number, to: number, color: string) => {
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.arc(cx, cy, r, ang(from), ang(to));
      ctx.stroke();
    };
    arc(0, 100, "#30323f");
    arc(SWEET_MIN, SWEET_MAX, C.green);
    arc(SCRAPE_MIN, LOOP_OUT, C.amber);
    arc(LOOP_OUT, 100, C.red);
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 1.5 * u;
    ctx.beginPath();
    for (let d = 0; d <= 100; d += 10) {
      const t = ang(d);
      ctx.moveTo(cx + Math.cos(t) * (r - 9 * u), cy + Math.sin(t) * (r - 9 * u));
      ctx.lineTo(cx + Math.cos(t) * (r - 5 * u), cy + Math.sin(t) * (r - 5 * u));
    }
    ctx.stroke();
    const deg = this.phys.angle;
    const sweet = inSweetSpot(deg);
    const needle = deg >= SCRAPE_MIN ? C.red : sweet ? C.green : C.white;
    const na = ang(deg);
    ctx.strokeStyle = needle;
    ctx.lineCap = "round";
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(na) * (r + 2 * u), cy + Math.sin(na) * (r + 2 * u));
    ctx.stroke();
    ctx.fillStyle = C.white;
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = "center";
    ctx.fillStyle = needle;
    ctx.font = `900 ${13 * u}px ${DISPLAY}`;
    ctx.fillText(`${Math.round(Math.min(deg, 180))}°`, cx, cy - 26 * u);
    let ly = cy + 12 * u;
    const label = trick ? trick.name.toUpperCase() : sweet ? "SWEET SPOT" : "";
    if (label) {
      ctx.fillStyle = trick ? C.white : C.green;
      ctx.font = `800 ${10 * u}px ${DISPLAY}`;
      ctx.fillText(label, cx, ly);
    }
    ly += 20 * u;
    for (const q of this.popups) {
      ctx.globalAlpha = Math.min(1, q.life * 2);
      ctx.fillStyle = q.color;
      ctx.font = `900 ${15 * u}px ${DISPLAY}`;
      ctx.fillText(q.text, cx, ly);
      ly += 22 * u;
    }
    ctx.globalAlpha = 1;
  }
}
