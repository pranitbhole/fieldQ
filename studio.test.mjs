import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import init, {
  get_replay_frames_data_json_with_progress as parse,
} from "./dist/rl_replay_subtr_actor.js";
import { compact } from "./dist/parse.mjs";
const d = JSON.parse(fs.readFileSync("dist/sample.json"));
test("2v2 timeline, scores and boost", () => {
  assert.deepEqual(
    d.roster.map((p) => p.team),
    [0, 0, 1, 1],
  );
  assert.equal(d.events.filter((e) => e.kind === "Goal").length, 7);
  assert.equal(d.events.filter((e) => e.kind === "Demo").length, 2);
  for (const [i, f] of d.frames.entries()) {
    assert.ok(!i || f[0] > d.frames[i - 1][0]);
    for (let p of f.slice(3)) if (p) assert.ok(p[3] >= 0 && p[3] <= 100);
  }
});
await init({
  module_or_path: fs.readFileSync("dist/rl_replay_subtr_actor_bg.wasm"),
});
test("invalid data rejected", () =>
  assert.throws(() => parse(new Uint8Array(10), () => {})));
test(
  "parser integration with reference match",
  { skip: !process.env.REFERENCE_MATCH },
  () => {
    const data = compact(
      JSON.parse(
        new TextDecoder().decode(
          parse(fs.readFileSync(process.env.REFERENCE_MATCH), () => {}),
        ),
      ),
      true,
    );
    assert.deepEqual(data.roster, d.roster);
    assert.equal(data.frames.length, d.frames.length);
    assert.equal(data.events.length, d.events.length);
  },
);
import { detect, rules } from "./dist/flags.mjs";
test("repeatable review with evidence", () => {
  let flags = detect(d);
  assert.deepEqual(flags, detect(d));
  assert.equal(new Set(flags.map((e) => e.kind)).size, 13);
  assert.ok(
    flags.every((e) => rules[e.kind] && e.evidence && d.roster[e.p] && e.t > 0),
  );
});
const v = (x, z = 0, boost = 30, velocity = 0) => [
  x,
  20,
  z,
  boost,
  0,
  0,
  0,
  1000,
  velocity,
  0,
  0,
  0,
  0,
  0,
];
const check = (kind, frames, touches = [], pads = []) => {
  let flags = detect({
    roster: d.roster,
    frames: frames.map((r, i) => [i, 300 - i, ...r]),
    touches,
    pads,
    events: [],
  });
  assert.ok(
    flags.some((e) => e.kind === kind),
    kind,
  );
};
test("turnover behind both attackers", () =>
  check(
    "Abandoned net",
    [[v(200)], [v(300), v(1400), v(1600), v(350), v(900)]],
    [[1, 1]],
  ));
test("two cars converge on kickoff", () =>
  check("Kickoff", [
    [v(120)],
    [
      [0, 93, 0, 0, 0, 0, 0, 1000, 0, 0, 0, 0, 0, 0],
      v(-150, 0, 20, 900),
      v(-230, 0, 20, 950),
      v(150),
      v(320),
    ],
    [v(150), v(-100, 0, 20, 900), v(-200, 0, 20, 950), v(180), v(320)],
  ]));
test("cross-net clearance to opponent", () =>
  check(
    "Cleared across your goal",
    [
      [v(120)],
      [v(-4000, -900), v(-4020, -900), v(-2200), v(-3800, 1150), v(100)],
      [v(-3900, 1100), v(-3950, -800), v(-2400), v(-3900, 1240), v(100)],
    ],
    [[1, 0]],
  ));
test("large pad overfill", () =>
  check(
    "Boost overfill",
    [
      [v(300), v(3000, 500, 90)],
      [v(320), v(3000, 500, 100), v(0), v(120), v(200)],
    ],
    [],
    [[3000, 500, true]],
  ));
import { summarize } from "./dist/insights.js";
test("field maps, player scopes and timeline totals agree", () => {
  const result = summarize(d, "", detect(d));
  assert.equal(result.pads.length, 34);
  assert.equal(result.pickups.length, 400);
  assert.equal(
    result.shots.length,
    d.events.filter((e) => e.kind === "Shot").length,
  );
  assert.equal(result.mistakes.length, detect(d).length);
  assert.ok(
    Math.abs(result.heat.reduce((n, c) => n + c.seconds, 0) - result.seconds) <
      0.001,
  );
  assert.ok(
    Math.abs(result.timeline.reduce((n, b) => n + b.boost, 0) - result.boost) <
      0.001,
  );
  assert.equal(
    d.roster.reduce(
      (n, _, i) => n + summarize(d, String(i), []).pickups.length,
      0,
    ),
    400,
  );
});
test("alternative dimensions and pad locations follow parsed geometry", () => {
  const model = summarize(
    { ...d, bounds: [6000, 3000], pads: [[3000, -1500, true]], pickups: [] },
    "0",
    [],
  );
  assert.deepEqual([model.pads[0].x, model.pads[0].y], [75, 25]);
});
import { profile, padTimeline, remaining, lighting } from "./dist/arena.js";
test("pad playback follows availability in either direction", () => {
  const timelines = padTimeline(d);
  const first = timelines.flat().sort((a, b) => a.start - b.start)[0];
  assert.equal(first.estimated, false);
  const rows = [first];
  assert.equal(remaining(rows, first.end), "");
  assert.equal(remaining(rows, first.end - 0.25), "1s");
  assert.equal(remaining(rows, first.start - 0.001), "");
  assert.equal(
    remaining(
      padTimeline({ pads: [[0, 0, true]], pickups: [[2, 1, 0]] })[0],
      3,
    ),
    "~9s",
  );
});
test("custom profile dimensions and rule compatibility", () => {
  const custom = {
    ...d,
    gameMode: "Hoops",
    bounds: [6500, 3800],
    geometry: {
      corner_cut_x: 400,
      corner_cut_y: 600,
      goal: { Mouth: { half_width_x: 760, height_z: 810 } },
    },
  };
  const p = profile(custom);
  assert.equal(p.H, 810);
  assert.equal(p.G, 760);
  assert.deepEqual(p.outline[1], [-5900, -3800]);
  assert.deepEqual(detect(custom), []);
  assert.equal(profile(d).supported, true);
  assert.equal(lighting(d, "Auto"), "Daylight");
  assert.equal(lighting(d, "Midnight"), "Midnight");
});
import { advance, stoppages, samplePoint } from "./dist/motion.js";
import { CameraRig } from "./dist/camera.js";
import { vehicle, groundCar } from "./dist/vehicle.js";
import * as T from "./dist/three.module.js";
test("goal pauses seek to centered kickoffs and respect manual review", () => {
  const gaps = stoppages(d);
  assert.equal(gaps.length, 7);
  for (const gap of gaps) {
    const f = d.frames.find((f) => f[0] >= gap.end);
    assert.ok(Math.hypot(f[2][0], f[2][2]) < 25);
    assert.ok(advance(gap.start - 0.01, 0.02, gaps, true) >= gap.end);
    assert.equal(advance(gap.start, 1, gaps, false), gap.start + 1);
    assert.ok(advance(gap.end, 0.016, gaps, true) > gap.end);
  }
  assert.deepEqual(
    stoppages({ ...d, frames: d.frames.filter((f) => f[0] < 90) }),
    [],
  );
});
test("bounded interpolation ignores resets and long recording gaps", () => {
  const out = [],
    p = [0, 17, 0, 0, 0, 0, 0, 1, 1200, 300, 0],
    q = [50, 17, 0, 0, 0, 0, 0, 1, 1800, -500, 0];
  assert.ok(samplePoint(out, p, q, 0.033, 0.5));
  assert.ok(out[0] > 0 && out[0] < 50);
  assert.equal(out[1], 17);
  assert.equal(samplePoint(out, p, q, 5, 0.7), false);
  assert.deepEqual(out, [0, 17, 0]);
  assert.equal(samplePoint(out, p, [4500, 1, 1], 0.03, 0.5), false);
});
test("wheel and chassis vertices clear the pitch through flips and rolls", () => {
  const car = vehicle("#278aff"),
    v = new T.Vector3();
  for (let i = 0; i < 128; i++) {
    car.rotation.set(i * 0.164, i * 0.54, i * 0.12);
    car.position.y = 0;
    groundCar(car, i * 0.15);
    car.updateMatrixWorld(true);
    for (let m of car.children) {
      const a = m.geometry.attributes.position;
      for (let j = 0; j < a.count; j++)
        assert.ok(
          v.fromBufferAttribute(a, j).applyMatrix4(m.matrixWorld).y >= 0,
        );
    }
  }
});
test("rapidly retarget the camera, lose a player, resume and settle while paused", () => {
  const cam = new T.PerspectiveCamera(54, 1.8, 0.1, 400),
    rig = new CameraRig(),
    actors = d.frames[200].slice(2).map((p) => {
      const obj = new T.Group();
      obj.position.fromArray(p).multiplyScalar(0.01);
      return { obj };
    });
  const tick = (mode) =>
    rig.update(
      cam,
      actors,
      mode,
      1 / 60,
      false,
      { angle: 0.46, pitch: 0.39, dist: 49, W: 4096, L: 5120 },
      true,
    );
  for (let i = 0; i < 500; i++) {
    tick(["1", "2", "3", "4", "Director", "Tactical", "Free orbit"][i % 7]);
    assert.ok(cam.matrixWorld.elements.every(Number.isFinite));
    assert.ok(cam.position.y < 105);
  }
  actors[1].obj.visible = false;
  tick("1");
  assert.equal(rig.mode, "Director");
  actors[1].obj.visible = true;
  for (let i = 0; i < 70; i++) tick("1");
  assert.equal(rig.mode, "1");
  assert.equal(rig.moving, false);
  assert.ok(cam.position.distanceTo(actors[1].obj.position) < 10);
});
import { smoothFrame } from "./dist/motion.js";
import { matchBall } from "./dist/orb.js";
test("display filter suppresses telemetry jitter without changing a recorded impact", () => {
  const frames = d.frames.slice(984, 1012);
  const copy = JSON.stringify(frames);
  const variation = (rows) => {
    const rates = rows
      .slice(5, -5)
      .map((f, j) => (f[4][0] - rows[j + 4][4][0]) / (f[0] - rows[j + 4][0]));
    return rates.slice(1).reduce((n, r, i) => n + Math.abs(r - rates[i]), 0);
  };
  assert.ok(
    variation(frames.map((_, i) => smoothFrame(frames, i))) <
      variation(frames) * 0.45,
  );
  assert.equal(JSON.stringify(frames), copy);
  const impact = structuredClone(frames);
  impact[11][4][8] += 1500;
  assert.deepEqual(smoothFrame(impact, 11)[4], impact[11][4]);
  impact[10][4] = null;
  assert.equal(smoothFrame(impact, 10)[4], null);
});
test("armored ball has a smooth shell and independent surface and light maps", () => {
  const b = matchBall();
  assert.ok(b.geometry.attributes.position.count > 3000);
  assert.ok(b.material.bumpMap.image.data.some((v) => v > 200));
  assert.ok(b.material.emissiveMap.image.data.includes(255));
  assert.ok(b.geometry.parameters.radius <= 0.928);
});
test("camera retains its distance when the ball passes directly overhead", () => {
  const rig = new CameraRig(),
    cam = new T.PerspectiveCamera(),
    actors = [{ obj: new T.Group() }, { obj: new T.Group() }];
  for (let i = -60; i <= 60; i++) {
    actors[0].obj.position.set(i * 0.1, 4, 0);
    actors[1].obj.position.z += 0.13;
    actors[0].obj.position.z = actors[1].obj.position.z;
    const previous = rig.yaw;
    rig.update(cam, actors, "1", 1 / 60, false, {}, true);
    assert.ok(
      Math.abs(
        cam.position.distanceTo(actors[1].obj.position) - Math.hypot(8.2, 3.8),
      ) < 0.0001,
    );
    if (i > -60) assert.ok(Math.abs(previous - rig.yaw) < 0.091);
  }
});
