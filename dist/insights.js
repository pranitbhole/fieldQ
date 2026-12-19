import { profile } from "./arena.js";
export function summarize(d, scope, flags) {
  const ids = d.roster
    .map((_, i) => i)
    .filter((i) => scope === "" || i === +scope);
  const [L, W] = [d.bounds?.[0] || 5120, d.bounds?.[1] || 4096];
  const xy = (x, y) => [
    Math.max(1, Math.min(99, 50 + (50 * x) / L)),
    Math.max(1, Math.min(99, 50 + (50 * y) / W)),
  ];
  const heat = new Map(),
    timeline = Array.from({ length: 96 }, () => ({
      boost: 0,
      speed: 0,
      ball: 0,
      players: 0,
      seconds: 0,
      motion: 0,
    }));
  const duration = d.frames.at(-1)[0],
    zones = [0, 0, 0];
  let seconds = 0,
    boost = 0,
    low = 0,
    fast = 0,
    air = 0,
    motion = 0;
  for (let j = 0; j < d.frames.length - 1; j++) {
    const f = d.frames[j],
      dt = Math.min(0.25, d.frames[j + 1][0] - f[0]);
    if (dt <= 0 || !f[2]) continue;
    const bin = timeline[Math.min(95, Math.floor((f[0] * 96) / duration))];
    bin.seconds += dt;
    bin.ball += (f[2][0] * dt) / L;
    zones[f[2][0] < -L / 3 ? 0 : f[2][0] > L / 3 ? 2 : 1] += dt;
    for (let i of ids) {
      const car = f[i + 3];
      if (!car) continue;
      const [x, y] = xy(car[0], car[2]),
        key = Math.floor(x / 5) + 20 * Math.floor(y / 6.25);
      if (!heat.has(key))
        heat.set(key, {
          x: Math.floor(x / 5) * 5 + 2.5,
          y: Math.floor(y / 6.25) * 6.25 + 3.125,
          seconds: 0,
          t: f[0],
          i,
        });
      const cell = heat.get(key);
      cell.seconds += dt;
      seconds += dt;
      bin.players += dt;
      bin.boost += car[3] * dt;
      boost += car[3] * dt;
      if (car[3] < 10) low += dt;
      if (car[1] > 300) air += dt;
      if (car.length >= 11) {
        const speed = Math.hypot(...car.slice(8, 11));
        bin.speed += speed * dt;
        bin.motion += dt;
        motion += dt;
        if (speed >= 2200) fast += dt;
      }
    }
  }
  const points = (events) =>
    events
      .filter((e) => ids.includes(e.p))
      .flatMap((e) => {
        const frame = d.frames.find((f) => f[0] >= e.t),
          car = frame?.[3 + e.p];
        const pos = e.origin || (car && [car[0], car[2]]);
        if (!pos) return [];
        const [x, y] = xy(...pos);
        return [
          { x, y, i: e.p, t: e.t, kind: e.kind, flag: e.evidence ? e : null },
        ];
      });
  const pickups = d.pickups?.filter((e) => ids.includes(e[1]));
  const pads = d.pads.map(([u, v, big], i) => {
    const [x, y] = xy(u, v),
      visits = pickups?.filter((e) => e[2] === i) || [];
    return { x, y, big, visits, t: visits[0]?.[0] };
  });
  return {
    heat: [...heat.values()],
    pads,
    shots: points(d.events.filter((e) => e.kind === "Shot")),
    mistakes: points(flags),
    pickups,
    timeline,
    duration,
    zones,
    seconds,
    boost,
    low,
    fast,
    air,
    motion,
  };
}
const $ = (id) => document.getElementById(id),
  pct = (v, n) => (n ? Math.round((v / n) * 100) + "%" : "—");
let layer = "Position",
  series = "Boost";
export function showInsights(d, scope, flags, seek, clock) {
  const a = summarize(d, scope, flags),
    root = $("insights");
  const cards = [
    ["Average boost", a.seconds ? Math.round(a.boost / a.seconds) : "—"],
    ["Under 10 boost", pct(a.low, a.seconds)],
    ["At 2,200+ uu/s", pct(a.fast, a.motion)],
    ["Above 300 uu", pct(a.air, a.seconds)],
    ["Pad pickups", a.pickups?.length ?? "—"],
    [
      "Shots",
      d.events.filter(
        (e) => e.kind === "Shot" && (scope === "" || e.p === +scope),
      ).length,
    ],
  ];
  root.innerHTML =
    '<div class="facts">' +
    cards.map(([l, v]) => "<div>" + l + "<b>" + v + "</b></div>").join("") +
    '</div><div class="plots"><div class="plot"><div class="plot-title">Field map<select aria-label="Field layer" id="layer"><option>Position</option><option>Shots</option><option>Boost pads</option><option>Flags</option></select></div><div id="pitch"><div class="centerRing"></div></div><div id="mapHint"></div></div><div class="plot"><div class="plot-title">Match flow<select id="series" aria-label="Timeline metric"><option>Boost</option><option>Speed</option><option>Territory</option></select></div><div id="graph"></div><div id="axis"></div><div id="graphHint"></div><div id="thirds"></div></div></div><div class="mapnote"></div>';
  root.querySelector(".mapnote").textContent =
    (d.mapId || "Map ID unavailable") +
    " · " +
    d.pads.length +
    " parsed pads · " +
    (!profile(d).supported
      ? "Approximate arena. Soccar flags paused."
      : "Field map uses " +
        (d.bounds ? "parser dimensions." : "default dimensions.")) +
    " Includes stoppages. " +
    (!d.pickups ? "Reimport for pad pickups and speed data." : "");
  const colors = ["#499fff", "#ff9149"];
  function field() {
    const p = $("pitch");
    p.style.clipPath = profile(d).polygon;
    if (d.bounds?.[0] > 0 && d.bounds[1] > 0)
      p.style.aspectRatio = String(d.bounds[0] / d.bounds[1]);
    p.querySelectorAll("button,i").forEach((n) => n.remove());
    const items = {
      Position: a.heat,
      Shots: a.shots,
      "Boost pads": a.pads,
      Flags: a.mistakes,
    }[layer];
    const peak = Math.max(0.01, ...a.heat.map((e) => e.seconds));
    const hint = $("mapHint"),
      note = {
        Position:
          "Brighter cells mean more time. Select a cell for the first visit.",
        Shots: "Shot origins by team. Select a shot to review it.",
        "Boost pads":
          "Large rings mark full pads. Select a pad to cycle through pickups.",
        Flags: "Team colors mark the flagged player’s position.",
      }[layer];
    hint.textContent = items.length ? note : "No data for this selection.";
    for (const e of items) {
      const marker = document.createElement(e.t == null ? "i" : "button");
      marker.style.left = e.x + "%";
      marker.style.top = e.y + "%";
      let desc = "",
        visit = 0;
      if (e.seconds) {
        marker.className = "tile";
        marker.style.opacity = 0.1 + 0.9 * Math.sqrt(e.seconds / peak);
        desc =
          e.seconds.toFixed(1) + " player-seconds · first visit " + clock(e.t);
      } else if (e.visits) {
        marker.className = "pad" + (e.big ? " fullpad" : "");
        marker.style.opacity = e.visits.length ? 1 : 0.38;
        desc =
          (e.big ? "Large" : "Small") +
          " pad · " +
          (d.pickups ? e.visits.length + " pickups" : "unknown pickups");
      } else {
        marker.className = "pin";
        marker.style.background = colors[d.roster[e.i].team];
        desc = d.roster[e.i].name + " · " + e.kind + " · " + clock(e.t);
      }
      marker.title = desc;
      marker.setAttribute("aria-label", desc);
      marker.onfocus = marker.onmouseenter = () => (hint.textContent = desc);
      marker.onmouseleave = () => (hint.textContent = note);
      if (e.t != null)
        marker.onclick = () => {
          const pickup = e.visits?.[visit++ % e.visits.length];
          seek(
            pickup?.[0] ?? e.t,
            pickup ? desc + " · " + d.roster[pickup[1]].name : desc,
            e.flag,
          );
        };
      p.append(marker);
    }
  }
  function graph() {
    const g = $("graph");
    g.innerHTML = "";
    const note =
      series === "Territory"
        ? "Average ball position. Taller bars mean farther from midfield. Blue is left, orange is right."
        : series +
          " averaged over recorded player time. Select a bar to review.";
    $("graphHint").textContent = note;
    a.timeline.forEach((b, j) => {
      const btn = document.createElement("button"),
        t = (j * a.duration) / 96;
      const value =
        series === "Boost"
          ? b.boost / b.players
          : series === "Speed"
            ? b.speed / b.motion
            : b.ball / b.seconds;
      const valid = Number.isFinite(value),
        size = valid
          ? Math.abs(value) /
            (series === "Boost" ? 100 : series === "Speed" ? 2300 : 1)
          : 0;
      const bar = document.createElement("i");
      bar.style.height = Math.max(1, Math.min(100, size * 100)) + "%";
      if (series === "Territory") bar.style.background = colors[+(value > 0)];
      btn.append(bar);
      btn.disabled = !valid;
      const label =
        clock(t) +
        " · " +
        (valid
          ? series === "Territory"
            ? Math.round(size * 100) +
              "% toward " +
              (value > 0 ? "orange" : "blue") +
              " goal"
            : Math.round(value) + (series === "Boost" ? " boost" : " uu/s")
          : "No data");
      btn.title = label;
      btn.setAttribute("aria-label", label);
      btn.onfocus = btn.onmouseenter = () =>
        ($("graphHint").textContent = label);
      btn.onmouseleave = () => ($("graphHint").textContent = note);
      btn.onclick = () => seek(t, label);
      g.append(btn);
    });
    $("axis").innerHTML = Array.from(
      { length: 5 },
      (_, i) => "<span>" + clock((i * a.duration) / 4) + "</span>",
    ).join("");
  }
  const sum = a.zones.reduce((a, b) => a + b, 0);
  $("thirds").innerHTML =
    "<b>Ball time by field third</b><div>" +
    a.zones
      .map(
        (n, i) =>
          "<span>" +
          ["Blue", "Middle", "Orange"][i] +
          " " +
          pct(n, sum) +
          "</span>",
      )
      .join("") +
    "</div><div>" +
    a.zones
      .map(
        (n, i) =>
          '<i style="background:' +
          [colors[0], "#9288bb", colors[1]][i] +
          ";flex:" +
          n +
          '"></i>',
      )
      .join("") +
    "</div>";
  $("layer").value = layer;
  $("series").value = series;
  $("layer").onchange = () => {
    layer = $("layer").value;
    field();
  };
  $("series").onchange = () => {
    series = $("series").value;
    graph();
  };
  field();
  graph();
}
