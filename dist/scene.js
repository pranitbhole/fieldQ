import { matchBall, reflectionMap } from "./orb.js";
import { vehicle, groundCar } from "./vehicle.js";
import { CameraRig } from "./camera.js";
import { samplePoint, smoothed } from "./motion.js";
let rig = new CameraRig(),
  lastPaint = 0,
  lastTime = null;
const point = [0, 0, 0],
  rotation = new T.Quaternion(),
  forward = new T.Vector3();
import { profile, padTimeline, remaining, lighting } from "./arena.js";
import * as T from "./three.module.js";
const root = document.querySelector("#arena"),
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(54, 1, 0.1, 400),
  renderer = new T.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
root.prepend(renderer.domElement);
scene.background = new T.Color(0x111831);
scene.fog = new T.FogExp2(0x202e50, 0.005);
const light = new T.DirectionalLight(0xffffff, 2.2);
light.position.set(20, 55, 20);
scene.add(light, new T.HemisphereLight(0xe5ecff, 0x7796b7, 2));
function mesh(geo, color, x, y, z, parent = scene, lit = false) {
  const m = new T.Mesh(
    geo,
    color.isMaterial
      ? color
      : new (lit ? T.MeshStandardMaterial : T.MeshBasicMaterial)({ color }),
  );
  parent.add(m);
  m.position.set(x, y, z);
  return m;
}
function box(w, h, d, ...args) {
  return mesh(new T.BoxGeometry(w, h, d), ...args);
}
function texture(w, h, draw) {
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  let map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return new T.MeshBasicMaterial({ map, side: T.DoubleSide });
}
let seed = 27;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
const grass = texture(2560, 2048, (c, w, h) => {
  for (let i = 0; i < 16; i++) {
    c.fillStyle = i % 2 ? "#216859" : "#206153";
    c.fillRect(i * 160, 0, 160, h);
  }
  for (let i = 0; i < 500000; i++) {
    c.fillStyle = rand() > 0.5 ? "#befeac21" : "#011a382f";
    c.fillRect(rand() * w, rand() * h, 2, 4);
  }
  let grad = c.createLinearGradient(0, 0, w, 0);
  ["#0056eb99", "#0066ef11", "#ff88000a", "#ff732269"].forEach((v, i) =>
    grad.addColorStop([0, 0.36, 0.64, 1][i], v),
  );
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);
  c.translate(w / 2, h / 2);
  c.strokeStyle = "#d3e8e2c9";
  c.lineWidth = 9;
  c.strokeRect(-1250, -994, 2500, 1988);
  function circle(x, y, r) {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.stroke();
  }
  c.fillStyle = "#153d5066";
  circle(0, 0, 255);
  c.fill();
  circle(0, 0, 42);
  c.fillRect(-5, -990, 10, 1980);
  c.fillStyle = "#d3e8e2c9";
  c.fillRect(-4, -990, 8, 1980);
  for (let side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.strokeStyle = side < 0 ? "#469fff" : "#ff923a";
    c.lineWidth = 14;
    c.beginPath();
    c.arc(0, 0, 274, -1.5, 1.5);
    c.stroke();
    c.beginPath();
    c.roundRect(820, -598, 660, 1196, 160);
    c.stroke();
    c.fillStyle = side < 0 ? "#307cff35" : "#ff8c202b";
    c.fill();
    c.strokeStyle = "#fff9";
    c.lineWidth = 7;
    c.strokeRect(1060, -340, 250, 680);
    c.beginPath();
    c.arc(870, 0, 203, Math.PI * 0.58, Math.PI * 1.42);
    c.stroke();
    for (let y of [-1, 1]) {
      c.save();
      c.translate(1090, y * 760);
      c.rotate(-y * 0.7);
      for (let i = 0; i < 6; i++) {
        c.fillRect(i * 27 - 70, -90, 12, 180);
      }
      c.restore();
    }
    c.restore();
  }
});
const bowl = new T.Group(),
  stands = new T.Group();
scene.add(bowl, stands);
let field,
  schedule,
  padObjects = [],
  appearance;
function discard(group) {
  group.traverse((obj) => {
    obj.geometry?.dispose();
    if (obj.material !== grass) obj.material?.dispose();
  });
  group.clear();
}
function stadiumFor(d) {
  discard(bowl);
  field = profile(d);
  const { L, W, G, H, outline, cx, cz, ceiling } = field;
  const shape = new T.Shape(
    outline.map(([x, z]) => new T.Vector2(x / 100, -z / 100)),
  );
  const floor = new T.ShapeGeometry(shape),
    v = floor.attributes.position;
  for (let i = 0; i < v.count; i++)
    floor.attributes.uv.setXY(
      i,
      0.5 + (v.getX(i) * 50) / L,
      0.5 + (v.getY(i) * 50) / W,
    );
  mesh(floor, grass, 0, 0, 0, bowl).rotation.x = -Math.PI / 2;
  const block = (w, h, l, color, x, y, z) =>
    box(w / 100, h / 100, l / 100, color, x / 100, y / 100, z / 100, bowl);
  function wall(x, z, X, Z, col) {
    const w = Math.hypot(X - x, Z - z);
    if (!w) return;
    for (const [y, h, c] of [
      [135, 270, 0x141f36],
      [24, 14, col],
      [263, 17, col],
      [ceiling, 10, col],
    ]) {
      const beam = block(w, h, 36, c, (x + X) / 2, y, (z + Z) / 2);
      beam.rotation.y = -Math.atan2(Z - z, X - x);
    }
  }
  for (const s of [-1, 1]) {
    const col = colors[+(s > 0)];
    for (const a of [-1, 1]) {
      wall(0, a * W, s * (L - cx), a * W, col);
      wall(s * (L - cx), a * W, s * L, a * (W - cz), col);
      wall(s * L, a * (W - cz), s * L, a * (field.mouth ? G : 0), col);
      if (field.mouth) {
        block(52, H, 52, col, s * L, H / 2, a * G);
        block(20, H, 24, 0xffffff, s * (L - 30), H / 2, a * G);
        block(700, 20, 20, col, s * (L + 350), H, a * G);
      }
    }
    if (!field.mouth) continue;
    block(54, 54, 2 * G + 54, col, s * L, H, 0);
    block(20, 20, 2 * G, 0xffffff, s * (L - 30), H, 0);
    block(700, 12, 2 * G, 0x162239, s * (L + 350), 0, 0);
    block(
      20,
      H,
      2 * G,
      new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.25 }),
      s * (L + 700),
      H / 2,
      0,
    );
    for (let j = -9; j <= 9; j++)
      block(8, H, 6, col, s * (L + 685), H / 2, (j * G) / 9);
    for (let j = 0; j <= 6; j++)
      block(8, 6, 2 * G, col, s * (L + 685), (j * H) / 6, 0);
  }
  stands.scale.set(L / 5120, ceiling / 2044, W / 4096);
  schedule = padTimeline(d);
  appearance = null;
}
function illuminate(d, choice) {
  const style = lighting(d, choice);
  if (style === appearance) return;
  appearance = style;
  const [sky, fog, tint, power] = {
    Daylight: [0x769aca, 0x95bce8, 0xffffff, 2.5],
    Midnight: [0x0a0f29, 0x232957, 0x85aeeb, 1.65],
    Sunset: [0x723f63, 0xfa8b68, 0xffb88f, 2],
  }[style];
  scene.background.setHex(sky);
  scene.fog.color.setHex(fog);
  light.color.setHex(tint);
  light.intensity = power;
  grass.color.setHex(tint);
  stands.children.forEach((m) => m.material.color.setHex(tint));
}
const colors = ["#2583ff", "#ff751d"];
for (let s of [-1, 1]) {
  const col = colors[+(s > 0)];
  const crowd = texture(4096, 768, (c, w, h) => {
    c.fillStyle = "#101832";
    c.fillRect(0, 0, w, h);
    for (let y of [170, 385, 610]) {
      for (let j = 0; j < 14; j++)
        for (let i = 0; i < 550; i++) {
          if (i % 55 < 4) continue;
          c.fillStyle = [col, "#ffffff", "#97caff", "#544c99"][
            Math.floor(rand() * 4)
          ];
          c.globalAlpha = rand() ** 3 * 0.93;
          c.fillRect(i * 7.5, y + j * 10 + rand() * 6, 4, 5);
        }
      c.globalAlpha = 1;
      c.fillStyle = "#080f21";
      c.fillRect(0, y + 143, w, 58);
      c.fillStyle = col;
      c.shadowColor = col;
      c.shadowBlur = 16;
      c.fillRect(0, y + 144, w, 8);
      c.fillRect(0, y + 194, w, 4);
      c.shadowBlur = 0;
      c.font = "italic bold 35px Arial";
      c.fillStyle = "#eaf2ff";
      for (let i = 0; i < w; i += 340) c.fillText("fieldQ     ///", i, y + 185);
    }
    for (let i = 0; i < w; i += 255) {
      c.shadowBlur = 34;
      c.shadowColor = "#aecfff";
      c.fillStyle = "#f6ffff";
      for (let j = 0; j < 9; j++)
        for (let k = 0; k < 3; k++) c.fillRect(i + j * 11, 112 + k * 10, 9, 8);
    }
  });
  const stadium = mesh(
    new T.CylinderGeometry(
      92,
      63,
      38,
      96,
      1,
      true,
      s < 0 ? Math.PI : 0,
      Math.PI,
    ),
    crowd,
    0,
    16,
    0,
  );
  stands.add(stadium);
}
const padGroup = new T.Group();
scene.add(padGroup);
const ball = matchBall();
scene.environment = reflectionMap();
scene.environmentIntensity = 0.72;
let actors = [],
  angle = 0.46,
  dist = 49,
  pitch = 0.39,
  last;
const canvas = renderer.domElement;
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  last = e;
};
canvas.onpointermove = (e) => {
  if (!canvas.hasPointerCapture(e.pointerId)) return;
  angle += (e.clientX - last.clientX) * 0.008;
  pitch = T.MathUtils.clamp(
    pitch + (e.clientY - last.clientY) * 0.006,
    0.12,
    1.56,
  );
  last = e;
  dirty = true;
};
canvas.onwheel = (e) => {
  e.preventDefault();
  dist = T.MathUtils.clamp(dist + e.deltaY * 0.035, 12, 95);
  dirty = true;
};
let dirty = true;
new ResizeObserver(() => {
  dirty = true;
}).observe(root);
export function setup(d) {
  rig = new CameraRig();
  lastTime = null;
  for (let a of actors) {
    a.line.geometry.dispose();
    a.line.material.dispose();
    a.shadow.geometry.dispose();
    a.shadow.material.dispose();
    scene.remove(a.obj, a.line, a.shadow);
    a.tag.remove();
  }
  stadiumFor(d);
  discard(padGroup);
  padObjects.forEach(({ label }) => label.remove());
  padObjects = [];
  for (let [x, z, big] of d.pads) {
    let r = big ? 0.95 : 0.51;
    mesh(
      new T.RingGeometry(r * 0.62, r, 20),
      0xffc650,
      x / 100,
      0.06,
      z / 100,
      padGroup,
    ).rotation.x = -Math.PI / 2;
    const orb = mesh(
      new T.SphereGeometry(r * 0.42, 10, 8),
      0xffde65,
      x / 100,
      0.14,
      z / 100,
      padGroup,
    );
    const label = document.createElement("span");
    label.className = "padClock";
    label.hidden = true;
    root.append(label);
    padObjects.push({ ring: padGroup.children.at(-2), orb, label });
  }
  actors = [null, ...d.roster].map((p, i) => {
    let color = p ? colors[p.team] : "#fff",
      obj = i ? vehicle(color) : ball,
      tag = document.createElement("div");
    tag.className = "tag";
    tag.style.background = tag.style.borderColor = p?.team
      ? "#ec6818"
      : "#196ff3";
    root.append(tag);
    let shadow = mesh(
      new T.CircleGeometry(i ? 1.1 : 0.85, 24),
      new T.MeshBasicMaterial({
        color: 0x020516,
        transparent: true,
        opacity: 0.47,
      }),
      0,
      0.08,
      0,
    );
    shadow.rotation.x = -Math.PI / 2;
    let line = new T.Line(
      new T.BufferGeometry(),
      new T.LineBasicMaterial({ color, transparent: true, opacity: 0.8 }),
    );
    line.geometry.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(128 * 3), 3).setUsage(
        T.DynamicDrawUsage,
      ),
    );
    line.frustumCulled = false;
    scene.add(obj, line);
    return { obj, tag, shadow, line, p, spin: 0 };
  });
  dirty = true;
}
export function draw(
  d,
  k,
  t,
  force,
  mode,
  names,
  boost,
  trails,
  timers = true,
  lightingChoice = "Auto",
) {
  if (!dirty && !force && !rig.moving) return;
  const now = performance.now(),
    dt = T.MathUtils.clamp((now - lastPaint) / 1000, 0.001, 0.05);
  const elapsed = lastTime === null ? 0 : t - lastTime;
  const cut = lastTime === null || Math.abs(elapsed) > 0.42;
  lastTime = t;
  lastPaint = now;
  illuminate(d, lightingChoice);
  let w = root.clientWidth,
    h = root.clientHeight;
  if (!w || !h) return;
  if (dirty) {
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    dirty = false;
  }
  let f = smoothed(d.frames, k),
    next = smoothed(d.frames, k + 1) || f,
    u = (t - f[0]) / (next[0] - f[0] || 1);
  actors.forEach(({ obj, shadow, line }, i) => {
    let p = f[2 + i],
      q = next[2 + i] || p;
    obj.visible = shadow.visible = !!p;
    line.visible = !!p && trails;
    if (!p) return;
    const continuous = samplePoint(point, p, q, next[0] - f[0], u);
    obj.position.fromArray(point).multiplyScalar(0.01);
    obj.quaternion.fromArray(p, 4).normalize();
    if (continuous)
      obj.quaternion.slerp(rotation.fromArray(q, 4).normalize(), u);
    if (i) {
      forward.set(0, 0, 1).applyQuaternion(obj.quaternion);
      if (!cut && p.length >= 11)
        actors[i].spin +=
          (elapsed *
            (forward.x * p[8] + forward.y * p[9] + forward.z * p[10])) /
          32;
      groundCar(obj, actors[i].spin);
    } else obj.position.y = Math.max(0.928, obj.position.y);
    shadow.position.set(obj.position.x, 0.015, obj.position.z);
    shadow.material.opacity = 0.5 / (1 + obj.position.y * 0.18);
    if (trails) {
      const attr = line.geometry.attributes.position;
      attr.setXYZ(0, obj.position.x, obj.position.y, obj.position.z);
      let count = 1,
        prior = p;
      for (let j = k; j >= 0 && count < 128 && t - d.frames[j][0] < 1.2; j--) {
        const v = smoothed(d.frames, j)[i + 2];
        if (
          !v ||
          Math.hypot(prior[0] - v[0], prior[1] - v[1], prior[2] - v[2]) > 800 ||
          (j < k && d.frames[j + 1][0] - d.frames[j][0] > 0.22)
        )
          break;
        attr.setXYZ(
          count++,
          v[0] * 0.01,
          Math.max(0.04, v[1] * 0.01),
          v[2] * 0.01,
        );
        prior = v;
      }
      attr.needsUpdate = true;
      line.geometry.setDrawRange(0, count);
    }
  });
  rig.update(
    cam,
    actors,
    mode,
    dt,
    cut,
    { W: field.W, L: field.L, angle, pitch, dist },
    document.getElementById("cinematic").checked,
  );
  actors.forEach(({ obj, tag, p }, i) => {
    let v = obj.position.clone();
    v.y += 2.1;
    v.project(cam);
    tag.hidden = !i || !names || !obj.visible || Math.abs(v.z) > 1;
    if (!tag.hidden) {
      const caption = p.name + (boost ? " · " + f[2 + i][3] : "");
      if (tag.textContent !== caption) tag.textContent = caption;
      tag.style.left = ((v.x + 1) * w) / 2 + "px";
      tag.style.top = ((1 - v.y) * h) / 2 + "px";
    }
  });
  padObjects.forEach(({ ring, orb, label }, i) => {
    const timer = remaining(schedule[i], t);
    orb.visible = !timer;
    ring.material.color.setHex(timer ? 0x616579 : 0xffc650);
    const pos = orb.position.clone();
    pos.y += 0.75;
    pos.project(cam);
    label.hidden =
      !timers ||
      !timer ||
      Math.abs(pos.z) > 1 ||
      Math.abs(pos.x) > 1 ||
      Math.abs(pos.y) > 1;
    if (!label.hidden) {
      label.textContent = timer;
      label.style.left = ((pos.x + 1) * w) / 2 + "px";
      label.style.top = ((1 - pos.y) * h) / 2 + "px";
    }
  });
  renderer.render(scene, cam);
}
