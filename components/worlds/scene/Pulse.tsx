import { useEffect, useRef } from "react";
import { advance, useThree } from "@react-three/fiber";
import { isWeak } from "../core/power";
import { rig } from "../core/rig";

/**
 * Draws the scene in step with the screen. Time comes from the screen's own
 * clock instead of the moment the script happens to run, so equal frames are
 * equal steps. It also counts the frames that came too late, and says so when
 * the picture is too heavy for this machine and this screen.
 */
export default function Pulse({
  active,
  onLate,
  onLost,
}: {
  active: boolean;
  /** Called with the frames per second that were reached. */
  onLate: (fps: number) => void;
  /** The graphics card let go of everything, so it has to be built again. */
  onLost: () => void;
}) {
  const canvas = useThree((state) => state.gl.domElement);
  useEffect(() => {
    canvas.addEventListener("webglcontextlost", onLost);
    return () => canvas.removeEventListener("webglcontextlost", onLost);
  }, [canvas, onLost]);
  // The scene's clock. It must never run backwards, even after the tab slept:
  // every step would then be negative and the whole picture would turn black.
  const clock = useRef(0);
  const late = useRef(onLate);
  useEffect(() => {
    late.current = onLate;
  }, [onLate]);
  useEffect(() => {
    if (!active) return;
    let frame = 0;
    let last = 0;
    /** How long the screen shows one picture, learnt before any is drawn. */
    let beat = 1000;
    let warming = 14;
    let strikes = 0;
    let gaps: number[] = [];
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const gap = now - last;
      last = now;
      if (warming) {
        if (--warming < 12 && gap > 3) beat = Math.min(beat, gap);
        return;
      }
      clock.current += Math.min(gap, 100) / 1000;
      advance(clock.current);
      // A world that is still loading says nothing about the next minutes.
      if (rig.tunnel || gap > 250) gaps = [];
      else gaps.push(gap);
      // Faster than this is not worth a softer picture. A weak device keeping
      // 60 frames on a 120 Hz screen is on time.
      const aim = Math.max(beat, isWeak() ? 12 : 6.9);
      if (gaps.length < 800 / aim) return;
      const slow = gaps.filter((each) => each > aim * 1.5).length;
      strikes = slow > gaps.length * 0.15 ? strikes + 1 : 0;
      const spent = gaps.reduce((sum, each) => sum + each, 0);
      if (strikes > 1) {
        strikes = 0;
        late.current((gaps.length / spent) * 1000);
      }
      gaps = [];
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [active]);
  return null;
}
