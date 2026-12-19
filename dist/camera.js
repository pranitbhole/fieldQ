import { Vector3 } from "./three.module.js";
// One rig, retargeted from the displayed pose even midway through a blend.
export class CameraRig {
  constructor() {
    this.position = new Vector3();
    this.aim = new Vector3();
    this.source = new Vector3();
    this.startAim = new Vector3();
    this.direction = new Vector3();
    this.eye = new Vector3();
    this.target = new Vector3();
    this.mode = null;
    this.progress = 1;
    this.moving = false;
  }
  update(cam, actors, mode, dt, cut, orbit, cinematic) {
    const ball = actors[0].obj,
      car = actors[+mode]?.obj;
    const player = car?.visible && +mode > 0;
    const view = player ? mode : +mode > 0 ? "Director" : mode;
    const changed = this.mode !== view;
    const snap = cut || this.mode === null || !cinematic;
    this.turning = false;
    if (changed) {
      this.interrupted = this.progress < 1;
      this.source.copy(this.position);
      this.startAim.copy(this.aim);
      this.mode = view;
      this.progress = snap ? 1 : 0;
    }
    const eye = this.eye,
      target = this.target;
    if (view === "Tactical") {
      eye.set(
        0,
        Math.max(orbit.W * 0.023, (orbit.L * 0.023) / cam.aspect),
        0.01,
      );
      target.set(0, 0, 0);
    } else if (player) {
      const v = car.position;
      this.direction
        .set(0, 0, 1)
        .applyQuaternion(car.quaternion)
        .setY(0)
        .normalize();
      const dx = ball.position.x - v.x,
        dz = ball.position.z - v.z,
        r = Math.hypot(dx, dz);
      // Keep the last stable azimuth when the ball is directly overhead.
      const desired =
        ball.visible && r > 1.5
          ? Math.atan2(dx, dz)
          : Math.atan2(this.direction.x, this.direction.z);
      if (changed || snap) this.yaw = desired;
      else if (!ball.visible || r > 1.5) {
        const error = Math.atan2(
          Math.sin(desired - this.yaw),
          Math.cos(desired - this.yaw),
        );
        this.yaw += Math.max(
          -dt * 5.4,
          Math.min(dt * 5.4, error * (1 - Math.exp(-dt * 15))),
        );
        this.turning = Math.abs(error) > 0.001;
      } else this.turning = false;
      this.direction.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));

      if (this.direction.lengthSq() < 0.01) this.direction.set(1, 0, 0);
      eye.copy(v).addScaledVector(this.direction, -8.2);
      eye.y += 3.8;
      target.copy(v).addScaledVector(this.direction, Math.min(8, r * 0.45));
      target.y += ball.visible
        ? Math.max(-2, Math.min(4, (ball.position.y - v.y) * 0.4))
        : 0;
    } else {
      if (view === "Director" && ball.visible) {
        target.copy(ball.position).multiplyScalar(0.76);
        target.y *= 0.45;
      } else target.set(0, 0, 0);
      const { angle, pitch, dist } = orbit,
        r = dist * Math.max(1, 1.29 / cam.aspect);
      eye
        .set(
          -Math.cos(angle) * r * Math.cos(pitch),
          r * Math.sin(pitch),
          Math.sin(angle) * r * Math.cos(pitch),
        )
        .add(target);
    }
    if (snap) this.progress = 1;
    if (this.progress < 1) {
      this.progress = Math.min(1, this.progress + dt / 0.45);
      const u = this.progress,
        s = this.interrupted ? 1 - (1 - u) ** 2 : u * u * (3 - 2 * u);
      this.position.lerpVectors(this.source, eye, s);
      if (!this.interrupted)
        this.position.y +=
          Math.min(6, this.source.distanceTo(eye) * 0.09) * 4 * u * (1 - u);
      this.aim.lerpVectors(this.startAim, target, s);
    } else {
      const alpha = snap || player ? 1 : 1 - Math.exp(-dt * 14);
      this.position.lerp(eye, alpha);
      this.aim.lerp(target, alpha);
    }
    this.moving =
      this.turning ||
      this.progress < 1 ||
      this.position.distanceToSquared(eye) +
        this.aim.distanceToSquared(target) >
        0.00001;
    if (!this.moving) {
      this.position.copy(eye);
      this.aim.copy(target);
    }
    cam.position.copy(this.position);
    cam.lookAt(this.aim);
    cam.updateMatrixWorld();
  }
}
