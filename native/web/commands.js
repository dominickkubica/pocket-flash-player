// Everything the player's screen asks of the rules, and everything it is told. No other file of the interface calls sim.wasm.
'use strict';
class Commands {
  constructor(sim) { this.sim = sim; }
  numbers(n) { return new Float64Array(this.sim.memory.buffer, this.sim.buffer(), n); }

  // ---- commands ----
  /** 0 stops, 0.5 slow, 1 normal, 4 fast. */
  speed(v) { this.sim.assign(11, v); }
  /** Takes a station in hand: 0 relay, 1 solar, 2 store, 3 repair, 4 laser, 5 launcher, 6 miner; 7 puts it back. */
  pick(kind) { this.sim.pick(kind); }
  /** Moves it, in map units; the game's grid is 5 wide. Returns whether it fits there. */
  movePick(x, y) { return !!this.sim.move_pick(Math.trunc(x / 5) * 5, Math.trunc(y / 5) * 5); }
  /** Builds it where it is. False: no room, or too few minerals. */
  putPick() { return !!this.sim.put_pick(); }
  /** `choice`: 0 next level, 1 pulse, 2 high energy laser. */
  upgrade(slot, choice) { return !!this.sim.upgrade(slot, choice); }
  /** Recycles it for part of its price. */
  sell(slot) { this.sim.sell(slot); }
  /** 0 all miners, 1 all launchers. Does nothing while the game stands still, as in the original. */
  toggle(what) { this.sim.toggle(what); }
  option(id, on) { this.sim.set_option(id, on ? 1 : 0); }

  /** So many minerals from now on: the training hands them out. */
  give(n) { this.sim.assign(1, n); }
  /** All stations: kind, level, sub (0 basic, 1 pulse, 2 high energy laser) and how far each is built. */
  stations() { const n = this.sim.stations(), v = this.numbers(n * 4); return Array.from({ length: n }, (_, i) => ({ kind: Commands.KINDS[v[i * 4]], level: v[i * 4 + 1], sub: v[i * 4 + 2], built: v[i * 4 + 3] })); }

  // ---- marks on the map ----
  /** Name of what is nearest to a place, at most `slack` from its edge; 0 for nothing. */
  at(x, y, slack) { return this.sim.pick_at(x, y, slack); }
  /** Marks something; 0 for nothing. `ring`: width of the mark in map units, 0 for the usual one. */
  select(name, ring = 0) { this.sim.select(name, ring); }
  hair(pixels) { this.sim.set_hair(pixels); }

  // ---- state ----
  hud() {
    const [minerals, income, energy, full, time, speed, mined, goal, kills, level, miners, launchers, wave, waves, over, fits, mining, progress, score] = this.numbers(this.sim.hud());
    return { minerals, income, energy, full, time, speed, mined, goal, kills, level, miners, launchers, wave, waves, over, fits, mining, progress, score };
  }
  minerals() { return this.sim.read(1); }
  /** Type and number of ships of wave `i`. */
  wave(i) { const v = this.sim.wave(i); return [v >>> 16, v & 65535]; }
  /** What is selected, or null. */
  selected() {
    const kind = this.sim.inspect(); if (!kind) return null;
    const [slot, level, sub, life, maxLife, built, target, lastTarget, energy, full, needed, range, damage, low, upgrades, price, value, links, mines, made, efficiency, drones, maxDrones, size, changing] = this.numbers(25);
    return { kind: Commands.KINDS[kind], slot, level, sub, life, maxLife, built, target, lastTarget, energy, full, needed, range, damage, low, upgrades, price, value, links, mines, made, efficiency, drones, maxDrones, size, changing };
  }
  /** x, y, size and colour of everything on the minimap. */
  dots() { return this.numbers(this.sim.minimap() * 4); }
}
Commands.KINDS = ['', 'relay', 'solar', 'store', 'repair', 'laser', 'launcher', 'miner', 'asteroid', 'ship', 'target'];
