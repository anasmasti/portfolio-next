import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { setMuted } from "../../audio/synth";
import type { Stage } from "../scene/WorldsCanvas";
import { follow, hold, settle, silence, wake } from "../core/ambience";

const memory = "portfolio-sound";

/**
 * The switch for the sound, and its link to the scene. Sound starts with the
 * first click or key, unless it was turned off on an earlier visit.
 */
export default function Sound({
  stage,
  place,
  hushed,
  awake,
  hidden,
}: {
  stage: Stage;
  place: string | null;
  /** The television is talking. */
  hushed: boolean;
  awake: boolean;
  hidden: boolean;
}) {
  const [on, setOn] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  const turn = useCallback((next: boolean) => {
    if (next) wake();
    setMuted(!next);
    setOn(next);
    try {
      localStorage.setItem(memory, next ? "on" : "off");
    } catch {
      // Private windows may refuse; the choice then lasts for this visit.
    }
  }, []);

  useEffect(() => {
    let off = false;
    try {
      off = localStorage.getItem(memory) === "off";
    } catch {}
    const stop = () => {
      window.removeEventListener("pointerup", first);
      window.removeEventListener("keydown", first);
    };
    const first = (event: Event) => {
      const code = event instanceof KeyboardEvent && event.code;
      // Browsers do not count Escape as permission to play.
      if (code === "Escape") return;
      // Whoever takes the short way did not come for the sound.
      if ((event.target as Element).closest?.(".menu")) return;
      stop();
      if (code !== "KeyM" && !button.current?.contains(event.target as Node))
        turn(true);
    };
    if (!off) {
      window.addEventListener("pointerup", first);
      window.addEventListener("keydown", first);
    }
    gsap.ticker.add(follow);
    return () => {
      stop();
      gsap.ticker.remove(follow);
      silence();
      setMuted(false);
    };
  }, [turn]);
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.code !== "KeyM" || event.repeat) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if ((event.target as Element).closest?.("input, textarea")) return;
      turn(!on);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [on, turn]);
  useEffect(() => {
    if (on) settle(stage, place, hushed);
  }, [on, stage, place, hushed]);
  useEffect(() => hold(!awake), [awake]);

  return (
    <button
      ref={button}
      className="worlds-sound"
      aria-pressed={on}
      onClick={() => turn(!on)}
      hidden={hidden}
    >
      Sound {on ? "on" : "off"}
    </button>
  );
}
