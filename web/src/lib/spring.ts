/** A number that swings to its goal like something on a spring, so a card can be caught and thrown on
 * at any moment without a jump. It only asks for frames while it moves. */

export interface Swing {
  value: number;
  /** Per second. */
  velocity: number;
}

const STIFFNESS = 260;
const REST = 0.001;

/** One step of `dt` seconds. Small ones in between keep it exact, also after a slow frame. */
export function swing(s: Swing, to: number, damping: number, dt: number): Swing {
  let { value, velocity } = s;
  const steps = Math.max(1, Math.ceil(dt * 1000));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    velocity += (-STIFFNESS * (value - to) - damping * velocity) * h;
    value += velocity * h;
  }
  return { value, velocity };
}
export const isStill = (s: Swing, to: number) => Math.abs(s.value - to) < REST && Math.abs(s.velocity) < REST * 10;

export class Spring {
  private now: Swing;
  private frame = 0;

  constructor(
    value: number,
    private readonly show: (value: number) => void
  ) {
    this.now = { value, velocity: 0 };
  }

  get value() {
    return this.now.value;
  }

  /** Puts it somewhere, as a finger does. */
  set(value: number) {
    this.stop();
    this.now = { value, velocity: 0 };
    this.show(value);
  }

  stop() {
    cancelAnimationFrame(this.frame);
  }

  /** Lets it go. `velocity` is that of the finger, or what it had. */
  go(to: number, { damping, velocity = this.now.velocity, done }: { damping: number; velocity?: number; done?: () => void }) {
    this.stop();
    this.now = { ...this.now, velocity };
    this.run((dt) => {
      this.now = swing(this.now, to, damping, dt);
      return isStill(this.now, to);
    }, to, done);
  }

  /** Straight there in a moment, for whoever wants less movement. */
  fade(to: number, seconds: number, done?: () => void) {
    this.stop();
    const from = this.now.value;
    let passed = 0;
    this.run((dt) => {
      passed += dt;
      this.now = { value: from + (to - from) * Math.min(1, passed / seconds), velocity: 0 };
      return passed >= seconds;
    }, to, done);
  }

  private run(step: (dt: number) => boolean, to: number, done?: () => void) {
    let last = performance.now();
    const next = (at: number) => {
      // A frame may be stamped a little before now. A long pause counts as a short one.
      const dt = Math.min(0.064, Math.max(0, at - last) / 1000);
      last = at;
      const over = step(dt);
      if (over) this.now = { value: to, velocity: 0 };
      this.show(this.now.value);
      if (over) done?.();
      else this.frame = requestAnimationFrame(next);
    };
    this.frame = requestAnimationFrame(next);
  }
}
