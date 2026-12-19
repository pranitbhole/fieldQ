// Never interpolate a teleport, respawn or a break in recorded play.
export function samplePoint(out, p, q, dt, u) {
  if (
    !q ||
    dt <= 0 ||
    dt > 0.22 ||
    Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) > dt * 6800 + 65
  ) {
    for (let a = 0; a < 3; a++) out[a] = p[a];
    return false;
  }
  const h = u * u * (3 - 2 * u);
  for (let a = 0; a < 3; a++) {
    const delta = q[a] - p[a];
    if (p.length < 11 || q.length < 11) {
      out[a] = p[a] + delta * u;
      continue;
    }
    const limit = 1.5 * Math.abs(delta);
    const slope = (v) =>
      Math.sign(v) === Math.sign(delta)
        ? Math.sign(delta) * Math.min(limit, Math.abs(v) * dt)
        : 0;
    out[a] =
      p[a] +
      delta * h +
      u * (1 - u) * ((1 - u) * slope(p[a + 8]) - u * slope(q[a + 8]));
  }
  return true;
}
export function stoppages(d) {
  const windows = [];
  const goals = d.events
    .filter((e) => e.kind === "Goal")
    .sort((a, b) => a.t - b.t);
  for (const [j, goal] of goals.entries()) {
    const start = goal.t + 1.15;
    let reset = null;
    for (const f of d.frames) {
      if (f[0] < goal.t + 0.25) continue;
      if (f[0] >= Math.min(goal.t + 60, goals[j + 1]?.t ?? Infinity)) break;
      const b = f[2];
      if (!b) continue;
      const center = Math.hypot(b[0], b[2]) < 25;
      if (!reset) {
        if (center && f.slice(3).some((c) => c && Math.abs(c[0]) > 1000))
          reset = f;
        continue;
      }
      const moving = f.slice(3).some((p, i) => {
        const prev = reset[i + 3];
        return (
          p &&
          ((prev && Math.hypot(p[0] - prev[0], p[2] - prev[2]) > 32) ||
            Math.hypot(p[8], p[10]) > 160)
        );
      });
      if (!center || moving) {
        const end = Math.max(reset[0], f[0] - 0.32);
        if (end - start > 0.45) windows.push({ start, end, goal });
        break;
      }
    }
  }
  return windows;
}
export function advance(t, step, gaps, skip) {
  const next = t + step;
  const gap = skip && gaps.find((g) => next >= g.start && t < g.end);
  return gap ? gap.end + Math.max(0, next - Math.max(gap.start, t)) : next;
}

// Symmetric filter over recorded ticks. No playback delay and no edits to telemetry.
export function smoothFrame(frames, k) {
  const f = frames[k];
  return f.map((p, i) => {
    if (i < 2 || !p || p.length < 11) return p;
    const out = p.slice();
    let total = 1;
    for (let n = 1; n <= 5; n++) {
      const a = frames[k - n],
        b = frames[k + n],
        left = a?.[i],
        right = b?.[i];
      if (!left || !right) break;
      const before = f[0] - a[0],
        after = b[0] - f[0],
        width = Math.max(before, after);
      if (before <= 0 || after <= 0 || width > 0.132) break;
      // Stop at abrupt speed changes, discontinuities and large rotations.
      const diff = (u, v, start) =>
        Math.hypot(
          u[start] - v[start],
          u[start + 1] - v[start + 1],
          u[start + 2] - v[start + 2],
        );
      if (
        diff(p, left, 8) > 425 ||
        diff(p, right, 8) > 425 ||
        diff(p, left, 0) > before * 6300 + 50 ||
        diff(p, right, 0) > after * 6300 + 50
      )
        break;
      const sign = (q) => p[4] * q[4] + p[5] * q[5] + p[6] * q[6] + p[7] * q[7];
      const l = sign(left),
        r = sign(right);
      if (Math.min(Math.abs(l), Math.abs(r)) < 910000) break;
      const weight =
        2 * Math.exp(-0.5 * (width / (i === 2 ? 0.036 : 0.052)) ** 2);
      const lw = (weight * after) / (before + after),
        rw = weight - lw;
      for (let j = 0; j < 3; j++) out[j] += left[j] * lw + right[j] * rw;
      for (let j = 4; j < 8; j++)
        out[j] += left[j] * lw * Math.sign(l) + right[j] * rw * Math.sign(r);
      total += weight;
    }
    for (let j = 0; j < 3; j++) out[j] /= total;
    for (let j = 4; j < 8; j++) out[j] /= total;
    return out;
  });
}
const samples = new WeakMap();
export function smoothed(frames, k) {
  if (!frames[k]) return;
  if (!samples.has(frames)) samples.set(frames, new Map());
  const window = samples.get(frames);
  if (!window.has(k)) {
    if (window.size >= 100) window.delete(window.keys().next().value);
    window.set(k, smoothFrame(frames, k));
  }
  return window.get(k);
}
