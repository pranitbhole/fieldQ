import * as T from "./three.module.js";
// Bake the plating in sphere space so the seams line up as the ball rolls.
export function matchBall() {
  const w = 1536,
    h = w / 2,
    base = new Uint8Array(w * h * 4),
    height = new Uint8Array(w * h),
    lamp = new Uint8Array(w * h);
  const palette = [
    [45, 45, 42],
    [85, 79, 66],
    [192, 183, 154],
    [229, 217, 181],
    [26, 28, 29],
    [135, 131, 112],
    [255, 119, 26],
    [255, 239, 171],
  ];
  for (let j = 0; j < h; j++) {
    const lat = ((j + 0.5) * Math.PI) / h,
      y = Math.abs(Math.cos(lat)),
      rad = Math.sin(lat);
    for (let i = 0; i < w; i++) {
      const lon = ((i + 0.5) * 2 * Math.PI) / w,
        x = Math.abs(rad * Math.cos(lon)),
        z = Math.abs(rad * Math.sin(lon));
      const m = Math.max(x, y, z),
        u = (m === x ? z : x) / m,
        v = (m === y ? z : y) / m;
      const a = Math.max(u, v),
        b = Math.min(u, v),
        r = Math.sqrt(a * a + b * b);
      // Staggered hexagonal weave under the floating panels.
      const hx = a * 23,
        hy = b * 23,
        py = hy - Math.round(hy / 1.732) * 1.732,
        px = hx - Math.round(hx);
      const edge = Math.min(
        Math.max(Math.abs(px), Math.abs(px) * 0.5 + Math.abs(py) * 0.866),
        Math.max(
          0.5 - Math.abs(px),
          (0.5 - Math.abs(px)) * 0.5 + (0.866 - Math.abs(py)) * 0.866,
        ),
      );
      let c = edge > 0.427 ? 1 : 0,
        l = edge > 0.427 ? 46 : 24;
      const plate = Math.min(
        0.91 - a,
        0.76 - r,
        b - 0.142,
        0.26 - Math.abs(r - 0.545),
        1.025 - a - b,
      );
      if (plate > -0.019) {
        c = plate < 0 ? 4 : plate < 0.025 ? 3 : plate < 0.044 ? 5 : 2;
        l = plate < 0 ? 35 : plate < 0.025 ? 200 : 156;
      }
      if (a > 0.935 && b < 0.62) {
        c = a > 0.981 ? 4 : a > 0.958 ? 3 : 5;
        l = a > 0.981 ? 10 : 115;
      }
      if (b < 0.119 - 0.035 * a && a < 0.624) {
        c = b > 0.095 - 0.035 * a || a > 0.598 ? 4 : 5;
        l = c === 4 ? 63 : 165;
        if (
          a > 0.255 &&
          a < 0.556 &&
          b < 0.063 &&
          ((a - 0.255) * 17) % 1 < 0.72
        ) {
          c = 3;
          l = 225;
        }
      }
      if (r < 0.248) {
        c =
          r > 0.226
            ? 3
            : r > 0.204
              ? 4
              : r > 0.16
                ? 5
                : r > 0.12
                  ? 4
                  : r > 0.096
                    ? 6
                    : 7;
        l = r > 0.204 ? 174 : r > 0.16 ? 198 : 117;
      }
      if (Math.hypot(a - 0.198, b - 0.076) < 0.021) c = 6;
      const k = j * w + i,
        P = palette[c];
      base[4 * k] = P[0];
      base[4 * k + 1] = P[1];
      base[4 * k + 2] = P[2];
      base[4 * k + 3] = 255;
      height[k] = l;
      lamp[k] = c === 7 ? 255 : c === 6 ? 127 : 0;
    }
  }
  function tex(data, format) {
    const map = new T.DataTexture(data, w, h, format);
    map.wrapS = T.RepeatWrapping;
    map.generateMipmaps = true;
    map.minFilter = T.LinearMipmapLinearFilter;
    map.magFilter = T.LinearFilter;
    map.needsUpdate = true;
    return map;
  }
  const cloth = tex(base, T.RGBAFormat);
  cloth.colorSpace = T.SRGBColorSpace;
  const glow = tex(lamp, T.RedFormat);
  // Red-channel mask drives a warm emissive core.
  const material = new T.MeshStandardMaterial({
    map: cloth,
    bumpMap: tex(height, T.RedFormat),
    bumpScale: 0.012,
    metalness: 0.42,
    roughness: 0.37,
    emissive: 0xff7a1a,
    emissiveIntensity: 2.4,
    emissiveMap: glow,
  });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      "totalEmissiveRadiance *= texture2D(emissiveMap, vEmissiveMapUv).r;",
    );
  };
  return new T.Mesh(new T.SphereGeometry(0.9275, 80, 48), material);
}
export function reflectionMap() {
  const w = 256,
    h = 128,
    data = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const k = (j * w + i) * 4,
        f = j / h,
        strip =
          (j > 68 && j < 74 && i % 64 < 53) ||
          (j > 92 && j < 98 && i % 90 < 62);
      const light = strip ? 255 : f < 0.5 ? 25 : 42 + 100 * (f - 0.5);
      data[k] = light * 0.83;
      data[k + 1] = light * 0.93;
      data[k + 2] = Math.min(255, light * 1.2);
      data[k + 3] = 255;
    }
  const t = new T.DataTexture(data, w, h);
  t.mapping = T.EquirectangularReflectionMapping;
  t.needsUpdate = true;
  return t;
}
