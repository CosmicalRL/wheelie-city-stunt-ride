import { describe, expect, it } from "vitest";
import { BIKES, DEFAULT_SAVE, chooseBike, choosePaint } from "@/game/data";
import {
  inSweetSpot,
  newPhys,
  newScore,
  stepPhysics,
  stepScore,
  type BikeStats,
} from "@/game/physics";

const bike: BikeStats = BIKES[0]!;
const dt = 1 / 120;

function run(p = newPhys(), c = { gas: false, brake: false }, seconds = 1) {
  for (let i = 0; i < seconds * 120; i++) stepPhysics(p, c, bike, 0, dt);
  return p;
}

describe("wheelie rules", () => {
  it("gas lifts the front wheel and releasing lets it fall", () => {
    const p = run(newPhys(), { gas: true, brake: false }, 0.3);
    expect(p.angle).toBeGreaterThan(5);
    run(p, { gas: false, brake: false }, 3);
    expect(p.angle).toBe(0);
  });

  it("loops out only past 95 degrees", () => {
    const at = (angle: number) => {
      const p = { ...newPhys(), angle, scrapeT: 9 };
      stepPhysics(p, { gas: false, brake: false }, bike, 0, 0.0001);
      return p.crashed;
    };
    expect(at(94)).toBe(false);
    expect(at(95.5)).toBe(true);
  });

  it("rear brake drops the front faster than letting go", () => {
    const coast = run({ ...newPhys(), angle: 80 }, { gas: false, brake: false }, 0.3);
    const braked = run({ ...newPhys(), angle: 80 }, { gas: false, brake: true }, 0.3);
    expect(braked.angle).toBeLessThan(coast.angle);
    expect(braked.crashed).toBe(false);
  });

  it("a scrape at 85-90 gives a brief window to recover before looping out", () => {
    const p = run({ ...newPhys(), angle: 87, omega: 20 }, { gas: false, brake: false }, 0.4);
    expect(p.crashed).toBe(false);
    run(p, { gas: false, brake: false }, 3);
    expect(p.crashed).toBe(true);
  });

  it("sweet spot is 60 to 75 degrees and builds the multiplier", () => {
    expect([59.9, 60, 75, 75.1].map(inSweetSpot)).toEqual([false, true, true, false]);
    const inside = newScore();
    const outside = newScore();
    for (let i = 0; i < 600; i++) {
      stepScore(inside, 68, 30, 0, dt);
      stepScore(outside, 40, 30, 0, dt);
    }
    expect(inside.level).toBeGreaterThan(1);
    expect(outside.level).toBe(1);
  });

  it("a held trick raises the multiplier and landing banks the combo as cash", () => {
    const plain = newScore();
    const trick = newScore();
    stepScore(plain, 40, 30, 0, 1);
    stepScore(trick, 40, 30, 2, 1);
    expect(trick.combo).toBeGreaterThan(plain.combo);
    const banked = stepScore(trick, 0, 30, 0, dt);
    expect(banked).toBeGreaterThan(0);
    expect(trick.combo).toBe(0);
  });
});

describe("garage", () => {
  it("unlocks a bike only when there is enough cash", () => {
    const poor = chooseBike({ ...DEFAULT_SAVE, cash: 2499 }, "supermoto");
    expect(poor.bikes).toEqual(["dirt"]);
    const rich = chooseBike({ ...DEFAULT_SAVE, cash: 2600 }, "supermoto");
    expect(rich).toMatchObject({ cash: 100, bike: "supermoto", bikes: ["dirt", "supermoto"] });
    expect(chooseBike(rich, "dirt")).toMatchObject({ cash: 100, bike: "dirt" });
  });

  it("charges for a paint once", () => {
    const a = choosePaint({ ...DEFAULT_SAVE, cash: 500 }, "red");
    expect(a).toMatchObject({ cash: 100, paint: "red" });
    expect(choosePaint(choosePaint(a, "black"), "red").cash).toBe(100);
  });
});
