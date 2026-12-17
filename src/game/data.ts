import type { BikeStats } from "./physics";

export interface BikeDef extends BikeStats {
  id: string;
  name: string;
  tagline: string;
  price: number;
  look: { knobby: boolean; tyre: number; highFender: boolean; highPipe: boolean; tank: number };
}

export const BIKES: BikeDef[] = [
  {
    id: "dirt",
    name: "Dirt Bike",
    tagline: "Light, forgiving, easy to hold up.",
    price: 0,
    torque: 600,
    balance: 1,
    topSpeed: 45,
    accel: 22,
    look: { knobby: true, tyre: 9, highFender: true, highPipe: true, tank: 1 },
  },
  {
    id: "supermoto",
    name: "Supermoto",
    tagline: "More punch and the steadiest balance.",
    price: 2500,
    torque: 720,
    balance: 1.25,
    topSpeed: 60,
    accel: 28,
    look: { knobby: false, tyre: 10, highFender: true, highPipe: false, tank: 1.05 },
  },
  {
    id: "streetfighter",
    name: "Streetfighter",
    tagline: "Huge torque, twitchy, big scores.",
    price: 7000,
    torque: 880,
    balance: 0.85,
    topSpeed: 80,
    accel: 36,
    look: { knobby: false, tyre: 13, highFender: false, highPipe: false, tank: 1.25 },
  },
];

export interface PaintDef {
  id: string;
  name: string;
  color: string;
  price: number;
}

export const PAINTS: PaintDef[] = [
  { id: "black", name: "Jet Black", color: "#23252e", price: 0 },
  { id: "red", name: "Signal Red", color: "#ff3b30", price: 400 },
  { id: "lime", name: "Volt Lime", color: "#b6f23a", price: 400 },
  { id: "blue", name: "Electric Blue", color: "#2f7bff", price: 400 },
  { id: "orange", name: "Sunset Orange", color: "#ff8a1f", price: 600 },
  { id: "white", name: "Ice White", color: "#eef0f5", price: 600 },
];

export interface TrickDef {
  name: string;
  label: string;
  bonus: number;
  sens: number;
}

export const TRICKS: TrickDef[] = [
  { name: "One-Hander", label: "One hand", bonus: 1, sens: 0.15 },
  { name: "Seat Stand", label: "Seat stand", bonus: 2, sens: 0.3 },
  { name: "Knee Knock", label: "Knee knock", bonus: 2, sens: 0.22 },
  { name: "No-Hander", label: "No hands", bonus: 3, sens: 0.45 },
];

export interface Save {
  cash: number;
  bikes: string[];
  paints: string[];
  bike: string;
  paint: string;
  best: number;
}

export const DEFAULT_SAVE: Save = {
  cash: 0,
  bikes: ["dirt"],
  paints: ["black"],
  bike: "dirt",
  paint: "black",
  best: 0,
};

const KEY = "wheelie-kings-save-v1";

const strings = (v: unknown, fallback: string[]) =>
  Array.isArray(v) && v.every((x) => typeof x === "string") ? (v as string[]) : fallback;

export function loadSave(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_SAVE;
    const d = JSON.parse(raw) as Record<string, unknown>;
    const bikes = strings(d["bikes"], DEFAULT_SAVE.bikes);
    const paints = strings(d["paints"], DEFAULT_SAVE.paints);
    const bike = typeof d["bike"] === "string" && bikes.includes(d["bike"]) ? d["bike"] : "dirt";
    const paint =
      typeof d["paint"] === "string" && paints.includes(d["paint"]) ? d["paint"] : "black";
    return {
      cash: typeof d["cash"] === "number" && d["cash"] >= 0 ? Math.floor(d["cash"]) : 0,
      best: typeof d["best"] === "number" && d["best"] >= 0 ? Math.floor(d["best"]) : 0,
      bikes,
      paints,
      bike,
      paint,
    };
  } catch {
    return DEFAULT_SAVE;
  }
}

export function storeSave(save: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // storage full or blocked: the run still works, progress just is not kept
  }
}

/** Owned bikes are selected for free; locked ones are bought only with enough cash. */
export function chooseBike(save: Save, id: string): Save {
  const bike = BIKES.find((b) => b.id === id);
  if (!bike) return save;
  if (save.bikes.includes(id)) return { ...save, bike: id };
  if (save.cash < bike.price) return save;
  return { ...save, cash: save.cash - bike.price, bikes: [...save.bikes, id], bike: id };
}

export function choosePaint(save: Save, id: string): Save {
  const paint = PAINTS.find((p) => p.id === id);
  if (!paint) return save;
  if (save.paints.includes(id)) return { ...save, paint: id };
  if (save.cash < paint.price) return save;
  return { ...save, cash: save.cash - paint.price, paints: [...save.paints, id], paint: id };
}
