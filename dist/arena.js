const valid = (n, fallback) => (Number.isFinite(n) && n > 0 ? n : fallback);
export function profile(d) {
  const g = d.geometry,
    m = g?.goal?.Mouth,
    L = valid(d.bounds?.[0], 5120),
    W = valid(d.bounds?.[1], 4096);
  const cut = (n, max) =>
    Math.min(max, Math.max(0, Number.isFinite(n) ? n : 1152));
  const G = Math.min(W * 0.7, valid(m?.half_width_x, 893));
  const cx = cut(g?.corner_cut_y, L * 0.45),
    cz = cut(g?.corner_cut_x, W - G);
  const supported =
    d.standard !== false &&
    (!d.gameMode || d.gameMode === "Soccar") &&
    L === 5120 &&
    W === 4096 &&
    (!g ||
      (!!m &&
        Math.abs(G - 893) < 5 &&
        Math.abs(m.height_z - 643) < 5 &&
        cx === 1152 &&
        cz === 1152));
  const mouth = g ? !!m : d.standard !== false;
  const outline = [
    [-L, -W + cz],
    [-L + cx, -W],
    [L - cx, -W],
    [L, -W + cz],
    [L, W - cz],
    [L - cx, W],
    [-L + cx, W],
    [-L, W - cz],
  ];
  return {
    L,
    W,
    G,
    H: valid(m?.height_z, 643),
    ceiling: valid(g?.ceiling_z, 2044),
    mouth,
    outline,
    cx,
    cz,
    supported,
    polygon:
      "polygon(" +
      outline
        .map(([x, y]) => 50 + (x * 50) / L + "% " + (50 + (y * 50) / W) + "%")
        .join(",") +
      ")",
  };
}
export function padTimeline(d) {
  const available = d.pads.map(() => []),
    result = d.pads.map(() => []);
  for (const [t, i] of d.returns || []) available[i]?.push(t);
  for (const [start, , i] of d.pickups || []) {
    if (!result[i]) continue;
    const previous = result[i].at(-1);
    if (previous && previous.end > start) previous.end = start;
    const ready = available[i].find((t) => t > start);
    result[i].push({
      start,
      end: ready ?? start + (d.pads[i][2] ? 10 : 4),
      estimated: ready == null,
    });
  }
  return result;
}
export function remaining(records, t) {
  const item = records.findLast((row) => row.start <= t);
  if (!item || item.end <= t) return "";
  return (item.estimated ? "~" : "") + Math.ceil(item.end - t) + "s";
}
export function lighting(d, choice) {
  const name = String(d.mapId || "").toLowerCase();
  return choice !== "Auto"
    ? choice
    : /day|sunny/.test(name)
      ? "Daylight"
      : /sunset|dusk|evening/.test(name)
        ? "Sunset"
        : "Midnight";
}
