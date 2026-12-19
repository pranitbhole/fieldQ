import { stoppages, advance } from "./motion.js";
let pauses = [],
  radarPoints = [];
import { profile } from "./arena.js";
import { showInsights } from "./insights.js";
import { glyph, explain } from "./patterns.js";
import { detect, rules } from "./flags.mjs";
const $ = (id) => document.getElementById(id),
  icons = () => lucide.createIcons(),
  icon = (name) => '<i data-lucide="' + name + '"></i>',
  esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;"),
  clock = (t) =>
    Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
const teams = ["#469bff", "#ff873d"];
let scene,
  d,
  t = 0,
  k = 0,
  speed = 1,
  playing = false,
  force = true,
  active,
  key,
  events,
  last = 0,
  db;
$("cinematic").checked = !globalThis.matchMedia?.(
  "(prefers-reduced-motion: reduce)",
).matches;
icons();
const req = indexedDB.open("fieldq", 1);
req.onupgradeneeded = () =>
  req.result.createObjectStore("matches", { keyPath: "id" });
req.onsuccess = () => (db = req.result);
function modal(html) {
  $("content").innerHTML = html;
  $("close").hidden = false;
  $("close").parentNode.showModal();
  icons();
}
const dialog = document.querySelector("dialog");
$("close").onclick = () => dialog.close();
function play(state) {
  playing = state;
  if (state && t >= end()) jump(0);
  $("play").innerHTML = icon(state ? "pause" : "play");
  $("play").ariaLabel = state ? "Pause" : "Play";
  icons();
}
const end = () => d.frames.at(-1)[0];
function jump(time) {
  t = Math.min(end(), Math.max(0, time));
  force = true;
}
function init(data, name, id) {
  d = data;
  pauses = stoppages(d);
  radarPoints = Array.from({ length: d.roster.length + 1 }, (_, i) => {
    let dot = document.createElement("i");
    dot.style.background = i ? teams[d.roster[i - 1].team] : "white";
    return dot;
  });
  $("map").replaceChildren(...radarPoints);
  key = id;

  active = null;
  k = 0;
  play(false);
  jump(id === "sample" ? 167.318 : 0);
  $("title").textContent = name;
  $("sample").hidden = id !== "sample";
  $("mode").textContent =
    d.roster.filter((p) => !p.team).length +
    "v" +
    d.roster.filter((p) => p.team).length +
    "  •  " +
    clock(end());
  $("mode").textContent +=
    " · " + (d.mapId || "Unknown map") + " · " + (d.gameMode || "Arena");
  const arena = profile(d);
  $("arenaInfo").textContent =
    (d.mapId || "Unknown map") +
    " · " +
    arena.L * 2 +
    " × " +
    arena.W * 2 +
    " uu · " +
    d.pads.length +
    " pads" +
    (!arena.supported
      ? " · Approximate arena. Soccar flags paused."
      : !d.geometry
        ? " · Legacy layout. Reimport for full geometry."
        : "");
  $("map").style.clipPath = arena.polygon;
  $("map").style.aspectRatio = String(arena.L / arena.W);
  $("padNote").textContent = d.pickups?.length
    ? "Dim pads are recharging. ~ marks estimated times."
    : "Pad state unavailable. Showing locations only.";
  $("seek").max = end();
  $("duration").textContent = "/ " + clock(end());
  $("ticks").innerHTML = Array.from(
    { length: 7 },
    (_, i) => "<span>" + clock((end() * i) / 6) + "</span>",
  ).join("");
  $("camera").innerHTML = [
    "Director",
    "Tactical",
    "Free orbit",
    ...d.roster.map((p) => esc(p.name)),
  ]
    .map(
      (n, i) =>
        '<option value="' + (i < 3 ? n : i - 2) + '">' + n + "</option>",
    )
    .join("");
  $("camera").onchange();
  $("players").innerHTML = d.roster
    .map(
      (p, i) =>
        '<button class=person><span class=badge style="color:' +
        teams[p.team] +
        '">' +
        icon("car-front") +
        "</span><b>" +
        esc(p.name) +
        '</b><div class=meter><span></span> ⚡<div class=bar><div style="background:' +
        teams[p.team] +
        '"></div></div></div></button>',
    )
    .join("");
  document.querySelectorAll(".person").forEach(
    (el, i) =>
      (el.onclick = () => {
        $("camera").value = i + 1;
        $("camera").onchange();
      }),
  );
  $("studio").click();
  events = [...detect(d), ...JSON.parse(localStorage.getItem(key) || "[]")];
  priority = -1;
  looping = false;
  $("who").innerHTML =
    '<option value="">All players</option>' +
    d.roster
      .map((r, i) => '<option value="' + i + '">' + esc(r.name) + "</option>")
      .join("");
  $("issue").innerHTML =
    '<option value="">All flags</option>' +
    [...Object.keys(rules), "Bookmark"]
      .map((r) => '<option value="' + r + '">' + r + "</option>")
      .join("");
  document.querySelectorAll(".person").forEach((el, i) => {
    el.style.setProperty("--team", teams[d.roster[i].team]);
    el.querySelector("b").insertAdjacentHTML(
      "beforeend",
      '<span class="velocity"></span>',
    );
    el.title = "Follow " + d.roster[i].name;
  });
  scene.setup(d);
  active = events.find((e) => e.t >= t && e.level === 2) || events[0];
  if (active && id === "sample") jump(active.t);
  if (id !== "sample") active = null;
  render();
  $("scope").innerHTML = $("who").innerHTML;
  analytics();
  $("studio").click();
  icons();
}
let priority = -1,
  looping = false,
  visible = [];
const hues = ["#67cded", "#ffbd61", "#ff687e"],
  labels = ["Minor", "Moderate", "High"];
function pick(e) {
  if (!e) return;
  play(false);
  looping = false;
  active = e;
  jump(e.t);
  render();
}
function clearFilters() {
  $("who").value = $("issue").value = "";
  priority = -1;
  active = null;
  looping = false;
}
$("who").onchange = $("issue").onchange = () => {
  active = null;
  looping = false;
  render();
};
$("earlier").onclick = () =>
  pick(
    visible
      .filter((e) => $("decision").hidden || e.evidence)
      .findLast((e) => e.t < t - 0.01) || visible.at(-1),
  );
$("later").onclick = () =>
  pick(
    visible
      .filter((e) => $("decision").hidden || e.evidence)
      .find((e) => e.t > t + 0.01) || visible[0],
  );
function render() {
  force = true;
  events.sort((a, b) => a.t - b.t);
  const player = $("who").value;
  const scoped = player === "" ? events : events.filter((e) => e.p === Number(player));
  const counts = new Map();
  for (const {kind} of scoped) counts.set(kind, (counts.get(kind) ?? 0) + 1);
  for (const option of $("issue").options) {
    if (option.value) option.textContent = option.value + " (" + (counts.get(option.value) ?? 0) + ")";
  }
  const issue = $("issue").value;
  const subset = issue ? scoped.filter((e) => e.kind === issue) : scoped;
  visible = subset.filter((e) => priority === -1 || e.level === priority);
  $("count").textContent = visible.length;
  $("summary").innerHTML = "";
  for (let j of [2, 1, 0]) {
    let btn = document.createElement("button");
    btn.style.setProperty("--tone", hues[j]);
    btn.className = priority === j ? "lit" : "";
    btn.innerHTML =
      "<b>" + subset.filter((e) => e.level === j).length + "</b>" + labels[j];
    btn.onclick = () => {
      priority = priority === j ? -1 : j;
      active = null;
      looping = false;
      render();
    };
    $("summary").append(btn);
  }
  $("earlier").disabled = $("later").disabled = !visible.length;
  $("markers").innerHTML = "";
  $("list").innerHTML = visible.length
    ? ""
    : '<p style="padding:16px">No flags match this view.</p>';
  if (!profile(d).supported && !visible.length)
    $("list").innerHTML =
      '<p style="padding:16px">Soccar flags are paused for this arena. Playback, pad tracking and match charts remain available.</p>';
  $("focus").hidden = true;
  visible.forEach((e, idx) => {
    const color = hues[e.level] || "#bc9aff",
      p = d.roster[e.p],
      row = document.createElement("button"),
      mark = document.createElement("button");
    row.className = "row" + (active === e ? " chosen" : "");
    row.innerHTML =
      '<span class=badge style="color:' +
      color +
      '">' +
      (p ? glyph(e.kind) : icon("bookmark")) +
      "</span><span>" +
      e.kind +
      "<span class=desc>" +
      (p
        ? '<span style="color:' +
          teams[p.team] +
          '">' +
          esc(p.name) +
          "</span> · " +
          labels[e.level]
        : "Personal") +
      "</span></span><time>" +
      clock(e.t) +
      "</time>";
    mark.style.cssText =
      "left:" +
      (100 * e.t) / end() +
      "%;background:" +
      color +
      ";top:" +
      (2 - (e.level ?? 1)) * 7 +
      "px";
    mark.title = clock(e.t) + " · " + e.kind + " · " + (p?.name || "");
    mark.onclick = row.onclick = () => {
      if (!e.evidence) $("studio").click();
      pick(e);
    };
    $("markers").append(mark);
    $("list").append(row);
    if (active !== e) return;
    const detail = document.createElement("div");
    detail.className = "detail";
    detail.innerHTML =
      "<div class=proof>" +
      esc(e.evidence || "Saved on this device") +
      "</div>" +
      (rules[e.kind] || "") +
      "<div class=actions><button id=watch>" +
      icon("rewind") +
      "Review</button><button id=loop>" +
      icon("repeat") +
      "Loop</button></div>";
    $("list").append(detail);
    $("watch").onclick = () => {
      looping = false;
      $("loop").classList.remove("lit");
      jump(e.t - 4);
      play(true);
    };
    $("loop").onclick = () => {
      looping = !looping;
      $("loop").classList.toggle("lit", looping);
      if (looping) {
        jump(e.t - 4);
        play(true);
      }
    };
    $("focus").innerHTML = icon("flag") + esc(p?.name || "") + " · " + e.kind;
  });
  if (!$("decision").hidden) dashboard();
  icons();
  const selected = document.querySelector(".chosen");
  if (selected)
    $("list").scrollTop = selected.offsetTop - $("list").firstChild.offsetTop;
}
function hud(f) {
  const bounds = profile(d);
  $("focus").hidden = !active || Math.abs(t - active.t) > 4;
  $("map").hidden = !$("radar").checked;
  if (!$("map").hidden)
    radarPoints.forEach((dot, i) => {
      const a = f[i + 2];
      dot.hidden = !a;
      if (!a) return;
      dot.style.left = 50 + (50 * a[0]) / bounds.L + "%";
      dot.style.top = 50 + (50 * a[2]) / bounds.W + "%";
      dot.style.outline = active?.p === i - 1 ? "2px solid white" : "none";
      dot.style.outlineOffset = "2px";
    });
  document.querySelectorAll(".person").forEach((el, i) => {
    let a = f[i + 3];
    el.classList.toggle("following", +$("camera").value === i + 1);
    el.querySelector(".velocity").textContent =
      a?.length >= 11
        ? Math.round(Math.hypot(...a.slice(8, 11))) + " uu/s"
        : "—";
  });
}
function analytics() {
  $("report").innerHTML =
    "<h2>Match breakdown</h2><table><tr><th>Player</th><th>Goals</th><th>Shots</th><th>Saves</th><th>Demos</th><th>Avg. boost</th><th>Below 10</th></tr>" +
    d.roster
      .map((p, i) => {
        let values = d.frames
          .map((f) => f[i + 3]?.[3])
          .filter((v) => v != null);
        return (
          '<tr><td style="color:' +
          teams[p.team] +
          '">' +
          esc(p.name) +
          "</td>" +
          ["Goal", "Shot", "Save", "Demo"]
            .map(
              (kind) =>
                "<td>" +
                d.events.filter((e) => e.p === i && e.kind === kind).length +
                "</td>",
            )
            .join("") +
          "<td>" +
          Math.round(values.reduce((a, b) => a + b, 0) / (values.length || 1)) +
          "</td><td>" +
          Math.round(
            (100 * values.filter((v) => v < 10).length) / (values.length || 1),
          ) +
          "%</td></tr>"
        );
      })
      .join("") +
    "</table><p>Boost figures use recorded player frames, including stoppages. Flags are rule-based estimates. Touch attribution uses the closest teammate. Distances use Unreal units (uu). Flags indicate situations worth reviewing. A later goal does not establish cause.</p>";
}
function analysisEvents() {
  return events.filter(
    (e) => e.evidence && (!$("scope").value || e.p === +$("scope").value),
  );
}
function analyze() {
  clearFilters();
  $("who").value = $("scope").value;
  const flags = analysisEvents();
  showInsights(
    d,
    $("scope").value,
    flags,
    (time, description, flag) => {
      if (flag) pick(flag);
      else {
        play(false);
        looping = false;
        active = null;
        jump(time);
        render();
        $("decision").innerHTML =
          "<h2>Match inspection</h2><p>" +
          esc(description) +
          "</p><p>Replay time " +
          clock(time) +
          '</p><button class="primary" id="backFlags">Review flags</button>';
        $("backFlags").onclick = analyze;
      }
      $("layout").scrollIntoView({ behavior: "smooth", block: "start" });
    },
    clock,
  );
  const ranked = Object.keys(rules)
    .map((kind) => flags.filter((e) => e.kind === kind))
    .filter((g) => g.length)
    .sort((a, b) => b[0].level - a[0].level || b.length - a.length);
  if (ranked.length) pick(ranked[0][0]);
  else {
    play(false);
    render();
  }
}
$("scope").onchange = analyze;
let expanded = false;
function dashboard() {
  $("patterns").hidden = !profile(d).supported;
  const flags = analysisEvents();
  const groups = Object.keys(rules)
    .map((kind) => ({ kind, items: flags.filter((e) => e.kind === kind) }))
    .sort((a, b) => b.items.length - a.items.length);
  const total = groups.filter((g) => g.items.length).length;
  $("totals").textContent =
    flags.length +
    " flags · " +
    total +
    " patterns · " +
    flags.filter((e) => e.level === 2).length +
    " high priority";
  const e = active?.evidence ? active : null;
  const panel = $("decision");
  if (!e)
    panel.innerHTML =
      "<h2>No flags to review</h2><p>Use the field map or match flow chart to explore the replay.</p>";
  else {
    const player = d.roster[e.p],
      related = groups.find((g) => g.kind === e.kind).items,
      idx = related.indexOf(e);
    const start = Math.floor(idx / 3) * 3;
    const f = d.frames.find((f) => f[0] >= e.t) || d.frames.at(-1),
      a = f[e.p + 3],
      ball = f[2];
    const metrics = [
      ["Player", esc(player.name)],
      ["Boost", a ? a[3] + " / 100" : "—"],
      [
        "Ball distance",
        a && ball
          ? Math.round(
              Math.hypot(...ball.slice(0, 3).map((n, j) => n - a[j])),
            ) + " uu"
          : "—",
      ],
    ];
    if (a?.length >= 11)
      metrics.push([
        "Car speed",
        Math.round(Math.hypot(...a.slice(8, 11))) + " uu/s",
      ]);
    const nextGoal = d.events.find(
      (g) => g.kind === "Goal" && g.t >= e.t && g.t - e.t < 8,
    );
    if (nextGoal)
      metrics.push([
        nextGoal.team === player.team ? "Scored after" : "Conceded after",
        (nextGoal.t - e.t).toFixed(1) + " s",
      ]);
    panel.innerHTML =
      '<div class="call"><b>' +
      glyph(e.kind) +
      e.kind +
      "<time>" +
      clock(e.t) +
      '</time></b><span style="color:' +
      hues[e.level] +
      '">' +
      labels[e.level] +
      "</span></div><p>" +
      explain(e.kind) +
      " <strong>" +
      rules[e.kind] +
      '</strong></p><div class="measured">' +
      esc(e.evidence) +
      "</div><dl>" +
      metrics
        .map(([l, v]) => "<div><dt>" + l + "</dt><dd>" + v + "</dd></div>")
        .join("") +
      '</dl><div class="casehead"><span>Occurrence ' +
      (idx + 1) +
      " of " +
      related.length +
      '</span><button id="reviewClip">' +
      icon("repeat") +
      'Loop clip</button></div><div id="cases"></div>';
    $("reviewClip").onclick = () => {
      $("loop").click();
      $("reviewClip").classList.toggle("lit", looping);
      $("reviewClip").lastChild.textContent = looping
        ? "Stop loop"
        : "Loop clip";
    };
    for (const item of related.slice(start, start + 3)) {
      const btn = document.createElement("button");
      btn.innerHTML =
        '<span style="color:' +
        teams[d.roster[item.p].team] +
        '">●</span>' +
        esc(d.roster[item.p].name) +
        "<time>" +
        clock(item.t) +
        "</time>";
      btn.className = item === e ? "current" : "";
      btn.onclick = () => pick(item);
      $("cases").append(btn);
    }
    if (related.length > 3) {
      for (let [dir, label] of [
        [-1, "Previous"],
        [1, "Next"],
      ]) {
        const btn = document.createElement("button");
        btn.textContent = label;
        btn.onclick = () =>
          pick(related[(idx + dir + related.length) % related.length]);
        panel.querySelector(".casehead").insertBefore(btn, $("reviewClip"));
      }
    }
  }
  $("patterns").innerHTML =
    '<div class="patternHead"><h3>Recurring patterns</h3><button id="expand">' +
    (expanded ? "Show top six" : "All 17 checks") +
    '</button></div><div id="matrix"></div>';
  if (total) {
    const top = groups[0],
      share = Math.round((100 * top.items.length) / flags.length);
    const insight = document.createElement("p");
    insight.className = "insight";
    insight.textContent =
      top.kind +
      " accounts for " +
      top.items.length +
      " of " +
      flags.length +
      " flags (" +
      share +
      "%). " +
      rules[top.kind];
    $("matrix").before(insight);
  }
  $("expand").onclick = () => {
    expanded = !expanded;
    dashboard();
    icons();
  };
  for (let { kind, items } of groups.slice(0, expanded ? 17 : 6)) {
    const btn = document.createElement("button");
    btn.disabled = !items.length;
    btn.className = kind === e?.kind ? "selected" : "";
    btn.innerHTML =
      "<span>" +
      glyph(kind) +
      "<b>" +
      kind +
      "</b><em>" +
      items.length +
      "</em></span><span>" +
      (items.length ? explain(kind) : rules[kind]) +
      "</span>";
    btn.onclick = () => {
      pick(items[0]);
      $("layout").scrollIntoView({ block: "start", behavior: "smooth" });
    };
    $("matrix").append(btn);
  }
}
let lastHud = -Infinity;
function frame(now) {
  if (playing) {
    jump(
      advance(
        t,
        Math.min(0.2, (now - last) / 1000) * speed,
        pauses,
        $("skipGoals").checked && !looping,
      ),
    );
    if (looping && active && t >= Math.min(end(), active.t + 2))
      jump(active.t - 4);
    else if (t >= end()) play(false);
  }
  last = now;
  if (force) {
    let f = d.frames;
    while (k && f[k][0] > t) k--;
    while (k + 1 < f.length && f[k + 1][0] <= t) k++;
    $("elapsed").textContent = clock(t);
    $("seek").value = t;
    $("seek").style.background =
      "linear-gradient(to right,#9875ff " + (t / end()) * 100 + "%,#3a3b47 0)";
    if (!playing || now - lastHud > 49) {
      hud(f[k]);
      lastHud = now;
    }
    const notice = $("goalNotice");
    const gap = pauses.find((g) => t >= g.goal.t && t < g.end + 0.75);
    notice.hidden = !gap;
    if (gap) {
      const scorer =
        d.roster[gap.goal.p]?.name || ["Blue", "Orange"][gap.goal.team];
      const message =
        t >= gap.end
          ? "Kickoff"
          : t < gap.start
            ? "Goal · " + scorer
            : "Kickoff in " + Math.ceil(gap.end - t) + "s";
      if (notice.textContent !== message) notice.textContent = message;
    }
    let goals = [0, 0];
    for (let e of d.events)
      if (e.kind === "Goal" && e.t <= t + 0.001) goals[e.team]++;
    let score = $("score").children;
    score[0].textContent = goals[0];
    score[1].textContent = clock(f[k][1] ?? 0);
    score[2].textContent = goals[1];
    document.querySelectorAll(".meter").forEach((el, i) => {
      let v = f[k][i + 3]?.[3];
      if (el.firstChild.textContent === String(v ?? "–")) return;
      el.firstChild.textContent = v ?? "–";
      el.lastChild.firstChild.style.width = (v || 0) + "%";
    });
  }
  scene.draw(
    d,
    k,
    t,
    force,
    $("camera").value,
    $("names").checked,
    $("boost").checked,
    $("trails").checked,
    $("timers").checked,
    $("lighting").value,
  );
  force = false;
  requestAnimationFrame(frame);
}
$("camera").onchange = () => {
  let a = $("cam");
  if (!a.querySelector("span"))
    a.insertBefore(document.createElement("span"), a.lastChild);
  a.querySelector("span").textContent =
    $("camera").selectedOptions[0].textContent;
  force = true;
};
$("play").onclick = () => play(!playing);
$("prev").onclick = () => jump(t - 5);
$("next").onclick = () => jump(t + 5);
$("speed").onclick = () => {
  let rates = [0.25, 0.5, 1, 1.5, 2];
  speed = rates[(rates.indexOf(speed) + 1) % 5];
  $("speed").textContent = speed + "×";
};
$("seek").oninput = (e) => jump(+e.target.value);
$("full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : $("viewer").requestFullscreen();
$("filter").onclick = () =>
  modal(
    "<h2>Flag guide · 17 checks</h2><p>Priority reflects the type of risk. Review each decision in context. Distances are in Unreal units (uu). Touch attribution and possession are estimated. Existing library files may need a fresh import for full telemetry.</p>" +
      Object.keys(rules)
        .map((r) => "<p><b>" + r + "</b><br>" + rules[r] + "</p>")
        .join(""),
  );
$("layers").onclick = () => ($("options").hidden = !$("options").hidden);
$("options").onchange = () => (force = true);
$("bookmark").onclick = () => {
  if (!$("decision").hidden) $("studio").click();
  clearFilters();
  let existing = events.find(
    (e) => e.kind === "Bookmark" && Math.abs(t - e.t) < 0.5,
  );
  if (existing) {
    events.splice(events.indexOf(existing), 1);
    active = null;
  } else {
    active = { t, p: -1, kind: "Bookmark" };
    events.push(active);
  }

  localStorage.setItem(
    key,
    JSON.stringify(events.filter((e) => e.kind === "Bookmark")),
  );
  render();
};
$("keys").onclick = () =>
  modal(
    "<h2>Studio controls</h2><p>Space · Play or pause<br>Left / right · Seek 5 seconds<br>Comma / period · Step one frame<br>B · Toggle bookmark<br>Drag · Orbit the camera<br>Scroll · Zoom in Director or Free orbit</p>",
  );
document.onkeydown = (e) => {
  if (dialog.open || e.target.tagName === "SELECT" || !d) return;
  let actions = {
    " ": "play",
    ArrowLeft: "prev",
    ArrowRight: "next",
    b: "bookmark",
  };
  if (actions[e.key]) {
    e.preventDefault();
    $(actions[e.key]).click();
  } else if ([".", ","].includes(e.key)) {
    play(false);
    jump(d.frames[k + (e.key === "." ? 1 : -1)]?.[0] ?? t);
  }
};
for (let tab of ["studio", "stats"])
  $(tab).onclick = () => {
    let studio = tab === "studio";
    $("studio").classList.toggle("on", studio);
    $("stats").classList.toggle("on", !studio);
    $("players").hidden = document.querySelector("aside").hidden = !studio;
    $("decision").hidden = $("patterns").hidden = $("overview").hidden = studio;
    document.body.classList.toggle("analyzing", !studio);
    $("insights").hidden = $("report").hidden = studio;
    if (!studio) analyze();
    force = true;
  };
async function sample() {
  init(await (await fetch("sample.json")).json(), "Blue vs Orange", "sample");
}
$("library").onclick = () => {
  modal(
    "<h2>Replay library</h2><p>Replays stay in this browser. Clearing site data removes them.</p><button class=row id=demo>Blue vs Orange · Sample replay</button>",
  );
  $("demo").onclick = () => {
    dialog.close();
    sample();
  };
  if (db)
    db.transaction("matches").objectStore("matches").getAll().onsuccess = (
      e,
    ) => {
      for (let item of e.target.result) {
        let btn = document.createElement("button");
        btn.className = "row";
        btn.textContent = item.name;
        btn.onclick = () => {
          dialog.close();
          init(item.data, item.name, item.id);
        };
        let del = document.createElement("button");
        del.innerHTML = icon("trash-2");
        del.title = "Remove from library";
        del.style.marginLeft = "auto";
        del.onclick = (e) => {
          e.stopPropagation();
          if (confirm("Remove this replay from your library?")) {
            db.transaction("matches", "readwrite")
              .objectStore("matches")
              .delete(item.id);
            localStorage.removeItem(item.id);
            btn.remove();
          }
        };
        btn.append(del);
        $("content").append(btn);
        icons();
      }
    };
};
$("upload").onclick = () => $("file").click();
$("file").onchange = async (e) => {
  let file = e.target.files[0];
  if (!file) return;
  e.target.value = "";
  if (!/\.replay$/i.test(file.name) || file.size > 15000000)
    return modal("<p>Choose a Rocket League .replay file up to 15 MB.</p>");
  play(false);
  modal("<h2>Reading replay…</h2><p>Processing match data on this device.</p>");
  let worker = new Worker("worker.js", { type: "module" }),
    buf = await file.arrayBuffer(),
    id = Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", buf)),
    ).join("-"),
    name = file.name.slice(0, -7);
  let cancel = () => worker.terminate();
  dialog.addEventListener("close", cancel, { once: true });
  worker.onmessage = worker.onerror = ({ data }) => {
    cancel();
    if (!data?.frames?.length || !data.roster.length)
      return modal(
        "<p>Could not decode this match. Try another standard Soccar .replay file.</p>",
      );
    dialog.close();
    init(data, name, id);
    if (db)
      db
        .transaction("matches", "readwrite")
        .objectStore("matches")
        .put({ id, name, data }).onerror = () =>
        modal("<p>This replay is open but could not be saved locally.</p>");
  };
  worker.postMessage(buf, [buf]);
};
try {
  scene = await import("./scene.js");
} catch {
  scene = await import("./flat.js");
}
await sample();
requestAnimationFrame(frame);
