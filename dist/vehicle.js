import * as T from "./three.module.js";
// Build one vertex-coloured chassis and one reusable wheel mesh.
function batch() {
  const points = [],
    normals = [],
    colors = [];
  function add(geo, c, x = 0, y = 0, z = 0, rz = 0, rx = 0) {
    geo.rotateZ(rz);
    geo.rotateX(rx);
    geo.translate(x, y, z);
    const a = geo.attributes.position,
      col = new T.Color(c);
    for (let i = 0; i < (geo.index?.count ?? a.count); i++) {
      const j = geo.index ? geo.index.getX(i) : i;
      points.push(a.getX(j), a.getY(j), a.getZ(j));
      normals.push(
        geo.attributes.normal.getX(j),
        geo.attributes.normal.getY(j),
        geo.attributes.normal.getZ(j),
      );
      colors.push(col.r, col.g, col.b);
    }
    geo.dispose();
  }
  function box(w, h, l, ...args) {
    add(new T.BoxGeometry(w, h, l), ...args);
  }
  function shell(rows, c) {
    const positions = [],
      indices = [],
      n = 28;
    for (const [z, width, bottom, top, shoulder] of rows) {
      for (let j = 0; j < n; j++) {
        const theta = (j * 2 * Math.PI) / n,
          x = Math.cos(theta),
          y = Math.sin(theta);
        const t = (1 + Math.sign(y) * Math.pow(Math.abs(y), 0.55)) / 2;
        const w = width + (shoulder - width) * t * t;
        positions.push(
          Math.sign(x) * Math.pow(Math.abs(x), 0.55) * w,
          bottom + t * (top - bottom),
          z,
        );
      }
    }
    for (let i = 0; i < rows.length - 1; i++)
      for (let j = 0; j < n; j++) {
        const a = i * n + j,
          b = i * n + ((j + 1) % n);
        indices.push(a, b, b + n, a, b + n, a + n);
      }
    const end = positions.length / 3 - n;
    for (let j = 1; j < n - 1; j++)
      indices.push(0, j + 1, j, end, end + j, end + j + 1);
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(positions, 3),
    );
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    add(geometry, c);
  }
  function finish() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    g.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
    return new T.Mesh(
      g,
      new T.MeshStandardMaterial({
        vertexColors: true,
        metalness: 0.47,
        roughness: 0.265,
      }),
    );
  }
  return { add, box, shell, finish };
}
const cache = new Map();
function chassis(paint) {
  const { box, shell, add, finish } = batch(),
    trim = 0x0d131d;
  // Longitudinal stations: axle coordinate, hip width, sill, crown, shoulder.
  shell(
    [
      [-1.72, 0.58, 0.005, 0.35, 0.52],
      [-1.63, 0.7, -0.025, 0.42, 0.66],
      [-1.38, 0.764, -0.05, 0.49, 0.695],
      [-1.02, 0.79, -0.05, 0.52, 0.68],
      [-0.54, 0.732, -0.05, 0.472, 0.65],
      [0.06, 0.71, -0.05, 0.429, 0.62],
      [0.64, 0.748, -0.05, 0.422, 0.64],
      [0.99, 0.79, -0.05, 0.45, 0.675],
      [1.35, 0.744, -0.03, 0.35, 0.666],
      [1.63, 0.657, 0.004, 0.243, 0.595],
      [1.74, 0.51, 0.042, 0.166, 0.45],
    ],
    paint,
  );
  shell(
    [
      [-1.32, 0.6, 0.396, 0.46, 0.51],
      [-0.93, 0.618, 0.4, 0.65, 0.49],
      [-0.62, 0.608, 0.41, 0.79, 0.459],
      [-0.34, 0.594, 0.41, 0.844, 0.456],
      [0.02, 0.603, 0.39, 0.82, 0.45],
      [0.36, 0.61, 0.38, 0.696, 0.48],
      [0.85, 0.618, 0.355, 0.404, 0.565],
    ],
    0x0c2030,
  );
  shell(
    [
      [-0.78, 0.496, 0.726, 0.754, 0.405],
      [-0.54, 0.498, 0.787, 0.842, 0.441],
      [-0.25, 0.485, 0.82, 0.872, 0.434],
      [0.08, 0.487, 0.791, 0.837, 0.43],
      [0.19, 0.484, 0.746, 0.793, 0.418],
    ],
    paint,
  );
  box(1.17, 0.094, 0.16, trim, 0, 0.014, 1.644);
  box(0.745, 0.094, 0.054, trim, 0, 0.126, 1.722);
  box(1.357, 0.141, 0.15, trim, 0, 0.014, -1.654);
  box(1.26, 0.11, 0.046, trim, 0, 0.279, -1.69);
  box(1.2, 0.032, 0.02, 0xff2413, 0, 0.312, -1.721);
  box(1.54, 0.047, 0.21, trim, 0, 0.58, -1.57, 0, 0.09);
  for (let s of [-1, 1]) {
    box(0.045, 0.16, 0.12, trim, s * 0.464, 0.506, -1.55);
    box(0.03, 0.102, 0.226, paint, s * 0.759, 0.593, -1.57);
    box(0.035, 0.382, 0.06, trim, s * 0.538, 0.603, -0.327, s * 0.355);
    box(0.032, 0.44, 0.052, paint, s * 0.525, 0.58, 0.43, s * 0.284, 0.83);
    box(0.15, 0.065, 0.127, trim, s * 0.697, 0.51, 0.444);
    box(0.291, 0.053, 0.103, 0xbff7ff, s * 0.503, 0.196, 1.598, 0, 0.19);
    box(0.286, 0.036, 0.075, 0xff1811, s * 0.482, 0.248, -1.701);
    box(0.106, 0.066, 1.28, trim, s * 0.698, -0.015, 0);
    box(0.05, 0.028, 0.91, 0x84909a, s * 0.736, 0.045, 0);
    for (let z of [-1, 1]) {
      const arch = new T.TorusGeometry(0.354, 0.048, 8, 28, Math.PI);
      arch.rotateY(Math.PI / 2);
      add(arch, paint, s * 0.758, 0.15, z * 1.04);
    }
    for (let i = 0; i < 3; i++)
      box(
        0.207,
        0.022,
        0.04,
        trim,
        s * 0.319,
        0.415 - i * 0.017,
        1.107 + i * 0.074,
        0,
        0.22,
      );
    for (let i = 0; i < 2; i++)
      box(0.023, 0.105, 0.24, trim, s * (0.13 + i * 0.122), -0.021, -1.651);
    add(
      new T.CylinderGeometry(0.088, 0.088, 0.127, 20),
      0x727d83,
      s * 0.47,
      0.043,
      -1.701,
      0,
      Math.PI / 2,
    );
    add(
      new T.CylinderGeometry(0.069, 0.069, 0.138, 20),
      0x080a10,
      s * 0.47,
      0.043,
      -1.702,
      0,
      Math.PI / 2,
    );
  }
  return finish();
}
function tire() {
  const { add, box, finish } = batch();
  for (let [r, w, c] of [
    [0.32, 0.244, 0x080a10],
    [0.225, 0.263, 0xafb8c9],
    [0.188, 0.273, 0x152036],
    [0.073, 0.283, 0xe4edff],
  ])
    add(new T.CylinderGeometry(r, r, w, 24), c, 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < 5; i++)
    box(0.28, 0.374, 0.023, 0xbac9df, 0, 0, 0, 0, (i * Math.PI) / 5);
  return finish();
}
export function vehicle(color) {
  if (!cache.has(color)) cache.set(color, chassis(color));
  if (!cache.has("wheel")) cache.set("wheel", tire());
  const g = new T.Group(),
    body = cache.get(color).clone();
  g.add(body);
  const vertices = body.geometry.attributes.position,
    unique = new Map();
  for (let i = 0; i < vertices.count; i++) {
    const v = new T.Vector3().fromBufferAttribute(vertices, i);
    unique.set(v.toArray().join(), v);
  }
  g.userData.hull = [...unique.values()];
  for (let s of [-1, 1])
    for (let z of [-1.04, 1.04]) {
      const wheel = cache.get("wheel").clone();
      wheel.position.set(s * 0.676, 0.15, z);
      g.add(wheel);
    }
  return g;
}
const up = new T.Vector3(),
  inverse = new T.Quaternion();
export function groundCar(g, spin) {
  up.set(0, 1, 0).applyQuaternion(inverse.copy(g.quaternion).invert());
  let bottom = Infinity;
  for (const v of g.userData.hull) bottom = Math.min(bottom, v.dot(up));
  const extent = 0.142 * Math.abs(up.x) + 0.32 * Math.hypot(up.y, up.z);
  for (let i = 1; i < g.children.length; i++) {
    const w = g.children[i];
    w.rotation.x = spin;
    bottom = Math.min(bottom, w.position.dot(up) - extent);
  }
  g.position.y = Math.max(g.position.y, 0.002 - bottom);
}
