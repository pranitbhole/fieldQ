export function compact(d, sample = false) {
  const { players, metadata_frames: m, ball_data: b } = d.frame_data,
    id = (x) => JSON.stringify(x),
    index = (x) => players.findIndex(([k]) => id(k) == id(x)),
    start = m[0].time;
  const roster = players.map(([k], i) => {
    const a = d.meta.team_zero.find((p) => id(p.remote_id) == id(k)),
      p = a || d.meta.team_one.find((p) => id(p.remote_id) == id(k));
    return {
      name: sample
        ? ["Nova", "Zenith", "Blaze", "Vortex"][i]
        : p?.name || "Player " + (i + 1),
      team: a ? 0 : 1,
    };
  });
  const frames = [];
  for (let i = 0; i < m.length; i++) {
    let t = +(m[i].time - start).toFixed(3);
    frames.push([
      t,
      m[i].seconds_remaining,
      ...[b, ...players.map((p) => p[1])].map((p) => {
        const f = p.frames[i]?.Data,
          r = f?.rigid_body;
        if (!r) return null;
        let { x, y, z } = r.location,
          q = r.rotation;
        return [
          Math.round(y),
          Math.round(z),
          Math.round(x),
          Math.round((f.boost_amount || 0) / 2.55),
          ...[q.y, q.z, q.x, q.w].map((v) => Math.round(v * 1000)),
          ...[
            r.linear_velocity?.y,
            r.linear_velocity?.z,
            r.linear_velocity?.x,
          ].map((v) => Math.round(v || 0)),
          +!!f.boost_active,
          +!!f.powerslide_active,
          +!!f.dodge_active,
        ];
      }),
    ]);
  }
  const events = [];
  for (let e of [
    ...d.goal_events,
    ...d.demolish_infos,
    ...d.player_stat_events,
  ]) {
    let kind = e.attacker ? "Demo" : e.kind || "Goal";
    if (["Shot", "Save", "Goal", "Demo"].includes(kind))
      events.push({
        t: e.time - start,
        kind,
        p: index(e.player || e.attacker),
        origin: e.shot?.shot_touch_position
          ? [e.shot.shot_touch_position.y, e.shot.shot_touch_position.x]
          : undefined,
        victim: e.victim ? index(e.victim) : undefined,
        team: e.scoring_team_is_team_0 === false ? 1 : 0,
      });
  }
  const pads = (d.boost_pads || []).filter(
    (p) => Number.isFinite(p.position?.x) && Number.isFinite(p.position?.y),
  );
  const geometry = d.arena;
  return {
    geometry: geometry || null,
    gameMode: d.meta.game_type?.game_mode || null,
    returns: (d.boost_pad_events || [])
      .filter((e) => e.kind === "Available")
      .map((e) => [
        e.time - start,
        pads.findIndex((p) => p.pad_id === e.pad_id),
      ]),
    mapId:
      d.meta.all_headers?.find?.((pair) => pair[0] === "MapName")?.[1] || null,
    bounds: geometry ? [geometry.back_wall_y, geometry.side_wall_x] : null,
    standard: geometry
      ? Boolean(
          geometry.goal?.Mouth &&
          geometry.back_wall_y === 5120 &&
          geometry.side_wall_x === 4096 &&
          geometry.floor === "Flat",
        )
      : null,
    pickups: (d.boost_pad_events || [])
      .filter((e) => e.kind?.PickedUp)
      .map((e) => [
        e.time - start,
        index(e.player),
        pads.findIndex((p) => p.pad_id === e.pad_id),
      ]),
    frames,
    touches: d.touch_events.map((e) => [e.frame, e.team_is_team_0 ? 0 : 1]),
    roster,
    events,
    pads: pads.map((p) => [p.position.y, p.position.x, p.size == "Large"]),
  };
}
