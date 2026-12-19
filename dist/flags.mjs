import { profile } from "./arena.js";
export const rules = {
  "Double commit": "Let the closer teammate challenge and cover the rebound.",
  "Abandoned net": "Stay goal-side until a teammate rotates behind you.",
  "Challenge and commit":
    "Delay the dive. Shadow while your teammate recovers.",
  "Boost starvation":
    "Collect small pads on the way back without leaving the play.",
  "Second-man depth": "Hold behind the challenge to cover a lost 50/50.",
  Kickoff: "Let one player take kickoff and follow at a safe distance.",
  "Demoed as last man":
    "Check for the incoming bump and leave an escape route.",
  "Pad pathing": "Try the inside pad route and compare your recovery time.",
  "Shadow spacing": "Match the attacker’s pace and protect the near post.",
  "Momentum after a challenge":
    "Land facing your exit or use powerslide to recover.",
  "Boost bleed": "Release boost at top speed and save it for a turn.",
  "First-touch giveaway": "Soften the touch or aim into open space.",
  "Jumped as last man": "Stay grounded until you can beat the attacker.",
  "Cleared across your goal":
    "Aim toward the side wall away from the shooting lane.",
  "Rotated ball-side":
    "Return on the far side to leave your teammate a clear lane.",
  "Stacked defense": "Cover a different shooting angle from your teammate.",
  "Boost overfill": "Leave the large pad for a teammate when nearly full.",
};
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
  speed = (a) => Math.hypot(a[8], a[9], a[10]),
  round = Math.round;
export function detect(d) {
  if (!profile(d).supported) return [];
  const F = d.frames,
    out = [],
    last = {},
    touch = new Map(d.touches || []),
    demos = d.events.filter((e) => e.kind === "Demo"),
    ids = d.roster.map((_, i) => i),
    team = (i) => d.roster[i].team;
  let cursor = 0,
    kick = -10,
    owner = -1,
    ownedAt = -10,
    goalEnd = -1;
  const goals = d.events.filter((e) => e.kind === "Goal");
  const at = (i, dt) => {
    let j = i;
    while (
      j > 0 &&
      j < F.length - 1 &&
      (F[j][0] - F[i][0]) * Math.sign(dt) < Math.abs(dt)
    )
      j += Math.sign(dt);
    return F[j];
  };
  for (let [i, f] of F.entries()) {
    const [t, , b, ...cars] = f;
    if (!b || !i) continue;
    if (goals.some((e) => Math.abs(e.t - t) < 0.04)) goalEnd = t + 2;
    if (
      Math.abs(b[0]) < 4 &&
      Math.abs(b[2]) < 4 &&
      b[1] < 110 &&
      speed(b) < 5
    ) {
      kick = t;
      owner = -1;
      continue;
    }
    if (t < goalEnd || Math.abs(b[0]) > 5150) continue;
    const near = ids
      .filter((j) => cars[j])
      .sort((a, c) => dist(cars[a], b) - dist(cars[c], b));
    const contact = touch.get(i),
      hitter = near.find((j) => team(j) === contact);
    const prevOwner = owner;
    if (contact != null) {
      owner = contact;
      ownedAt = t;
    }
    while (demos[cursor]?.t < t) cursor++;
    for (const p of near) {
      const a = cars[p],
        side = team(p),
        s = side ? -1 : 1,
        allies = near.filter((j) => team(j) == side && j !== p),
        enemies = near.filter((j) => team(j) != side),
        mate = cars[allies[0]],
        opp = cars[enemies[0]];
      if (!opp) continue;
      const gap = dist(a, b),
        other = dist(opp, b),
        x = a[0] * s,
        y = b[0] * s,
        depth = x - y,
        back = allies.every((j) => cars[j][0] * s > x),
        solo = back && depth < 0 && allies.every((j) => cars[j][0] * s > y),
        home = x < -1707,
        mg = mate ? dist(mate, b) : Infinity;
      const flag = (kind, evidence, level = 1) => {
        const key = p + kind;
        if (t - (last[key] ?? -20) < 7) return;
        last[key] = t;
        out.push({ kind, t, p, evidence, level });
      };
      const closing = (v) =>
        (b[0] - v[0]) * v[8] + (b[2] - v[2]) * v[10] > 200 * dist(v, b);
      if (
        mate &&
        t - kick < 1 &&
        mg < 620 &&
        gap < 750 &&
        gap >= mg &&
        other < 700 &&
        closing(a)
      )
        flag(
          "Kickoff",
          "Ball gaps " + round(gap) + " and " + round(mg) + " uu",
          2,
        );
      if (
        mate &&
        mg < 650 &&
        gap < 650 &&
        other < 680 &&
        gap >= mg &&
        closing(a) &&
        closing(mate)
      ) {
        if (t - kick < 2.6)
          flag(
            "Kickoff",
            "Both inside 650 uu · " +
              (t - kick).toFixed(2) +
              " s after release",
            2,
          );
        else
          flag(
            "Double commit",
            "Ball gaps " +
              round(gap) +
              " / " +
              round(mg) +
              " uu · rival " +
              round(other) +
              " uu",
            2,
          );
      }
      if (t - kick < 2.5) continue;
      if (
        contact === 1 - side &&
        prevOwner !== contact &&
        back &&
        depth > 150 &&
        x > 0 &&
        allies.length
      )
        flag(
          "Abandoned net",
          "Deepest car " + round(depth) + " uu ahead of ball · 0 covering",
          2,
        );
      if (solo && a[13] && gap < 650 && other < 550 && closing(a) && y > -3700)
        flag(
          "Challenge and commit",
          "Dodge · " +
            round(gap) +
            " uu to ball · " +
            round(5120 + y) +
            " uu to net",
          2,
        );
      if (
        home &&
        a[3] === 0 &&
        owner === 1 - side &&
        t - ownedAt < 1.5 &&
        other < 1050
      )
        flag(
          "Boost starvation",
          "0 boost · opponent " + round(other) + " uu from ball",
        );
      if (
        mate &&
        mg < 400 &&
        other < 640 &&
        depth > 550 &&
        gap > 850 &&
        allies.every((j) => j === allies[0] || cars[j][0] * s < x)
      )
        flag(
          "Second-man depth",
          round(depth) + " uu ahead · teammate " + round(mg) + " uu from ball",
        );
      if (solo && demos[cursor]?.victim === p && demos[cursor].t - t < 0.12)
        flag(
          "Demoed as last man",
          "0 covering · " + round(x + 5120) + " uu from goal line",
          2,
        );
      if (
        mate &&
        home &&
        y < -1600 &&
        dist(a, mate) < 390 &&
        gap > 900 &&
        other < 700 &&
        p > allies[0]
      )
        flag(
          "Stacked defense",
          round(dist(a, mate)) + " uu apart · ball " + round(gap) + " uu away",
        );
      if (
        mate &&
        mg < 500 &&
        depth > 0 &&
        a[8] * s < -900 &&
        a[2] * b[2] > 0 &&
        Math.abs(b[2]) > 900 &&
        Math.abs(a[2] - b[2]) < 600 &&
        gap < 2200
      )
        flag(
          "Rotated ball-side",
          "Lateral gap " +
            round(Math.abs(a[2] - b[2])) +
            " uu · returning at " +
            round(-a[8] * s) +
            " uu/s",
        );
      if (
        solo &&
        other < 400 &&
        y < 0 &&
        b[8] * s < -650 &&
        gap > 2200 &&
        gap < 3300 &&
        x > -4650
      ) {
        let next = at(i, 0.8)[2];
        if (next && (b[0] - next[0]) * s > 800)
          flag(
            "Shadow spacing",
            round(gap) +
              " uu gap · attack gained " +
              round((b[0] - next[0]) * s) +
              " uu",
          );
      }
      if (
        solo &&
        a[1] > 130 &&
        a[9] > 150 &&
        gap < 750 &&
        contact === 1 - side &&
        other < 300 &&
        !d.touches?.some(([j, c]) => c == side && j <= i && t - F[j][0] < 0.45)
      )
        flag(
          "Jumped as last man",
          "Height " + a[1] + " uu · rival touch at " + round(other) + " uu",
          2,
        );
      if (a[11] && speed(a) >= 2290) {
        const prev = at(i, -0.35)[3 + p];
        if (prev?.[11] && speed(prev) >= 2290 && prev[3] - a[3] >= 8)
          flag(
            "Boost bleed",
            round(speed(a)) +
              " uu/s · " +
              (prev[3] - a[3]) +
              " boost spent in ~0.35 s",
            0,
          );
      }
      if (
        a[3] === 100 &&
        F[i - 1][3 + p]?.[3] >= 80 &&
        F[i - 1][3 + p][3] < 100 &&
        d.pads.some(([u, v, l]) => l && Math.hypot(u - a[0], v - a[2]) < 260)
      )
        flag(
          "Boost overfill",
          F[i - 1][3 + p][3] + " → 100 boost · large pad nearby",
          0,
        );
      if (
        x < -3500 &&
        Math.abs(a[2]) > 2700 &&
        a[3] > 90 &&
        F[i - 1][3 + p]?.[3] < 70
      ) {
        let z = at(i, -2)[3 + p];
        if (z && z[0] * s > x + 1200 && Math.abs(z[2]) < 2300) {
          let pads = d.pads.filter(
            ([u, v, l]) =>
              !l &&
              u * s < z[0] * s &&
              u * s > -5120 &&
              Math.abs(v - (z[2] * (5120 + u * s)) / (5120 + z[0] * s)) < 420,
          );
          if (pads.length)
            flag(
              "Pad pathing",
              pads.length +
                " inside pad sites · " +
                Math.abs(a[2]) +
                " uu off center",
              0,
            );
        }
      }
      if (hitter !== p || gap > 450) continue;
      if (other < 450) {
        let v = at(i, 0.45)[3 + p];
        if (v && !v[12] && v[1] < 60 && speed(v) > 400 && speed(v) < speed(a)) {
          const [qx, qy, qz, qw] = v.slice(4, 8).map((n) => n / 1000),
            angle =
              (Math.acos(
                Math.min(
                  1,
                  Math.max(
                    -1,
                    (2 * (qx * qz + qw * qy) * v[8] +
                      (1 - 2 * (qx * qx + qy * qy)) * v[10]) /
                      Math.hypot(v[8], v[10]),
                  ),
                ),
              ) *
                180) /
              Math.PI;
          if (angle > 30)
            flag(
              "Momentum after a challenge",
              round(angle) +
                "° off heading · no slide · " +
                round(speed(a) - speed(v)) +
                " uu/s lost",
              0,
            );
        }
      }
      let future = at(i, 1),
        ball = future[2];
      if (!ball) continue;
      let closest = (c) =>
        Math.min(
          ...ids
            .filter((j) => team(j) == c && future[j + 3])
            .map((j) => dist(future[j + 3], ball)),
        );
      let rival = closest(1 - side),
        own = closest(side);
      if (rival + 200 < own && isFinite(own) && rival < 1300) {
        let evidence =
          "After ~1 s · rival " +
          round(rival) +
          " uu · team " +
          round(own) +
          " uu";
        if (prevOwner !== side && other > 1000 && ball[0] * s > 0)
          flag("First-touch giveaway", evidence);
        if (y < -1707 && ball[0] * s < -3300 && b[2] * ball[2] < 0)
          flag("Cleared across your goal", evidence, 2);
      }
    }
  }
  return out;
}
