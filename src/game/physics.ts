// Pure wheelie rules: no canvas, no DOM. Angles in degrees, speed in mph.
export const SWEET_MIN = 60;
export const SWEET_MAX = 75;
export const SCRAPE_MIN = 85;
export const LOOP_OUT = 95;
export const SCRAPE_WINDOW = 0.6; // seconds the fender props the bike up
export const MAX_LEVEL = 8;

/** Centre of mass sits 20° above the wheelbase, so the bike balances at 70°. */
const COM_OFFSET = 20;
const GRAVITY = 420;
const BRAKE_TORQUE = 900;

export interface BikeStats {
  torque: number;
  balance: number;
  topSpeed: number;
  accel: number;
}

export interface PhysState {
  angle: number;
  omega: number;
  speed: number;
  scrapeT: number;
  crashed: boolean;
}

export interface Controls {
  gas: boolean;
  brake: boolean;
}

export const newPhys = (speed = 12): PhysState => ({
  angle: 0,
  omega: 0,
  speed,
  scrapeT: 0,
  crashed: false,
});

export const inSweetSpot = (angle: number) => angle >= SWEET_MIN && angle <= SWEET_MAX;
export const isScraping = (p: PhysState) => !p.crashed && p.angle >= SCRAPE_MIN;

/** Advance the bike by dt seconds. `sens` is the extra twitchiness of a held trick. */
export function stepPhysics(
  p: PhysState,
  c: Controls,
  bike: BikeStats,
  sens: number,
  dt: number,
  wobble = 0,
): void {
  if (p.crashed) return;
  const k = 1 + sens;
  let torque = (-GRAVITY * Math.cos(((p.angle + COM_OFFSET) * Math.PI) / 180) * k) / bike.balance;
  if (c.gas) torque += bike.torque * k;
  if (c.brake && p.angle > 0) torque -= BRAKE_TORQUE;
  torque += wobble;

  if (p.angle >= SCRAPE_MIN) {
    p.scrapeT += dt;
    if (p.scrapeT < SCRAPE_WINDOW) torque -= 300 + Math.max(0, p.omega) * 14;
  } else if (p.angle < SCRAPE_MIN - 5) {
    p.scrapeT = 0;
  }

  p.omega += torque * dt;
  p.omega -= p.omega * 1.6 * bike.balance * dt;
  p.angle += p.omega * dt;

  if (p.angle <= 0) {
    p.angle = 0;
    p.omega = p.omega < -90 ? -p.omega * 0.12 : Math.max(0, p.omega);
  }
  if (p.angle > LOOP_OUT) p.crashed = true;

  if (c.brake) p.speed -= 14 * dt;
  else if (c.gas) p.speed += bike.accel * (1 - p.speed / bike.topSpeed) * dt;
  else p.speed -= 3 * dt;
  if (p.angle >= SCRAPE_MIN) p.speed -= 10 * dt;
  p.speed = Math.max(6, p.speed);
}

export interface ScoreState {
  combo: number;
  flow: number;
  level: number;
  wheelie: boolean;
}

export const newScore = (): ScoreState => ({ combo: 0, flow: 0, level: 1, wheelie: false });

export const multiplier = (sc: ScoreState, trickBonus: number) => sc.level + trickBonus;
export const cashFor = (combo: number) => Math.round(combo / 10);

/** Returns the cash banked this step (only when the front wheel lands). */
export function stepScore(
  sc: ScoreState,
  angle: number,
  speed: number,
  trickBonus: number,
  dt: number,
): number {
  if (angle > 12) sc.wheelie = true;
  if (sc.wheelie && angle < 3) {
    const banked = cashFor(sc.combo);
    sc.combo = 0;
    sc.flow = 0;
    sc.level = 1;
    sc.wheelie = false;
    return banked;
  }
  if (!sc.wheelie) return 0;
  const sweet = inSweetSpot(angle);
  if (sweet) {
    sc.flow += (dt / 2.2) * (trickBonus > 0 ? 1.5 : 1);
    if (sc.flow >= 1) {
      if (sc.level < MAX_LEVEL) {
        sc.level += 1;
        sc.flow = 0;
      } else sc.flow = 1;
    }
  } else {
    sc.flow = Math.max(0, sc.flow - dt * 0.25);
  }
  sc.combo += dt * (20 + speed * 0.6) * multiplier(sc, trickBonus) * (sweet ? 2 : 1);
  return 0;
}
