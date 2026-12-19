import { samplePoint, smoothed } from "./motion.js";
import { profile, padTimeline, remaining, lighting } from "./arena.js";
let field, schedule;
const canvas = document.createElement("canvas"),
  ctx = canvas.getContext("2d"),
  root = document.getElementById("arena");
root.prepend(canvas);
let resize = true;
new ResizeObserver(() => (resize = true)).observe(root);
export function setup(d) {
  field = profile(d);
  schedule = padTimeline(d);
  resize = true;
  document.getElementById("cam").hidden = true;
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
  choice = "Auto",
) {
  const { L, W, G, outline } = field;
  if (!force && !resize) return;
  resize = false;
  let w = (canvas.width = root.clientWidth * 2),
    h = (canvas.height = root.clientHeight * 2),
    s = Math.min(w / (2 * L + 900), (h - 200) / (2 * W + 300));
  ctx.translate(w / 2, h / 2 + 35);
  ctx.fillStyle = "#101933";
  ctx.fillRect(-w, -h, w * 2, h * 2);
  ctx.font = "bold 25px sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#babbd4";
  ctx.fillText("Tactical view · WebGL unavailable", 0, -h / 2 + 175);
  ctx.scale(s, s);
  ctx.beginPath();
  outline.forEach(([x, z]) => ctx.lineTo(x, z));
  ctx.closePath();
  ctx.fillStyle = {
    Daylight: "#206457",
    Midnight: "#1e3854",
    Sunset: "#673849",
  }[lighting(d, choice)];
  ctx.fill();
  ctx.lineWidth = 30;
  ctx.strokeStyle = "#d9faff";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 1000, 0, 7);
  ctx.stroke();
  ctx.fillStyle = "#d9faff";
  ctx.fillRect(-10, -W, 20, W * 2);
  if (field.mouth)
    for (let i of [-1, 1]) {
      ctx.fillStyle = i < 0 ? "#2583ff" : "#ff751d";
      ctx.fillRect(i * L, -G, i * 300, G * 2);
    }
  d.pads.forEach(([x, y, big], i) => {
    const timer = remaining(schedule[i], t);
    ctx.fillStyle = timer ? "#727d95" : "#ffcf53";
    ctx.beginPath();
    ctx.arc(x, y, big ? 105 : 54, 0, 7);
    ctx.fill();
    if (timer && timers) {
      ctx.fillStyle = "white";
      ctx.font = "bold 210px sans-serif";
      ctx.fillText(timer, x, y - 115);
    }
  });
  smoothed(d.frames, k)
    .slice(2)
    .forEach((p, i) => {
      if (!p) return;
      const next = smoothed(d.frames, k + 1),
        delta = (next?.[0] ?? t) - d.frames[k][0],
        v = [];
      samplePoint(
        v,
        p,
        next?.[i + 2],
        delta,
        delta ? (t - d.frames[k][0]) / delta : 0,
      );
      p = [...v, p[3]];
      let player = d.roster[i - 1];
      ctx.fillStyle = ctx.strokeStyle = i
        ? player.team
          ? "#ff751d"
          : "#2583ff"
        : "white";
      if (trails) {
        ctx.beginPath();
        for (let j = k; j >= 0 && t - d.frames[j][0] < 1.5; j--) {
          let a = d.frames[j][i + 2];
          if (a) ctx.lineTo(a[0], a[2]);
        }
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(p[0], p[2], i ? 190 : 145, 0, 7);
      ctx.fill();
      if (names && player) {
        ctx.fillStyle = "white";
        ctx.font = "bold 260px sans-serif";
        ctx.fillText(player.name + (boost ? " " + p[3] : ""), p[0], p[2] - 300);
      }
    });
}
