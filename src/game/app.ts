// Framework-free game shell: menus, touch/keyboard controls and the garage around the canvas.
// No React or Tailwind here: this module is also bundled into the single-file HTML build.
import {
  BIKES,
  PAINTS,
  TRICKS,
  chooseBike,
  choosePaint,
  loadSave,
  storeSave,
  type Save,
} from "./data";
import { Game, type RunSummary } from "./engine";
import { CSS } from "./styles";

type Screen = "menu" | "run" | "paused" | "over" | "garage" | "howto";

const money = (n: number) => `$${Math.floor(n).toLocaleString("en-US")}`;

function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = "",
  text = "",
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

function button(cls: string, text: string, onClick?: () => void): HTMLButtonElement {
  const b = h("button", cls, text);
  b.type = "button";
  if (onClick) b.addEventListener("click", onClick);
  return b;
}

/** Builds the whole game inside `root` and returns a cleanup function. */
export function mountGame(root: HTMLElement): () => void {
  if (!document.getElementById("wk-css")) {
    const style = h("style");
    style.id = "wk-css";
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  let save: Save = loadSave();
  let screen: Screen = "menu";
  let lastRun: RunSummary = { distance: 0, cash: 0, newBest: false };

  root.classList.add("wk");
  const canvas = h("canvas");
  canvas.setAttribute("aria-label", "Wheelie Kings game");
  const menu = h("div", "wk-menu");
  const ctl = h("div");
  const veil = h("div", "wk-veil");
  const panel = h("div", "wk-panel");
  veil.appendChild(panel);
  root.replaceChildren(canvas, ctl, menu, veil);

  const game = new Game(canvas, {
    onBank: (amount) => {
      save = { ...save, cash: save.cash + amount };
      storeSave(save);
    },
    onOver: (summary) => {
      lastRun = summary;
      if (summary.distance > save.best) save = { ...save, best: summary.distance };
      storeSave(save);
      show("over");
    },
  });
  game.totalCash = save.cash;
  game.best = save.best;
  game.setLoadout(save.bike, save.paint);
  (window as unknown as { __wheelie?: Game }).__wheelie = game;

  // ------------------------------------------------------------ held controls
  const held = { gas: new Set<string>(), brake: new Set<string>() };
  const trickHeld: number[] = [];
  const gasBtn = button("wk-round wk-gas", "Gas");
  const brakeBtn = button("wk-round wk-brake", "Brake");
  const trickBtns = TRICKS.map((t) => button("wk-round", t.label));
  const tricksBox = h("div", "wk-tricks");
  tricksBox.append(...trickBtns);
  const pauseBtn = button("wk-round wk-pause", "");
  pauseBtn.setAttribute("aria-label", "Pause");
  pauseBtn.appendChild(h("i"));
  ctl.append(brakeBtn, tricksBox, gasBtn, pauseBtn);

  const sync = () => {
    const live = screen === "run";
    const trick = trickHeld[trickHeld.length - 1] ?? -1;
    game.input.gas = live && held.gas.size > 0;
    game.input.brake = live && held.brake.size > 0;
    game.input.trick = live ? trick : -1;
    gasBtn.classList.toggle("on", game.input.gas);
    brakeBtn.classList.toggle("on", game.input.brake);
    trickBtns.forEach((b, i) => b.classList.toggle("on", live && trick === i));
  };
  const setTrick = (i: number, on: boolean) => {
    const at = trickHeld.indexOf(i);
    if (at >= 0) trickHeld.splice(at, 1);
    if (on) trickHeld.push(i);
    sync();
  };
  const setHeld = (which: "gas" | "brake", source: string, on: boolean) => {
    if (on) held[which].add(source);
    else held[which].delete(source);
    sync();
  };
  const clearHeld = () => {
    held.gas.clear();
    held.brake.clear();
    trickHeld.length = 0;
    sync();
  };

  /** Press-and-hold behaviour for a touch/mouse button; several can be held at once. */
  const holdable = (el: HTMLElement, set: (on: boolean) => void) => {
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // capture is optional: release still arrives through pointerup on the button
      }
      set(true);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
      el.addEventListener(type, () => set(false));
    }
  };
  holdable(gasBtn, (on) => setHeld("gas", "btn", on));
  holdable(brakeBtn, (on) => setHeld("brake", "btn", on));
  trickBtns.forEach((b, i) => holdable(b, (on) => setTrick(i, on)));

  // touch-hold anywhere on the right half = gas, left half = rear brake
  const sideOf = new Map<number, "gas" | "brake">();
  canvas.addEventListener("pointerdown", (e) => {
    if (screen !== "run") return;
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const side = e.clientX - rect.left > rect.width / 2 ? "gas" : "brake";
    sideOf.set(e.pointerId, side);
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // see holdable()
    }
    setHeld(side, `p${e.pointerId}`, true);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
    canvas.addEventListener(type, (e) => {
      const side = sideOf.get(e.pointerId);
      if (!side) return;
      sideOf.delete(e.pointerId);
      setHeld(side, `p${e.pointerId}`, false);
    });
  }
  const noMenu = (e: Event) => e.preventDefault();
  root.addEventListener("contextmenu", noMenu);

  // ------------------------------------------------------------------ screens
  const startRun = () => {
    game.setLoadout(save.bike, save.paint);
    game.totalCash = save.cash;
    game.best = save.best;
    game.startRun();
    show("run");
  };
  const toMenu = () => {
    game.toMenu();
    show("menu");
  };

  const drawMenu = () => {
    const title = h("h1", "wk-title wk-d", "Wheelie");
    title.appendChild(h("span", "", "Kings"));
    const sub = h("p", "wk-sub");
    const bike = BIKES.find((b) => b.id === save.bike) ?? BIKES[0];
    sub.append("Riding the ", h("b", "", bike?.name ?? ""), " · ", h("em", "", money(save.cash)));
    if (save.best > 0) sub.append(` · Best ${save.best.toLocaleString("en-US")} ft`);
    const nav = h("div", "wk-nav");
    nav.append(
      button("wk-d", "Play", startRun),
      button("wk-d", "Garage", () => show("garage")),
      button("wk-d", "How to ride", () => show("howto")),
    );
    menu.replaceChildren(title, h("div", "wk-stripe"), sub, nav);
  };

  const drawGarage = () => {
    const head = h("div", "wk-head");
    head.append(h("h2", "", "Garage"), h("span", "wk-cash", money(save.cash)));
    const nodes: HTMLElement[] = [head, h("h3", "", "Bikes")];
    const stat = (label: string, value: number, max: number) => {
      const row = h("div", "wk-stat");
      const bar = h("div");
      const fill = h("i");
      fill.style.width = `${Math.min(100, Math.round((value / max) * 100))}%`;
      bar.appendChild(fill);
      row.append(h("span", "", label), bar);
      return row;
    };
    for (const b of BIKES) {
      const owned = save.bikes.includes(b.id);
      const selected = save.bike === b.id;
      const card = h("div", selected ? "wk-bike sel" : "wk-bike");
      const info = h("div");
      info.append(
        h("strong", "", b.name),
        h("p", "", b.tagline),
        stat("Torque", b.torque, 900),
        stat("Balance", b.balance, 1.3),
        stat("Top speed", b.topSpeed, 85),
      );
      const label = selected ? "Riding" : owned ? "Ride" : `Buy ${money(b.price)}`;
      const act = button(owned ? "wk-ghost" : "wk-cta", label, () => {
        save = chooseBike(save, b.id);
        afterGarageChange();
      });
      act.disabled = selected || (!owned && save.cash < b.price);
      card.append(info, act);
      nodes.push(card);
    }
    nodes.push(h("h3", "", "Paint"));
    const paints = h("div", "wk-paints");
    for (const p of PAINTS) {
      const owned = save.paints.includes(p.id);
      const selected = save.paint === p.id;
      const sw = button(selected ? "wk-paint sel" : "wk-paint", "", () => {
        save = choosePaint(save, p.id);
        afterGarageChange();
      });
      const dot = h("i");
      dot.style.background = p.color;
      sw.append(dot, p.name, h("span", "", selected ? "On bike" : owned ? "Owned" : money(p.price)));
      sw.disabled = !owned && save.cash < p.price;
      paints.appendChild(sw);
    }
    nodes.push(paints);
    const row = h("div", "wk-row");
    row.append(button("wk-cta", "Ride", startRun), button("wk-ghost", "Back", toMenu));
    nodes.push(row);
    panel.replaceChildren(...nodes);
  };
  const afterGarageChange = () => {
    storeSave(save);
    game.totalCash = save.cash;
    game.setLoadout(save.bike, save.paint);
    drawGarage();
  };

  const drawHowTo = () => {
    const list = h("ul", "wk-list");
    const items: [string, string][] = [
      ["Gas", "hold the Gas button, the right side of the screen, or Up / W to lift the front wheel."],
      ["Rear brake", "hold Brake, the left side of the screen, or Down / S to drop the front fast."],
      ["Sweet spot", "keep the needle in the green 60–75° zone to build your multiplier."],
      ["Tricks", "hold a trick button or keys 1–4 for a bigger multiplier. Balance gets twitchier."],
      ["Scrape", "past 85° the fender sparks. Brake right away, past 95° you loop out."],
      ["Cash", "land the front wheel to bank your combo as cash for the Garage."],
    ];
    for (const [name, text] of items) {
      const li = h("li");
      li.append(h("b", "", `${name}: `), text);
      list.appendChild(li);
    }
    const row = h("div", "wk-row");
    row.append(button("wk-cta", "Play", startRun), button("wk-ghost", "Back", toMenu));
    panel.replaceChildren(h("h2", "", "How to ride"), list, row);
  };

  const drawPaused = () => {
    const row = h("div", "wk-row");
    row.append(
      button("wk-cta", "Resume", () => show("run")),
      button("wk-ghost", "Restart", startRun),
      button("wk-ghost", "Quit to menu", toMenu),
    );
    panel.replaceChildren(h("h2", "", "Paused"), row);
  };

  const drawOver = () => {
    const big = h("div", "wk-big", lastRun.distance.toLocaleString("en-US"));
    big.appendChild(h("small", "", "ft"));
    const nodes: HTMLElement[] = [h("h2", "", "Looped out"), big];
    if (lastRun.newBest) nodes.push(h("span", "wk-badge", "New best"));
    nodes.push(
      h("p", "", `Banked ${money(lastRun.cash)} this run. Total cash ${money(save.cash)}.`),
    );
    const row = h("div", "wk-row");
    row.append(
      button("wk-cta", "Ride again", startRun),
      button("wk-ghost", "Garage", () => {
        game.toMenu();
        show("garage");
      }),
      button("wk-ghost", "Menu", toMenu),
    );
    nodes.push(row);
    panel.replaceChildren(...nodes);
  };

  function show(next: Screen) {
    screen = next;
    game.setPaused(next === "paused");
    menu.hidden = next !== "menu";
    ctl.hidden = next !== "run";
    veil.hidden = next === "menu" || next === "run";
    if (next !== "run") {
      sideOf.clear();
      clearHeld();
    }
    if (next === "menu") drawMenu();
    else if (next === "garage") drawGarage();
    else if (next === "howto") drawHowTo();
    else if (next === "paused") drawPaused();
    else if (next === "over") drawOver();
    if (next !== "menu" && next !== "run") panel.scrollTop = 0;
  }
  pauseBtn.addEventListener("click", () => show("paused"));

  // ----------------------------------------------------------------- keyboard
  const onKey = (e: KeyboardEvent) => {
    const down = e.type === "keydown";
    const k = e.key.toLowerCase();
    if (k === "arrowup" || k === "w") setHeld("gas", "key", down);
    else if (k === "arrowdown" || k === "s") setHeld("brake", "key", down);
    else if (k >= "1" && k <= "4" && k.length === 1) setTrick(Number(k) - 1, down);
    else if (down && !e.repeat && (k === "escape" || k === "p")) {
      if (screen === "run") show("paused");
      else if (screen === "paused") show("run");
      else if (screen === "garage" || screen === "howto") toMenu();
      return;
    } else if (down && !e.repeat && (k === "enter" || k === " ")) {
      if (screen === "menu" || screen === "over") startRun();
      else if (screen === "paused") show("run");
      else return;
    } else return;
    e.preventDefault();
  };
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);
  const onBlur = () => {
    if (screen === "run") show("paused");
  };
  const onVis = () => {
    if (document.hidden) onBlur();
  };
  window.addEventListener("blur", onBlur);
  document.addEventListener("visibilitychange", onVis);

  // --------------------------------------------------------------------- size
  const fit = () => {
    const r = root.getBoundingClientRect();
    const u = Math.max(0.85, Math.min(1.7, Math.min(r.width, r.height) / 420));
    root.style.setProperty("--u", u.toFixed(3));
  };
  const observer = new ResizeObserver(fit);
  observer.observe(root);
  fit();
  show("menu");

  return () => {
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("keyup", onKey);
    window.removeEventListener("blur", onBlur);
    document.removeEventListener("visibilitychange", onVis);
    root.removeEventListener("contextmenu", noMenu);
    observer.disconnect();
    game.destroy();
    root.classList.remove("wk");
    root.replaceChildren();
  };
}
