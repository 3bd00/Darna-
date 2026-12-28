// مسرح المنيو: كل صنف يدخل على المسرح والصنف القديم يوكع، والمشروبات تنصب قدّام الزبون.
// Pour engine ported to plain JS from "Coffee Pour Menu", designed & built by Aakash Mehra
// (https://21st.dev/@aakashmehra/components/coffee-pour-menu · https://aakashmehra.com).
// Added here: istikan tea, cold drinks, soup, and plated dishes / photos.
(function () {
  'use strict';

  // ---------- geometry ----------
  const W = 360, H = 400, FLOOR = 330, CX = 180;
  const SRC = -FLOOR - 10;
  const P = 0.34;  // ellipse squash
  const N = 14;    // liquid column cells

  const CUP = {
    outer: { top: -114, r: 80, bot: -16, rb: 38, c: 95 },
    inner: { top: -114, r: 74.5, bot: -76, rb: 57, c: 74 },
    glaze: 'cream', saucer: { y: -6, r: 132 }, height: 120, shadowR: 132, streamX: 0.13, streamW: 4
  };
  const GEO = {
    demitasse: {
      outer: { top: -86, r: 46, bot: -14, rb: 27, c: 53 },
      inner: { top: -86, r: 41, bot: -60, rb: 33, c: 42 },
      glaze: 'terra', saucer: { y: -6, r: 90 },
      handle: 'M41 -74C66 -80 76 -56 60 -44C52 -38 42 -37 34 -39', handleW: 8,
      height: 92, shadowR: 90, streamX: 0.12, streamW: 3
    },
    'glass-mug': {
      outer: { top: -170, r: 58, bot: 0, rb: 52, c: 55 },
      inner: { top: -170, r: 53.5, bot: -16, rb: 46.5, c: 50 },
      glass: true,
      handle: 'M55 -148C94 -148 98 -130 98 -100C98 -64 92 -42 53 -40', handleW: 13,
      height: 172, shadowR: 62, streamX: 0.14, streamW: 4.2
    },
    cup: Object.assign({ handle: 'M75 -98C112 -106 126 -68 98 -52C88 -46 78 -45 66 -47', handleW: 11 }, CUP),
    bowl: CUP,
    'tall-glass': {
      outer: { top: -238, r: 48, bot: 0, rb: 39, c: 43.5 },
      inner: { top: -238, r: 44.5, bot: -24, rb: 35, c: 39.8 },
      glass: true, height: 240, shadowR: 48, streamX: 0.12, streamW: 4
    },
    istikan: {
      outer: { top: -164, r: 45, bot: -12, rb: 37, c: 19 },
      inner: { top: -164, r: 41, bot: -28, rb: 32, c: 16 },
      glass: true, gold: true, saucer: { y: -6, r: 88 },
      height: 168, shadowR: 88, streamX: 0.12, streamW: 3.4
    },
    dish: {
      outer: { top: -110, r: 110, bot: -10, rb: 90, c: 110 },
      inner: { top: -110, r: 90, bot: -58, rb: 70, c: 84 },
      dish: true, height: 200, shadowR: 112, streamX: 0, streamW: 0
    }
  };

  const f1 = (n) => Math.round(n * 10) / 10;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const mid = (p) => (p.top + p.bot) / 2;
  const wallR = (p, t) => (1 - t) * (1 - t) * p.r + 2 * t * (1 - t) * p.c + t * t * p.rb;

  function silhouette(p) {
    const m = mid(p);
    return `M${-p.r} ${p.top}A${p.r} ${f1(p.r * P)} 0 0 1 ${p.r} ${p.top}Q${p.c} ${m} ${p.rb} ${p.bot}A${p.rb} ${f1(p.rb * P)} 0 0 1 ${-p.rb} ${p.bot}Q${-p.c} ${m} ${-p.r} ${p.top}Z`;
  }
  function bodyPath(p) {
    const m = mid(p);
    return `M${-p.r} ${p.top}Q${-p.c} ${m} ${-p.rb} ${p.bot}A${p.rb} ${f1(p.rb * P)} 0 0 0 ${p.rb} ${p.bot}Q${p.c} ${m} ${p.r} ${p.top}A${p.r} ${f1(p.r * P)} 0 0 1 ${-p.r} ${p.top}Z`;
  }
  function frontBand(r1, y1, r2, y2) {
    return `M${-r1} ${y1}A${r1} ${f1(r1 * P)} 0 0 0 ${r1} ${y1}L${r2} ${y2}A${r2} ${f1(r2 * P)} 0 0 1 ${-r2} ${y2}Z`;
  }
  function wallLine(p, k, t0, t1) {
    const y0 = lerp(p.top, p.bot, t0), y1 = lerp(p.top, p.bot, t1);
    return `M${f1(k * wallR(p, t0))} ${f1(y0)}Q${f1(k * wallR(p, (t0 + t1) / 2) * 1.02)} ${f1((y0 + y1) / 2)} ${f1(k * wallR(p, t1))} ${f1(y1)}`;
  }
  const arc = (r, y, front) => `M${-r} ${y}A${r} ${f1(r * P)} 0 0 ${front ? 0 : 1} ${r} ${y}`;

  // ---------- colour ----------
  const mixRGB = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  function ramp(stops, t) {
    if (t <= stops[0][0]) return stops[0][1];
    for (let i = 1; i < stops.length; i++) {
      if (t <= stops[i][0]) {
        const a = stops[i - 1], b = stops[i];
        return mixRGB(a[1], b[1], (t - a[0]) / (b[0] - a[0] || 1));
      }
    }
    return stops[stops.length - 1][1];
  }
  const MILK = [248, 242, 232];
  const COFFEE_RAMP = [[0, [236, 230, 218]], [0.3, [172, 104, 50]], [0.7, [100, 54, 25]], [1, [40, 21, 11]]];
  const TEA_RAMP = [[0, [240, 226, 206]], [0.3, [190, 74, 26]], [0.55, [138, 36, 16]], [1, [84, 22, 10]]];
  const MILK_RAMP = [[0.3, [108, 62, 32]], [0.55, [168, 112, 66]], [0.75, [208, 165, 118]], [0.9, [236, 217, 190]], [1, MILK]];

  /** Colour and opacity of a mix of base (espresso/tea), water and milk. */
  function shade(it, e, w, m) {
    if (it.solid) return [it.solid, it.alpha || 1];
    const s = e + w + m || 1;
    e /= s; w /= s; m /= s;
    const c = e + w > 1e-4 ? 1 - Math.pow(1 - e / (e + w), 2) : 1;
    let rgb = ramp(it.ramp || COFFEE_RAMP, c);
    const aC = c < 0.35 ? lerp(0.18, 0.88, c / 0.35) : lerp(0.88, 1, Math.min(1, (c - 0.35) / 0.35));
    if (m > 0.001) rgb = ramp([[0, rgb]].concat(MILK_RAMP.map((x) => [x[0], mixRGB(MILK, x[1], c)])), m);
    return [rgb, 1 - (1 - aC) * (1 - Math.min(1, m * 3))];
  }
  const css = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
  const cellShade = (c, i) => shade(c.item, c.cells[i * 3], c.cells[i * 3 + 1], c.cells[i * 3 + 2]);
  const STREAM = {
    espresso: { fill: 'rgb(58,30,14)', a: 1, hi: 0.35 },
    water: { fill: 'rgb(188,204,208)', a: 0.7, hi: 1 },
    milk: { fill: 'rgb(250,245,236)', a: 1, hi: 0.9 }
  };
  const SWIRL = { espresso: 'rgb(60,30,14)', water: 'rgb(230,225,215)', milk: 'rgb(252,247,238)' };
  function streamOf(it, type) {
    if (it.solid) return { fill: css(it.solid), a: it.alpha ? 0.75 : 1, hi: 0.6 };
    if (it.ramp && type === 'espresso') return { fill: css(it.ramp[it.ramp.length - 1][1]), a: 1, hi: 0.45 };
    return STREAM[type];
  }
  const TYPE_INDEX = { espresso: 0, water: 1, milk: 2 };
  const PEN = { espresso: 0.3, water: 0.1, milk: 0.18 };
  const JET = { espresso: 0.9, water: 0.5, milk: 0.8 };

  // ---------- physics ----------
  const G_STREAM = 3000, G_FALL = 2600, V0 = 220, PARTS = 26, RIPPLES = 6, TENDRILS = 3, SPILLS = 32;

  function makeCup(key, item) {
    return {
      key, item, geo: GEO[item.vessel] || GEO.cup, mode: 'wait', wait: 0,
      x: W + 160, y: FLOOR, vx: 0, vy: 0, a: 0, va: 0, pivot: 0, opacity: 1, fallT: 0,
      level: 0, cells: new Float32Array(N * 3), pours: [], next: 0, pourT: 0,
      parts: [], ripples: [], tendrils: [],
      w1: 0, v1: 0, w2: 0, v2: 0, w3: 0, mix: 0, swirlCol: SWIRL.milk,
      crema: 0, foam: 0, art: 0, artV: 0, spill: 0, dirty: true,
      sprinkle: item.garnish ? 22 : 0, sprinkleT: 0
    };
  }
  const foamOf = (it) => (it.foam != null ? it.foam : it.crema ? 0.035 : 0);
  const blendOf = (it) => (it.blend != null ? it.blend : 1);
  const levelY = (g, f) => lerp(g.inner.bot, g.inner.top, f);
  const levelR = (g, f) => wallR(g.inner, 1 - f);
  const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const topCell = (c) => Math.max(0, Math.min(N - 1, Math.ceil(c.level * N) - 1));
  const wave = (c, u, t) => c.w1 * u + c.w2 * Math.cos(Math.PI * u) + c.w3 * Math.sin(3 * Math.PI * u - t * 9);

  function deposit(c, type, dv) {
    const T = TYPE_INDEX[type], L0 = c.level, L1 = Math.min(0.96, L0 + dv), cells = c.cells;
    for (let i = 0; i < N; i++) {
      if (i / N >= L1) break;
      const o = i * 3, a0 = clamp(L0 * N - i, 0, 1), a1 = clamp(L1 * N - i, 0, 1);
      if (a1 > a0) {
        const k = (a1 - a0) / a1;
        for (let j = 0; j < 3; j++) cells[o + j] *= 1 - k;
        cells[o + T] += k;
      }
      if (a0 > 0) {
        const d = Math.max(0, L1 - (i + 0.5) / N);
        const k = Math.min(0.4, JET[type] * dv * N * 0.5 * Math.exp(-d / PEN[type]));
        for (let j = 0; j < 3; j++) cells[o + j] *= 1 - k;
        cells[o + T] += k;
      }
    }
    c.level = L1;
    c.dirty = true;
  }

  function stir(c, k) {
    const cells = c.cells, m = [0, 0, 0];
    let tot = 0;
    for (let i = 0; i < N; i++) {
      const f = clamp(c.level * N - i, 0, 1);
      if (f <= 0) break;
      tot += f;
      for (let j = 0; j < 3; j++) m[j] += cells[i * 3 + j] * f;
    }
    if (tot <= 0) return;
    for (let i = 0; i < N; i++) {
      if (i / N >= c.level) break;
      for (let j = 0; j < 3; j++) cells[i * 3 + j] += (m[j] / tot - cells[i * 3 + j]) * k;
    }
    c.dirty = true;
  }

  function diffuse(c, k) {
    const cells = c.cells, top = Math.min(N - 1, Math.ceil(c.level * N) - 1);
    for (let i = 0; i < top; i++) {
      for (let j = 0; j < 3; j++) {
        const f = (cells[(i + 1) * 3 + j] - cells[i * 3 + j]) * k;
        cells[i * 3 + j] += f;
        cells[(i + 1) * 3 + j] -= f;
      }
    }
  }

  function share(c, T) {
    let tot = 0, x = 0;
    for (let i = 0; i < N; i++) {
      const f = clamp(c.level * N - i, 0, 1);
      if (f <= 0) break;
      tot += f;
      x += c.cells[i * 3 + T] * f;
    }
    return tot ? x / tot : 1;
  }

  function kick(c, u, s) {
    c.v1 += s * u * 40;
    c.v2 -= s * 50;
    c.w3 = Math.min(2.2, c.w3 + s * 0.9);
  }

  /** Whole recipe at once (reduced motion). */
  function fillInstantly(c) {
    for (const l of c.item.layers) {
      for (let v = 0; v < l.amount; v += 0.01) deposit(c, l.type, Math.min(0.01, l.amount - v));
    }
    stir(c, 1 - Math.exp(-blendOf(c.item) * 5.4));
    for (let i = 0; i < 40; i++) diffuse(c, 0.1);
    c.crema = c.foam = c.art = 1;
    c.sprinkle = 0;
    c.next = c.item.layers.length;
  }

  function startPour(c, i) {
    const l = c.item.layers[i], esp = l.type === 'espresso' && !c.item.solid;
    const last = c.pours[c.pours.length - 1];
    c.pours.push({
      type: l.type, amount: l.amount, rate: l.amount / clamp(l.amount * 2.6, 0.7, 1.6), poured: 0,
      x: (i % 2 === 0 ? -1 : 1) * c.geo.streamX * c.geo.inner.r,
      w: c.geo.streamW * (l.type === 'milk' || c.item.solid ? 1.9 : l.type === 'water' ? 1.5 : 1.3),
      phase: esp ? 'lead' : 'fall', timer: 0, head: SRC, headV: V0, tail: SRC, tailV: V0,
      drips: esp ? 2 : 1, lead: esp ? 2 : 0, rippleT: 0,
      slot: last && c.pours.some((p) => p.phase !== 'done') ? (last.slot + 1) % 2 : 0
    });
  }

  function spawnDrop(c, p) {
    c.parts.push({ x: p.x + (Math.random() - 0.5), y: SRC + 10, vx: 0, vy: V0 * 0.6, r: p.w * 0.5 + 0.6, col: streamOf(c.item, p.type).fill, drop: true });
  }

  function splash(c, x, y, col, n, s) {
    for (let k = 0; k < n && c.parts.length < PARTS; k++) {
      c.parts.push({
        x: x + (Math.random() - 0.5) * 4, y: y - 1,
        vx: (Math.random() - 0.5) * 150 * s, vy: -(80 + Math.random() * 180) * s,
        r: 0.8 + Math.random() * 1.5, col, drop: false
      });
    }
    if (c.ripples.length >= RIPPLES) c.ripples.shift();
    c.ripples.push({ x, age: 0 });
  }

  /** One drop leaving the low side of a tipped vessel (or a crumb leaving a plate). */
  function spillOver(c, spills, col, r) {
    const side = Math.sign(c.a) || -1;
    const qx = side * c.geo.inner.r * (c.geo.dish ? Math.random() : 1), qy = c.geo.inner.top + c.pivot;
    const cs = Math.cos(c.a), sn = Math.sin(c.a), rx = cs * qx - sn * qy, ry = sn * qx + cs * qy;
    spills.push({
      x: c.x + rx, y: c.y - c.pivot + ry,
      vx: c.vx - c.va * ry + side * (30 + Math.random() * 60),
      vy: c.vy + c.va * rx - 60 - Math.random() * 80, r, col
    });
  }

  /** Advance one vessel. Returns true while anything is still moving. */
  function stepCup(c, dt, t, spills) {
    const g = c.geo, it = c.item;
    let busy = false;

    if (c.mode === 'wait') {
      c.wait -= dt;
      if (c.wait <= 0) c.mode = 'enter';
      return true;
    }
    if (c.mode === 'enter' || c.mode === 'rest') {
      const ax = -130 * (c.x - CX) - 15.5 * c.vx;
      c.vx += ax * dt;
      c.x += c.vx * dt;
      const target = clamp(-ax * 0.00011, -0.14, 0.14);
      c.va += (-240 * (c.a - target) - 15 * c.va) * dt;
      c.a += c.va * dt;
      if (c.mode === 'enter') {
        busy = true;
        if (Math.abs(c.x - CX) < 0.4 && Math.abs(c.vx) < 8 && Math.abs(c.a) < 0.003 && Math.abs(c.va) < 0.04) {
          c.x = CX; c.vx = c.a = c.va = 0;
          c.mode = 'rest';
        }
      }
    } else if (c.mode === 'fall') {
      c.fallT += dt;
      c.vy += G_FALL * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.a += c.va * dt;
      busy = true;
      if (g.dish || (c.level > 0.2 && Math.abs(c.a) > 0.3)) {
        c.spill += dt * 60 * (g.dish ? 0.8 : c.level);
        while (c.spill > 1 && spills.length < SPILLS) {
          c.spill -= 1;
          if (g.dish) {
            spillOver(c, spills, it.crumbs[Math.floor(Math.random() * it.crumbs.length)], 1.5 + Math.random() * 2.5);
          } else {
            spillOver(c, spills, css(cellShade(c, topCell(c))[0]), 1.2 + Math.random() * 2.2);
            c.level = Math.max(0.05, c.level - 0.004);
          }
        }
      }
    } else if (c.mode === 'fadeIn') {
      c.opacity = Math.min(1, c.opacity + dt / 0.3);
      if (c.opacity >= 1) c.mode = 'rest';
      busy = true;
    } else if (c.mode === 'fadeOut') {
      c.opacity = Math.max(0, c.opacity - dt / 0.25);
      busy = true;
    }

    const arrived = c.mode === 'rest' || (c.mode === 'enter' && Math.abs(c.x - CX) < 16);

    // plated dishes get a pinch of garnish instead of a pour
    if (arrived && c.sprinkle > 0) {
      busy = true;
      c.sprinkleT += dt;
      if (c.sprinkleT > 0.035) {
        c.sprinkleT = 0;
        c.sprinkle--;
        c.parts.push({
          x: (Math.random() - 0.5) * 110, y: SRC + 60, vx: 0, vy: 60 + Math.random() * 120,
          r: 1.3 + Math.random() * 1.4, col: it.garnish[c.sprinkle % it.garnish.length], drop: false
        });
      }
    }

    if (arrived && c.next < it.layers.length) {
      c.pourT += dt;
      const prev = c.pours[c.pours.length - 1];
      const overlap = prev && prev.type === 'espresso' && it.layers[c.next].type === 'milk';
      const ready = !prev ? c.pourT > 0.02 : overlap ? prev.poured >= prev.amount * 0.6 : prev.phase === 'drips' || prev.phase === 'done';
      if (ready) startPour(c, c.next++);
      busy = true;
    }

    const fTop = c.level + foamOf(it) * easeOut(c.foam), yS = levelY(g, fTop), rS = levelR(g, fTop);

    let flowing = false;
    for (const p of c.pours) {
      if (p.phase === 'done') continue;
      busy = true;
      p.timer += dt;
      const surfY = yS + wave(c, p.x / rS, t), fill = streamOf(it, p.type).fill;
      if (p.phase === 'lead') {
        if (p.lead > 0 && p.timer > 0.08) {
          spawnDrop(c, p);
          p.lead--;
          p.timer = 0;
        } else if (p.lead === 0 && p.timer > 0.1) p.phase = 'fall';
      }
      if (p.phase === 'fall') {
        p.headV += G_STREAM * dt;
        p.head += p.headV * dt;
        if (p.head >= surfY) {
          p.phase = 'flow';
          const top = c.cells[topCell(c) * 3 + TYPE_INDEX[p.type]];
          splash(c, p.x, surfY, fill, c.level > 0.02 ? 6 : 3, 1);
          kick(c, p.x / rS, c.level > 0.02 ? 1 : 0.3);
          if (c.level > 0.02 && top < 0.85) c.swirlCol = SWIRL[p.type];
        }
      }
      if (p.phase === 'flow' || p.phase === 'tail') {
        if (p.poured < p.amount) {
          const dv = Math.min(p.rate * dt, p.amount - p.poured);
          const differs = c.level > 0.03 && share(c, TYPE_INDEX[p.type]) < 0.8;
          deposit(c, p.type, dv);
          p.poured += dv;
          if (differs) {
            c.mix = Math.min(1, c.mix + dt * 3);
            c.swirlCol = SWIRL[p.type];
            if (g.glass && c.tendrils.length < TENDRILS && Math.random() < dt * 3.2) {
              c.tendrils.push({ x: p.x, age: 0, dir: Math.random() < 0.5 ? -1 : 1, ph: Math.random() * 6, col: fill });
            }
          }
          flowing = true;
        }
        p.rippleT += dt;
        if (p.rippleT > 0.085) {
          p.rippleT = 0;
          splash(c, p.x, surfY, fill, 1, 0.7);
          kick(c, p.x / rS, 0.12);
        }
        if (p.phase === 'flow' && p.poured >= p.amount - 1e-6) p.phase = 'tail';
      }
      if (p.phase === 'tail') {
        p.tailV += G_STREAM * dt;
        p.tail += p.tailV * dt;
        if (p.tail >= surfY) {
          p.phase = 'drips';
          p.timer = 0;
        }
      }
      if (p.phase === 'drips') {
        if (p.drips > 0 && p.timer > 0.12 + Math.random() * 0.1) {
          spawnDrop(c, p);
          p.drips--;
          p.timer = 0;
        } else if (p.drips === 0 && p.timer > 0.1) p.phase = 'done';
      }
    }

    for (let i = c.parts.length - 1; i >= 0; i--) {
      const q = c.parts[i];
      q.vy += (g.dish ? 1100 : G_STREAM) * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      const sy = yS + wave(c, clamp(q.x / rS, -1, 1), t);
      if (q.vy > 0 && q.y >= sy) {
        if (q.drop) {
          splash(c, q.x, sy, q.col, 3, 0.6);
          kick(c, q.x / rS, 0.35);
        } else if (!g.dish && c.ripples.length < RIPPLES && Math.random() < 0.3) c.ripples.push({ x: q.x, age: 0 });
        c.parts.splice(i, 1);
      }
    }
    if (c.parts.length) busy = true;
    for (let i = c.ripples.length - 1; i >= 0; i--) {
      c.ripples[i].age += dt;
      if (c.ripples[i].age > 0.7) c.ripples.splice(i, 1);
    }
    for (let i = c.tendrils.length - 1; i >= 0; i--) {
      c.tendrils[i].age += dt;
      if (c.tendrils[i].age > 1.8) c.tendrils.splice(i, 1);
    }
    if (c.ripples.length || c.tendrils.length) busy = true;
    if (g.dish) return busy;

    // surface waves: damped springs; tilt follows the vessel so liquid stays level
    const tilt = clamp(-Math.tan(c.a), -0.9, 0.9) * rS * (c.mode === 'fall' ? 0.8 : 1);
    c.v1 += (-70 * (c.w1 - tilt) - 3.2 * c.v1) * dt;
    c.w1 += c.v1 * dt;
    c.v2 += (-190 * c.w2 - 5 * c.v2) * dt;
    c.w2 += c.v2 * dt;
    c.w3 *= Math.exp(-2.6 * dt);
    if (c.mode !== 'fall') {
      const m = rS * P * 0.8;
      c.w2 = clamp(c.w2, -m, m);
    }
    if (Math.abs(c.w1 - tilt) + Math.abs(c.v1) * 0.1 + Math.abs(c.w2) + Math.abs(c.v2) * 0.1 + c.w3 > 0.02) busy = true;

    const pouring = c.next < it.layers.length || c.pours.some((p) => p.phase !== 'done');
    if (!flowing) c.mix = Math.max(0, c.mix - dt * 0.85);
    if (c.mix > 0) {
      stir(c, 1 - Math.exp(-blendOf(it) * c.mix * 3.2 * dt));
      diffuse(c, Math.min(0.25, c.mix * dt * 6 * Math.sqrt(blendOf(it))));
      busy = true;
    }
    if (it.crema && c.level > 0.05 && c.crema < 1) {
      c.crema = Math.min(1, c.crema + dt / (pouring ? 2.4 : 0.9));
      busy = true;
    }
    if (!pouring && c.level > 0 && c.foam < 1 && c.mode !== 'fall') {
      c.foam = Math.min(1, c.foam + dt / 0.75);
      busy = true;
    }
    if (it.art === 'heart' && c.foam > 0.35 && c.mix < 0.5 && c.mode !== 'fall') {
      c.artV += (-120 * (c.art - 1) - 13 * c.artV) * dt;
      c.art += c.artV * dt;
      if (Math.abs(c.art - 1) + Math.abs(c.artV) * 0.05 > 0.002) busy = true;
      else c.art = 1;
    }
    return busy;
  }

  // ---------- rendering ----------
  const K = 36;
  const COS = Array.from({ length: K + 1 }, (_, i) => Math.cos((i / K) * Math.PI * 2 + Math.PI));
  const SIN = Array.from({ length: K + 1 }, (_, i) => Math.sin((i / K) * Math.PI * 2 + Math.PI));
  const set = (el, attrs) => { for (const k in attrs) el.setAttribute(k, attrs[k]); };

  function streamPath(p, yBot, t) {
    const yTop = p.phase === 'tail' ? p.tail : SRC;
    if (p.phase === 'lead' || yBot - yTop < 1) return ['', ''];
    const L = [], R = [], n = 12;
    let hiTop = '';
    for (let i = 0; i <= n; i++) {
      const y = lerp(yTop, yBot, i / n);
      const v = Math.sqrt(V0 * V0 + 2 * G_STREAM * Math.max(0, y - SRC));
      const hw = (p.w / 2) * Math.max(0.62, Math.pow(V0 / v, 0.3));
      const wob = Math.sin(y * 0.045 + t * 14) * 0.5 * (i / n);
      L.push(`${f1(p.x - hw + wob)} ${f1(y)}`);
      R.unshift(`${f1(p.x + hw + wob)} ${f1(y)}`);
      if (i === 1) hiTop = `M${f1(p.x - hw * 0.35 + wob)} ${f1(y)}`;
    }
    const cap = p.phase === 'fall' ? `A1 1 0 0 0 ${R[0]}` : `L${R[0]}`;
    return [`M${L.join('L')}${cap}L${R.slice(1).join('L')}Z`, `${hiTop}L${f1(p.x - p.w * 0.1)} ${f1(yBot - 2)}`];
  }

  function renderCircles(nodes, list) {
    for (let k = 0; k < nodes.length; k++) {
      const q = list[k];
      if (!q) nodes[k].setAttribute('r', '0');
      else set(nodes[k], { cx: f1(q.x), cy: f1(q.y), r: q.r.toFixed(2), fill: q.col });
    }
  }

  function renderCup(c, t) {
    const e = c.el, g = c.geo, it = c.item;
    if (!e) return;
    e.root.setAttribute('opacity', c.opacity.toFixed(3));
    e.body.setAttribute('transform', `translate(${f1(c.x)} ${f1(c.y)}) rotate(${((c.a * 180) / Math.PI).toFixed(2)} 0 ${-c.pivot})`);
    set(e.shadow, {
      transform: `translate(${f1(c.x)} ${FLOOR})`,
      opacity: (c.mode === 'fall' ? Math.max(0, 1 - c.fallT * 6) : 1).toFixed(3)
    });
    renderCircles(e.parts, c.parts);
    if (g.dish) return;

    const foamH = foamOf(it) * easeOut(c.foam), fTop = c.level + foamH;
    const yS = levelY(g, fTop), rS = levelR(g, fTop) * 1.02, ry = rS * P;

    for (let k = 0; k < 2; k++) {
      const p = c.pours.find((q) => q.slot === k && q.phase !== 'done' && q.phase !== 'drips'), s = e.streams[k];
      if (!p || c.mode === 'fall') {
        s.path.setAttribute('d', '');
        s.hi.setAttribute('d', '');
        continue;
      }
      const d = streamPath(p, p.phase === 'fall' ? p.head : yS + wave(c, p.x / rS, t) + 1, t), st = streamOf(it, p.type);
      s.path.setAttribute('d', d[0]);
      set(s.hi, { d: d[1], 'stroke-opacity': st.hi });
      s.stops[0].setAttribute('stop-color', st.fill);
      set(s.stops[1], { 'stop-color': st.fill, 'stop-opacity': st.a });
    }

    e.liquid.setAttribute('opacity', clamp(c.level * 50, 0, 1).toFixed(3));
    if (c.level <= 0) return;

    const pts = [];
    let back = '';
    for (let i = 0; i <= K; i++) {
      const pt = `${f1(rS * COS[i])} ${f1(yS + ry * SIN[i] + wave(c, COS[i], t))}`;
      pts.push(pt);
      if (i <= K / 2) back += (i ? 'L' : 'M') + pt;
    }
    const surf = `M${pts.join('L')}Z`;
    e.surf.setAttribute('d', surf);
    e.sclip.setAttribute('d', surf);
    const body = `${back}L${f1(rS + 40)} ${g.inner.bot + 40}L${f1(-rS - 40)} ${g.inner.bot + 40}Z`;
    e.liq.setAttribute('d', body);
    if (e.depth) e.depth.setAttribute('d', body);

    if (g.glass && foamH > 0.002) {
      const yL = levelY(g, c.level), rL = levelR(g, c.level) * 1.02;
      let front = '';
      for (let i = K / 2; i <= K; i++) front += `L${f1(rL * COS[i])} ${f1(yL + rL * P * SIN[i] + wave(c, COS[i], t))}`;
      e.foam.setAttribute('d', `${back}${front}Z`);
    } else e.foam.setAttribute('d', '');

    if (c.dirty) {
      c.dirty = false;
      for (let i = 0; i < N; i++) {
        const s = cellShade(c, i);
        set(e.stops[i], { 'stop-color': css(s[0]), 'stop-opacity': s[1].toFixed(3) });
      }
      const top = cellShade(c, topCell(c));
      set(e.surf, { fill: css(top[0]), 'fill-opacity': Math.min(1, top[1] + 0.08).toFixed(3) });
      if (e.depth) e.depth.setAttribute('opacity', (top[1] * 0.9 * (it.depth || 1)).toFixed(3));
      if (e.base) {
        const b = cellShade(c, 0);
        set(e.base, { fill: css(b[0]), 'fill-opacity': (b[1] * 0.45).toFixed(3) });
      }
    }

    e.decor.setAttribute('transform', `matrix(${f1(rS)} ${c.w1.toFixed(2)} 0 ${f1(ry)} 0 ${f1(yS + c.w2)})`);
    if (e.crema) e.crema.setAttribute('opacity', easeOut(c.crema).toFixed(3));
    if (e.foamTop) e.foamTop.setAttribute('opacity', easeOut(c.foam).toFixed(3));
    if (e.ice) e.ice.setAttribute('transform', `translate(0 ${f1(yS + c.w2)}) rotate(${clamp(c.w1 / 3, -14, 14).toFixed(1)})`);
    if (e.art) set(e.art, { opacity: clamp(c.art * 1.6, 0, 1).toFixed(3), transform: `translate(0 0.08) scale(${Math.max(0, c.art).toFixed(3)})` });

    const sa = clamp(c.mix * 1.2, 0, 1) * 0.8;
    for (let k = 0; k < e.swirl.length; k++) {
      let d = '';
      if (sa >= 0.01) {
        for (let i = 0; i <= 22; i++) {
          const s = i / 22, th = t * 2.6 + k * Math.PI + s * Math.PI * 2.4, rad = (0.12 + 0.72 * s) * 0.9, u = Math.cos(th) * rad;
          d += `${i ? 'L' : 'M'}${f1(rS * u)} ${f1(yS + ry * Math.sin(th) * rad + wave(c, u, t))}`;
        }
      }
      set(e.swirl[k], { d, stroke: c.swirlCol, opacity: sa.toFixed(3) });
    }

    for (let k = 0; k < e.tendrils.length; k++) {
      const td = c.tendrils[k];
      if (!td) { e.tendrils[k].setAttribute('d', ''); continue; }
      const grow = easeOut(td.age / 0.7), depth = (yS - g.inner.bot) * -0.85 * grow;
      let d = '';
      for (let i = 0; i <= 10; i++) {
        const s = i / 10;
        const x = td.x + td.dir * s * s * rS * 0.6 * grow + Math.sin(s * 5 + td.age * 3.5 + td.ph) * s * 8;
        d += `${i ? 'L' : 'M'}${f1(x)} ${f1(yS + 2 + s * depth)}`;
      }
      set(e.tendrils[k], { d, stroke: td.col, opacity: (0.6 * (1 - td.age / 1.8)).toFixed(3) });
    }

    for (let k = 0; k < RIPPLES; k++) {
      const rp = c.ripples[k];
      if (!rp) { e.ripples[k].setAttribute('opacity', '0'); continue; }
      const rx = 2 + rp.age * rS * 1.3;
      set(e.ripples[k], {
        cx: f1(rp.x), cy: f1(yS + wave(c, clamp(rp.x / rS, -1, 1), t)), rx: f1(rx), ry: f1(rx * P),
        opacity: (0.55 * (1 - rp.age / 0.7)).toFixed(3)
      });
    }
  }

  function cacheEls(root) {
    const q = (k) => root.querySelector(`[data-k="${k}"]`);
    const all = (k) => Array.from(root.querySelectorAll(`[data-k="${k}"]`));
    return {
      root, shadow: q('shadow'), body: q('body'), liquid: q('liquid'), liq: q('liq'), depth: q('depth'),
      foam: q('foam'), surf: q('surf'), sclip: q('sclip'), decor: q('decor'), crema: q('crema'),
      foamTop: q('foamtop'), art: q('art'), base: q('base'), ice: q('ice'),
      stops: all('stop'), swirl: all('swirl'), tendrils: all('tendril'), ripples: all('ripple'),
      streams: [0, 1].map((i) => ({ path: q(`stream${i}`), hi: q(`streamhi${i}`), stops: all(`sstop${i}`) })),
      parts: all('part')
    };
  }

  // ---------- vessel art (SVG strings) ----------
  const id = (s) => `stg-${s}`;
  const url = (s) => `url(#${id(s)})`;
  const GLAZE = {
    cream: { body: 'cerCream', rim: '#fbf7f0', line: '#5b331b', edge: 'edgeCream', handle: 'handleCream', ao: 'aoCream' },
    terra: { body: 'cerTerra', rim: '#f7efe3', line: '', edge: 'edgeTerra', handle: 'handleTerra', ao: 'aoTerra' }
  };
  const path = (d, a) => `<path d="${d}" ${a}/>`;
  const line = (d, stroke, w, a) => path(d, `fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" ${a || ''}`);
  const ell = (cx, cy, rx, ry, a) => `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(rx)}" ry="${f1(ry)}" ${a}/>`;
  const ring = (y, r, stroke, w, a) => ell(0, y, r, r * P, `fill="none" stroke="${stroke}" stroke-width="${w}" ${a || ''}`);

  function saucer(g) {
    if (!g.saucer) return '';
    const y = g.saucer.y, r = g.saucer.r, gl = GLAZE[g.glaze || 'cream'], o = g.outer;
    return path(frontBand(r, y, r * 0.985, y + 7), `fill="${url(gl.edge)}"`) +
      path(frontBand(r * 0.985, y + 7, r * 0.6, y + 11), 'fill="rgba(70,45,25,0.18)"') +
      ell(0, y, r, r * P, `fill="${url('saucerCream')}"`) +
      ring(y - 0.6, r * 0.985, 'rgba(255,255,255,0.9)', 1) +
      (g.glaze !== 'terra' ? ring(y, r * 0.93, g.gold ? '#c9973a' : gl.line, 1.4, 'stroke-opacity=".6"') : '') +
      ring(y + 1.6, r * 0.76, 'rgba(110,80,55,0.16)', 1.4) + ring(y + 0.6, r * 0.76, 'rgba(255,255,255,0.75)', 1) +
      ell(0, y + 2, r * 0.44, r * P * 0.44, 'fill="rgba(120,90,60,0.08)"') +
      ell(7, o.bot + 4, o.rb * 1.75, o.rb * P * 1.9, `fill="${url('shadow')}"`) +
      ell(1, o.bot + 2.5, o.rb * 1.05, o.rb * P * 1.1, `fill="rgba(60,35,18,0.32)" filter="${url('blur2')}"`);
  }

  function vesselBack(g) {
    const o = g.outer, i = g.inner;
    if (g.glass) {
      let h = saucer(g);
      if (g.handle) {
        const d = g.handle, w = g.handleW;
        h += `<mask id="${id('hmask')}" maskUnits="userSpaceOnUse" x="-200" y="-300" width="400" height="400">${line(d, 'white', w)}${line(d, 'black', w - 2.8)}</mask>` +
          line(d, 'rgba(255,250,240,0.35)', w) + line(d, 'rgba(80,52,30,0.5)', w, `mask="${url('hmask')}"`) +
          line(d, 'white', 1.1, 'stroke-opacity=".95" transform="translate(-1.6 -1.2)"');
      }
      return h + path(silhouette(i), 'fill="rgba(255,250,240,0.2)"') + line(arc(i.r, i.top), 'rgba(90,58,32,0.3)', 1) +
        line(wallLine(i, -0.97, 0.04, 0.95), 'rgba(90,58,32,0.12)', 1.4) + line(wallLine(i, 0.97, 0.04, 0.95), 'rgba(90,58,32,0.12)', 1.4);
    }
    const gl = GLAZE[g.glaze], fr = o.rb * 0.86;
    let h = saucer(g) + path(frontBand(fr, o.bot - 2, fr * 0.97, o.bot + 4), `fill="${url(gl.body)}"`) +
      path(frontBand(fr * 0.97, o.bot + 3, fr * 0.97, o.bot + 4), 'fill="rgba(60,35,18,0.35)"');
    if (g.handle) {
      h += line(g.handle, url(gl.handle), g.handleW) +
        line(g.handle, 'rgba(255,255,255,0.55)', g.handleW * 0.22, `transform="translate(-0.6 -1.6)" filter="${url('blur1')}"`) +
        line(g.handle, 'rgba(60,30,15,0.18)', g.handleW * 0.25, `transform="translate(0.8 2)" filter="${url('blur1')}"`);
    }
    return h + ell(0, o.top, o.r, o.r * P, `fill="${gl.rim}"`) + ell(0, i.top + 0.8, i.r, i.r * P, `fill="${url('innerCream')}"`) +
      ring(i.top + 0.8, i.r, 'rgba(90,60,35,0.18)', 1);
  }

  function vesselFront(g) {
    const o = g.outer, i = g.inner;
    if (g.glass) {
      const base = frontBand(i.rb, i.bot, o.rb, o.bot);
      return path(silhouette(o) + silhouette(i), `fill-rule="evenodd" fill="${url('glassWall')}"`) +
        path(base, 'data-k="base" fill="transparent"') + path(base, `fill="${url('glassBase')}"`) +
        line(arc(i.rb, i.bot, 1), 'rgba(255,255,255,0.75)', 1) + line(arc(o.rb - 1, o.bot - 1, 1), 'rgba(255,255,255,0.7)', 1.2) +
        line(arc(o.rb, o.bot, 1), 'rgba(80,50,28,0.4)', 0.9) + path(bodyPath(o), `fill="${url('glassFace')}"`) +
        line(wallLine(o, -0.78, 0.05, 0.86), 'white', 5, `stroke-opacity=".55" filter="${url('blur2')}"`) +
        line(wallLine(o, -0.8, 0.07, 0.8), 'white', 1.1, 'stroke-opacity=".9"') +
        line(wallLine(o, 0.84, 0.08, 0.42), 'white', 1.6, 'stroke-opacity=".6"') +
        ring(o.top, o.r, g.gold ? '#d9a93f' : 'rgba(255,255,255,0.95)', g.gold ? 2.6 : 1.4) +
        ring(i.top + 0.6, i.r, 'rgba(90,58,32,0.32)', 0.8) + line(arc(o.r, o.top + 1.4, 1), 'rgba(90,58,32,0.26)', 0.9);
    }
    const gl = GLAZE[g.glaze], terra = g.glaze === 'terra';
    return path(bodyPath(o), `fill="${url(gl.body)}"`) + path(bodyPath(o), `fill="${url(gl.ao)}"`) +
      line(wallLine(o, 0.93, 0.35, 0.92), 'rgba(255,236,214,0.4)', 3, `filter="${url('blur2')}"`) +
      line(wallLine(o, -0.6, 0.12, 0.78), 'white', f1((o.bot - o.top) * 0.09), `stroke-opacity="${terra ? 0.45 : 0.85}" filter="${url('blur3')}"`) +
      line(wallLine(o, -0.62, 0.16, 0.5), 'white', 1.4, `stroke-opacity=".8" filter="${url('blur05')}"`) +
      path(frontBand(o.r, o.top, i.r, i.top + 0.8), `fill="${gl.rim}"`) +
      line(arc(i.r, i.top + 0.8, 1), 'rgba(90,60,35,0.22)', 0.8) + line(arc(o.r - 2, o.top + 0.6, 1), 'white', 0.9, 'stroke-opacity=".9"') +
      (gl.line ? line(arc(o.r - 0.6, o.top + 1.6, 1), gl.line, 1.7, 'stroke-opacity=".85"') : '') +
      (terra ? line(arc(o.r, o.top + 3, 1), '#f3e7d6', 2.6, 'stroke-opacity=".9"') : '');
  }

  function shadow(g, it) {
    const r = g.shadowR, up = g.dish && !it.photo ? -16 : 0; // plates sit a little back on the table
    return `<g data-k="shadow"><g transform="translate(0 ${up})">` + ell(10, 4, r * 1.25, r * P * 1.3, `fill="${url('shadow')}" opacity="${g.glass ? 0.55 : 0.8}"`) +
      ell(2, g.saucer ? 6 : 1, r * 0.98, r * P * 0.9, `fill="rgba(62,34,14,0.36)" filter="${url('blur3')}" opacity="${g.glass ? 0.6 : 1}"`) +
      '</g></g>';
  }

  const HEART = 'M0 0.78C-0.5 0.36 -0.98 0.02 -0.68 -0.48C-0.46 -0.82 -0.1 -0.74 0 -0.4C0.1 -0.74 0.46 -0.82 0.68 -0.48C0.98 0.02 0.5 0.36 0 0.78Z';
  const BUBBLES = [[-0.82, -0.3, 0.035], [-0.88, 0.1, 0.028], [-0.7, 0.55, 0.03], [0.86, -0.2, 0.03], [0.8, 0.4, 0.036], [0.55, 0.72, 0.026], [-0.4, -0.84, 0.024], [0.3, -0.88, 0.028], [-0.2, 0.9, 0.025]];
  const dots = (fill) => BUBBLES.map((b) => `<circle cx="${b[0]}" cy="${b[1]}" r="${b[2]}" fill="${fill}"/>`).join('');
  const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
  const partsSvg = `<g>${times(PARTS, () => '<circle data-k="part" r="0"/>')}</g>`;

  const cube = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-11" y="-11" width="22" height="22" rx="5" fill="rgba(255,255,255,.38)" stroke="rgba(255,255,255,.85)" stroke-width="1.2"/><path d="M-6 -5L2 -6" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".9"/></g>`;
  const slice = (col) => `<g transform="translate(40 -238)"><circle r="21" fill="${col[0]}"/><circle r="18" fill="#fff4dc"/>${times(6, (i) => `<path d="M0 -2L-6.5 -14A16 16 0 0 1 6.5 -14Z" fill="${col[1]}" transform="rotate(${i * 60 + 12})"/>`)}</g>`;

  function dishBody(it) {
    if (it.photo) {
      // real photo: a wooden arch frame standing on the table
      const arch = 'M-86 0V-128A86 86 0 0 1 86 -128V0Z';
      return `<clipPath id="${id('photo' + it.key)}">${path(arch, '')}</clipPath>` +
        path(arch, 'fill="#2A1E16" stroke="#8A5530" stroke-width="12" stroke-linejoin="round"') +
        `<image href="${it.photo}" x="-86" y="-214" width="172" height="214" preserveAspectRatio="xMidYMid slice" clip-path="${url('photo' + it.key)}"/>` +
        path(arch, 'fill="none" stroke="#C9A26B" stroke-width="2"');
    }
    return `<svg x="-160" y="-216" width="320" height="240" viewBox="0 0 160 120" overflow="visible">${it.picture}</svg>`;
  }

  function cupMarkup(c) {
    const it = c.item, g = c.geo, k = c.key;
    if (g.dish) return shadow(g, it) + `<g data-k="body" transform="translate(${W + 160} ${FLOOR})">${dishBody(it)}${partsSvg}</g>`;
    const fizz = it.fizz ? times(9, (i) => `<g transform="translate(${-28 + i * 7} ${-34 - (i * 37) % 120})"><circle class="bub" r="${1.2 + (i % 3) * 0.6}" fill="rgba(255,255,255,.75)" style="animation-delay:${(i * 0.37 % 2.2).toFixed(2)}s"/></g>`) : '';
    const steam = it.hot ? `<g data-k="steam">${times(3, (i) => `<g transform="translate(${(i - 1) * g.inner.r * 0.45} ${g.inner.top - 14 - (i === 1 ? 6 : 0)}) scale(1.7)"><path class="steam" d="M0 0q-6-7 0-14t0-14" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" filter="${url('blur1')}" style="animation-delay:${(2.2 + i * 0.8).toFixed(1)}s"/></g>`)}</g>` : '';
    return `<defs><linearGradient id="${id('liq' + k)}" gradientUnits="userSpaceOnUse" x1="0" y1="${g.inner.bot}" x2="0" y2="${g.inner.top}">` +
      times(N, (i) => `<stop data-k="stop" offset="${((i + 0.5) / N).toFixed(3)}"/>`) + '</linearGradient>' +
      times(2, (s) => `<linearGradient id="${id('st' + k + '-' + s)}" gradientUnits="userSpaceOnUse" x1="0" y1="${-FLOOR}" x2="0" y2="${-FLOOR + 70}"><stop data-k="sstop${s}" offset="0" stop-opacity="0"/><stop data-k="sstop${s}" offset="1"/></linearGradient>`) +
      `<clipPath id="${id('sclip' + k)}"><path data-k="sclip"/></clipPath></defs>` + shadow(g, it) +
      `<g data-k="body" transform="translate(${W + 160} ${FLOOR})">` + vesselBack(g) +
      `<g data-k="liquid" opacity="0" clip-path="${url('clip-' + it.vessel)}"><path data-k="liq" fill="${url('liq' + k)}"/>` +
      (g.glass ? `<path data-k="depth" fill="${url('liqDepth')}"/><g filter="${url('blur3')}" fill="none" stroke-linecap="round">${times(TENDRILS, (i) => `<path data-k="tendril" stroke-width="${6 - i}"/>`)}</g>` : '') +
      fizz + `<path data-k="foam" fill="${url(it.foam ? 'foamBand' : 'cremaBand')}"/><path data-k="surf"/>` +
      `<g clip-path="${url('sclip' + k)}"><g data-k="decor"><circle r="1.1" fill="${url('sheen')}"/>` +
      (it.crema ? `<g data-k="crema" opacity="0"><circle r="1.1" fill="${url('crema')}"/><ellipse cx="-.3" cy="-.1" rx=".16" ry=".1" fill="rgba(110,55,22,.35)"/><ellipse cx=".28" cy=".25" rx=".12" ry=".08" fill="rgba(110,55,22,.3)"/><ellipse cx="-.1" cy=".1" rx=".42" ry=".32" fill="rgba(240,195,130,.22)"/>${dots('rgba(255,236,205,.55)')}</g>` : '') +
      (it.foam ? `<g data-k="foamtop" opacity="0"><circle r="1.1" fill="${url(it.art === 'heart' ? 'artBase' : 'foamTop')}"/>${it.art === 'heart' ? '' : dots('rgba(200,170,130,.35)')}</g>` : '') +
      (it.art === 'heart' ? `<g data-k="art" opacity="0"><path d="${HEART}" fill="${url('heart')}" transform="scale(.62)"/></g>` : '') +
      '</g></g>' + (it.ice ? `<g data-k="ice">${cube(-17, 3, -14)}${cube(13, 7, 20)}${cube(-3, 27, 8)}</g>` : '') +
      `<g fill="none" stroke-linecap="round" filter="${url('blur1')}"><path data-k="swirl" stroke-width="3.2"/><path data-k="swirl" stroke-width="2.2"/></g>` +
      `<g fill="none" stroke="#fffaf0" stroke-width=".9">${times(RIPPLES, () => '<ellipse data-k="ripple" opacity="0"/>')}</g></g>` +
      times(2, (s) => `<path data-k="stream${s}" fill="${url('st' + k + '-' + s)}"/><path data-k="streamhi${s}" fill="none" stroke="#fff" stroke-width=".9" stroke-linecap="round"/>`) +
      partsSvg + vesselFront(g) + (it.slice ? slice(it.slice) : '') + steam + '</g>';
  }

  function defs() {
    const st = (s) => s.map((x) => `<stop offset="${x[0]}" stop-color="${x[1]}"/>`).join('');
    const lin = (n, s, v) => `<linearGradient id="${id(n)}" x1="0" y1="${v === -1 ? 1 : 0}" x2="${v ? 0 : 1}" y2="${v === 1 ? 1 : 0}">${st(s)}</linearGradient>`;
    const rad = (n, s, cx, cy, r) => `<radialGradient id="${id(n)}" cx="${cx || 0.5}" cy="${cy || 0.5}" r="${r || 0.5}">${st(s)}</radialGradient>`;
    const blur = (n, s) => `<filter id="${id(n)}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${s}"/></filter>`;
    return '<defs>' + blur('blur05', 0.5) + blur('blur1', 1) + blur('blur2', 2) + blur('blur3', 3.2) +
      lin('cerCream', [[0, '#c3b49e'], [0.1, '#ddd1c0'], [0.3, '#f6f0e6'], [0.42, '#fffdf9'], [0.62, '#f1e8dc'], [0.85, '#d7c9b6'], [1, '#bba98f']]) +
      lin('cerTerra', [[0, '#7c3f22'], [0.12, '#9a5230'], [0.32, '#c27447'], [0.44, '#cf8556'], [0.64, '#ac6136'], [0.86, '#8b4a2a'], [1, '#723a20']]) +
      lin('handleCream', [[0, '#efe6da'], [0.5, '#d9ccba'], [1, '#b5a48c']]) + lin('handleTerra', [[0, '#b8693e'], [0.5, '#9a5230'], [1, '#743b20']]) +
      lin('edgeCream', [[0, '#b9a990'], [0.3, '#e7ded1'], [0.55, '#ddd2c2'], [1, '#b7a68d']]) + lin('edgeTerra', [[0, '#7a3e22'], [0.3, '#b8693e'], [0.55, '#a65d35'], [1, '#743b20']]) +
      lin('aoCream', [[0, 'rgba(96,64,38,0)'], [0.55, 'rgba(96,64,38,0)'], [1, 'rgba(96,64,38,.28)']], 1) +
      lin('aoTerra', [[0, 'rgba(70,30,12,0)'], [0.55, 'rgba(70,30,12,0)'], [1, 'rgba(70,30,12,.38)']], 1) +
      rad('innerCream', [[0, '#fffdf9'], [0.55, '#f1e9dd'], [0.85, '#dccfbd'], [1, '#c9b9a2']], 0.42, 0.18, 0.75) +
      rad('saucerCream', [[0, '#fffefb'], [0.5, '#f6f0e7'], [0.8, '#e9e0d3'], [0.93, '#ddd1c0'], [1, '#efe7dc']], 0.45, 0.4, 0.55) +
      rad('shadow', [[0, 'rgba(70,40,18,.48)'], [0.5, 'rgba(70,40,18,.18)'], [1, 'rgba(70,40,18,0)']]) +
      lin('glassWall', [[0, 'rgba(72,44,22,.5)'], [0.05, 'rgba(255,255,255,.62)'], [0.13, 'rgba(255,255,255,.16)'], [0.5, 'rgba(255,255,255,.08)'], [0.84, 'rgba(255,255,255,.16)'], [0.94, 'rgba(255,255,255,.58)'], [1, 'rgba(72,44,22,.48)']]) +
      lin('glassFace', [[0, 'rgba(255,255,255,0)'], [0.1, 'rgba(255,255,255,.22)'], [0.18, 'rgba(255,255,255,.05)'], [0.6, 'rgba(255,255,255,0)'], [0.88, 'rgba(255,255,255,.14)'], [1, 'rgba(255,255,255,0)']]) +
      lin('glassBase', [[0, 'rgba(255,255,255,.35)'], [0.5, 'rgba(255,255,255,.05)'], [1, 'rgba(90,66,46,.18)']], 1) +
      lin('liqDepth', [[0, 'rgba(18,8,3,.55)'], [0.16, 'rgba(18,8,3,.1)'], [0.38, 'rgba(255,230,200,.08)'], [0.62, 'rgba(18,8,3,0)'], [0.84, 'rgba(18,8,3,.12)'], [1, 'rgba(18,8,3,.6)']]) +
      rad('sheen', [[0, 'rgba(255,255,255,.28)'], [0.6, 'rgba(255,255,255,.06)'], [1, 'rgba(255,255,255,0)']], 0.38, 0.3, 0.6) +
      rad('crema', [[0, '#dba468'], [0.45, '#c88a4f'], [0.8, '#a0602f'], [1, '#6e3a1a']], 0.45, 0.42) +
      rad('foamTop', [[0, '#fffdf8'], [0.6, '#f7efe3'], [0.86, '#ead9c1'], [1, '#cfae86']]) +
      rad('artBase', [[0, '#b87d4c'], [0.55, '#a66b3d'], [0.74, '#8d552c'], [0.83, '#c39467'], [0.88, '#f1e5d3'], [1, '#f7efe3']]) +
      rad('heart', [[0, '#fffdf9'], [0.7, '#f8f0e4'], [1, '#e8d6bb']]) +
      lin('foamBand', [[0, '#dcc19e'], [0.5, '#f3e8d8'], [1, '#fdf9f2']], -1) + lin('cremaBand', [[0, '#7a4220'], [1, '#c98a51']], -1) +
      lin('table', [[0, 'rgba(110,66,30,0)'], [1, 'rgba(110,66,30,.14)']], 1) +
      rad('pool', [[0, 'rgba(255,248,236,.45)'], [1, 'rgba(255,248,236,0)']]) +
      Object.keys(GEO).map((v) => `<clipPath id="${id('clip-' + v)}"><path d="${silhouette(GEO[v].inner)}"/></clipPath>`).join('') + '</defs>';
  }

  // ---------- menu item -> recipe ----------
  const base = (amount) => ({ type: 'espresso', amount });
  const water = (amount) => ({ type: 'water', amount });
  const milk = (amount) => ({ type: 'milk', amount });
  const DRINK_CAT = /مشروب|قهو|شاي|عص[اي]|drink|coffee|\btea|juice|beverage/i;
  const DRINK_ART = { tea: 1, cola: 1, juice: 1, soup: 1 };

  // اسم المشروب يحدد الكوب والوصفة؛ الأول بالقائمة إله الأولوية
  const RECIPES = [
    [/اسبر[يه]?سو|إسبر|أسبر|espresso/i, { vessel: 'demitasse', layers: [base(0.72)], crema: true, hot: true }],
    [/[اأ]مر[يه]?كان|americano/i, { vessel: 'glass-mug', layers: [water(0.54), base(0.24)], crema: true, blend: 0.9, hot: true }],
    [/كا?بو?ت?ش|cappuc/i, { vessel: 'cup', layers: [base(0.3), milk(0.44)], foam: 0.14, art: 'heart', hot: true }],
    [/لات[يه]|لاتي|موكا|ميكاتو|ماكياتو|latte|mocha|macchiato/i, { vessel: 'tall-glass', layers: [base(0.25), milk(0.51)], foam: 0.11, blend: 0.15 }],
    [/نسكاف|كاف[يه]ه? ?(بال)?حليب|nescafe/i, { vessel: 'cup', layers: [base(0.34), milk(0.4)], foam: 0.06, hot: true }],
    [/قهو[هة]|كوفي|coffee/i, { vessel: 'demitasse', layers: [base(0.76)], crema: true, hot: true }],
    [/شاي.*حليب|كرك/, { vessel: 'istikan', layers: [base(0.4), milk(0.34)], ramp: TEA_RAMP, hot: true }],
    [/شاي|tea|بابونج|زهورات/i, { vessel: 'istikan', layers: [base(0.34), water(0.46)], ramp: TEA_RAMP, blend: 0.85, hot: true }],
    [/سبرايت|سفن|صودا|sprite|7 ?up|soda/i, { vessel: 'tall-glass', layers: [base(0.78)], solid: [206, 224, 220], alpha: 0.4, fizz: true, ice: true, slice: ['#8fb63a', '#c5dc7a'] }],
    [/م[يا]رندا|فانتا|fanta|mirinda/i, { vessel: 'tall-glass', layers: [base(0.78)], solid: [244, 128, 28], depth: 0.4, fizz: true, ice: true }],
    [/كولا|ب[يب]*سي|cola|pepsi/i, { vessel: 'tall-glass', layers: [base(0.74)], solid: [58, 24, 12], foam: 0.05, fizz: true, ice: true }],
    [/لبن|عيران|شنين|ayran/i, { vessel: 'tall-glass', layers: [milk(0.76)], foam: 0.06 }],
    [/رمان|كركديه|توت|فراول|pomegranate|berry/i, { vessel: 'tall-glass', layers: [base(0.78)], solid: [186, 28, 48], depth: 0.5, ice: true }],
    [/ليمون|نعناع|lemon|mint|موهيتو/i, { vessel: 'tall-glass', layers: [base(0.78)], solid: [222, 222, 120], depth: 0.35, ice: true, slice: ['#e6c02c', '#f8e27a'] }],
    [/مانجو|منجا|mango/i, { vessel: 'tall-glass', layers: [base(0.78)], solid: [250, 178, 40], depth: 0.4, ice: true }],
    [/بطيخ|ركي|رقي|watermelon/i, { vessel: 'tall-glass', layers: [base(0.78)], solid: [230, 74, 72], depth: 0.4, ice: true }],
    [/(^|\s)(ماي|ماء|مي)(\s|$)|water/i, { vessel: 'tall-glass', layers: [water(0.78)], solid: [190, 212, 220], alpha: 0.35, ice: true }]
  ];
  const BY_ART = {
    tea: RECIPES[7][1],
    cola: RECIPES[10][1],
    juice: { vessel: 'tall-glass', layers: [base(0.78)], solid: [246, 150, 34], depth: 0.4, ice: true, slice: ['#e87f14', '#f8ac3c'] },
    soup: { vessel: 'bowl', layers: [base(0.7)], solid: [226, 161, 55], hot: true }
  };
  const PLATES = {
    kunafa: { garnish: ['#6f9a3a', '#8db84e', '#557d2b'], crumbs: ['#e39a2f', '#c97818', '#6f9a3a'] },
    masgouf: { garnish: ['#4f8a3a', '#d9442b', '#f2d04b'], crumbs: ['#c8752e', '#d9442b', '#f2d04b'] },
    other: { garnish: ['#4f8a3a', '#6aa84f', '#d9442b'], crumbs: ['#934b29', '#4f8a3a', '#d9442b', '#ead8b6'] }
  };

  /** What the stage should serve for a menu row. `category` is the category name. */
  function recipeFor(row, category) {
    const isSoup = row.art === 'soup';
    if (!isSoup && (DRINK_ART[row.art] || DRINK_CAT.test(category || ''))) {
      for (const r of RECIPES) if (r[0].test(row.name || '')) return r[1];
    }
    if (BY_ART[row.art]) return BY_ART[row.art];
    const plate = PLATES[row.art] || PLATES.other;
    const out = { vessel: 'dish', layers: [], garnish: plate.garnish, crumbs: plate.crumbs };
    if (row.image_url) {
      out.photo = esc(row.image_url);
      out.key = row.id;
      out.garnish = null;
    } else {
      // the stage draws its own floor shadow
      out.picture = dishArt(row.art).replace(/<ellipse[^>]*fill="#000000"[^>]*><\/ellipse>/, '');
    }
    return out;
  }

  // ---------- stage ----------
  function create(host) {
    const NS = 'http://www.w3.org/2000/svg';
    const reduceQ = window.matchMedia('(prefers-reduced-motion: reduce)');
    host.innerHTML = `<svg viewBox="0 50 ${W} 342" aria-hidden="true">${defs()}` +
      `<rect x="-600" y="${FLOOR - 36}" width="1600" height="400" fill="${url('table')}"/>` +
      ell(CX, FLOOR + 2, 170, 46, `fill="${url('pool')}"`) +
      `<g data-k="cups"></g><g data-k="spills">${times(SPILLS, () => '<circle r="0"/>')}</g></svg>`;
    const layer = host.querySelector('[data-k="cups"]');
    const spillEls = host.querySelector('[data-k="spills"]').children;
    const cups = new Map();
    const spills = [];
    let raf = 0, nextKey = 1, shown = null;

    function drop(c) {
      cups.delete(c.key);
      if (c.el) c.el.root.remove();
    }

    function loop() {
      if (raf) return;
      let last = performance.now();
      const tick = (now) => {
        const dt = clamp((now - last) / 1000, 0, 1 / 30), t = now / 1000;
        last = now;
        let busy = false;
        for (const c of Array.from(cups.values())) {
          busy = stepCup(c, dt, t, spills) || busy;
          if ((c.mode === 'fall' && c.y - c.pivot - c.geo.height > H + 20) || (c.mode === 'fadeOut' && c.opacity <= 0)) drop(c);
          else renderCup(c, t);
        }
        for (let i = spills.length - 1; i >= 0; i--) {
          const q = spills[i];
          q.vy += G_FALL * dt;
          q.x += q.vx * dt;
          q.y += q.vy * dt;
          if (q.y > H + 20) spills.splice(i, 1);
        }
        renderCircles(spillEls, spills);
        raf = busy || spills.length ? requestAnimationFrame(tick) : 0;
      };
      raf = requestAnimationFrame(tick);
    }

    return {
      /** Knock the current item off and bring this one in. Same key twice is a no-op. */
      show(key, recipe) {
        if (shown === key) return;
        shown = key;
        const reduce = reduceQ.matches;
        let falling = 0;
        for (const c of Array.from(cups.values())) {
          if (c.mode === 'fall' || c.mode === 'fadeOut') { falling++; continue; }
          if (c.mode === 'wait') { drop(c); continue; }
          if (reduce) { c.mode = 'fadeOut'; continue; }
          // swap the pivot to the centre of mass without a visual jump
          const d = c.geo.height * 0.45 - c.pivot;
          c.x += d * Math.sin(c.a);
          c.y += d - d * Math.cos(c.a);
          c.pivot += d;
          c.mode = 'fall';
          c.vy = -150 - Math.random() * 60;
          c.vx = -30 - Math.random() * 50 + c.vx * 0.3;
          c.va = (Math.random() < 0.75 ? -1 : 1) * (1.3 + Math.random() * 1.4) + c.va * 0.3;
          c.pours = [];
          c.next = c.item.layers.length;
          c.sprinkle = 0;
          const steam = c.el.root.querySelector('[data-k="steam"]');
          if (steam) steam.remove();
          falling++;
        }
        const fallers = Array.from(cups.values()).filter((c) => c.mode === 'fall');
        fallers.slice(0, Math.max(0, fallers.length - 3)).forEach(drop);

        const cup = makeCup(nextKey++, recipe);
        if (reduce) {
          cup.mode = 'fadeIn';
          cup.opacity = 0;
          cup.x = CX;
          fillInstantly(cup);
        } else cup.wait = falling ? 0.14 : 0.05;
        const root = document.createElementNS(NS, 'g');
        root.innerHTML = cupMarkup(cup);
        layer.insertBefore(root, layer.firstChild); // the falling one stays in front
        cup.el = cacheEls(root);
        cups.set(cup.key, cup);
        renderCup(cup, performance.now() / 1000);
        loop();
      },
      destroy() {
        cancelAnimationFrame(raf);
        cups.clear();
        host.innerHTML = '';
      }
    };
  }

  window.DarnaStage = { create, recipeFor };
})();
