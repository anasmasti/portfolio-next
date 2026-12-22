import { useEffect, useRef, type RefObject } from "react";
import gsap from "gsap";
import { worlds, type World } from "../../../lib/catalog/world";
import { rig } from "../core/rig";
import { rooms, type Exhibit } from "../model/rooms";
import type { Near } from "../scene/Explorer";
import type { Stage } from "../scene/WorldsCanvas";

const controls: Record<string, string> = {
  KeyW: "up",
  ArrowUp: "up",
  KeyS: "down",
  ArrowDown: "down",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
  ShiftLeft: "run",
  ShiftRight: "run",
};
/** Pixels of wheel it takes to fall into a hole, or to climb out of a world. */
const deep = 1900;
const high = 1500;
const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement && !!target.closest("input, textarea");

type Finger = { x: number; y: number; far: number; stick: boolean };

/** Where the visitor is, and what is being looked at. */
type Here = {
  stage: Stage;
  world: World | null;
  place: string | null;
  focus: Exhibit | null;
  near: Near;
  /** Nothing to steer when the worlds could not be drawn. */
  off: boolean;
};
/** Moments the input shares with the rest of the visit. */
type Shared = {
  rootRef: RefObject<HTMLElement | null>;
  thumbRef: RefObject<HTMLDivElement | null>;
  busyRef: RefObject<boolean>;
  rideRef: RefObject<gsap.core.Tween | null>;
  /** How far the wheel has gone, in front of the holes or out of a world. */
  depthRef: RefObject<number>;
  /** Whether the pointer is on the wormhole in the sky. */
  skyRef: RefObject<boolean>;
  /** The village, and the exhibit inside a room, a guided walk last went to. */
  tourRef: RefObject<number>;
  roundRef: RefObject<number>;
};
/** What the input can ask for. */
type Acts = {
  go: (to: Stage) => void;
  point: (to: World) => void;
  visit: (village: number) => void;
  operate: () => void;
  close: () => void;
  leave: () => void;
  lock: () => void;
  dressUp: () => void;
  setClimbing: (climbing: boolean) => void;
  setMoved: (moved: boolean) => void;
};

/**
 * Wheel, mouse, thumbs and keys. One meaning everywhere: forward goes deeper,
 * back comes out again.
 */
export function useControls(
  { stage, world, place, focus, near, off }: Here,
  {
    rootRef,
    thumbRef,
    busyRef,
    rideRef,
    depthRef,
    skyRef,
    tourRef,
    roundRef,
  }: Shared,
  acts: Acts
) {
  /** Fingers on the glass. Kept across renders, or a thumb held while the
   * listeners are rebuilt would never be let go and the visitor would run on. */
  const held = useRef(new Map<number, Finger>());
  const { go, point, visit, operate, close, leave, lock, dressUp } = acts;
  const { setClimbing, setMoved } = acts;

  useEffect(() => {
    const el = rootRef.current;
    if (!el || off) return;
    let pulled = 0;
    let lastWheel = 0;
    let lastStep = 0;
    let sink: gsap.core.Tween | undefined;

    const dive = (amount: number) => {
      if (!rig.aim) point("anas");
      depthRef.current = Math.max(0, depthRef.current + amount / deep);
      if (depthRef.current >= 1) return go(rig.aim > 0 ? "muzvn00" : "anas");
      // It stays where it is left, so a half dive can be thought over.
      gsap.killTweensOf(rig, "dive");
      rig.sink = depthRef.current * 0.62;
    };
    const climb = (amount: number) => {
      depthRef.current = Math.max(0, depthRef.current + amount / high);
      rig.byRift = false;
      rig.goal = null;
      setClimbing(depthRef.current > 0.08);
      if (depthRef.current >= 1) return go("gate");
      // Only the lift: the arrival may still be bringing the camera down.
      gsap.killTweensOf(rig, "lift");
      gsap.to(rig, { lift: depthRef.current, duration: 0.6 });
      sink?.kill();
      sink = gsap.delayedCall(1.1, () => {
        depthRef.current = 0;
        setClimbing(false);
        if (!busyRef.current)
          gsap.to(rig, { lift: 0, duration: 1.3, ease: "power2.inOut" });
      });
    };
    const wheel = (event: WheelEvent) => {
      if (event.target instanceof Element)
        if (event.target.closest(".worlds-panel, .worlds-remote")) return;
      event.preventDefault();
      // Firefox reports lines, everyone else pixels.
      const delta = event.deltaY * (event.deltaMode ? 30 : 1);
      if (rig.tunnel) {
        rig.pull = Math.min(1, rig.pull + Math.abs(delta) / 500);
        rideRef.current?.timeScale(1 + rig.pull * 2.5);
        return;
      }
      if (busyRef.current) return;
      if (stage === "gate") return dive(delta);
      const now = performance.now();
      if (now - lastWheel > 220) pulled = 0;
      lastWheel = now;
      pulled += delta;
      if (delta < 0 && !focus && !place) return climb(-delta);
      if (depthRef.current > 0) return climb(-delta);
      // One gesture moves one place, trackpad momentum included.
      const far = pulled < 0 ? 240 : 40;
      if (Math.abs(pulled) < far || now - lastStep < 900) return;
      lastStep = now;
      const back = pulled < 0;
      pulled = 0;
      if (focus) {
        if (back) close();
      } else if (place) {
        if (back) return leave();
        const exhibits = rooms[place].exhibits.filter(({ sign }) => !sign);
        roundRef.current = (roundRef.current + 1) % exhibits.length;
        const next = exhibits[roundRef.current];
        rig.goal = next.stand;
        rig.goalYaw = -next.yaw;
        rig.looked = 99;
      } else if (skyRef.current) go("gate");
      else visit(tourRef.current + 1);
    };

    const aimAt = (x: number, y: number) => {
      const { width, height } = el.getBoundingClientRect();
      rig.pointer.set((x / width) * 2 - 1, 1 - (y / height) * 2);
      if (stage === "gate")
        point(
          (width < height ? y / height : x / width) < 0.5 ? "anas" : "muzvn00"
        );
    };
    /** The hole under the pointer, with the bright ring around it. */
    const holeAt = ({ clientX: x, clientY: y }: PointerEvent) => {
      const { clientWidth: w, clientHeight: h } = el;
      const reach = w < h ? h * 0.13 : h * 0.21;
      const index = rig.holes.findIndex(
        (hole) => Math.hypot(hole.x - x, hole.y - y) < reach
      );
      return worlds[index];
    };
    const turn = (dx: number, dy: number, speed: number) => {
      rig.yaw += dx * speed;
      rig.pitch = Math.min(0.95, Math.max(-0.62, rig.pitch + dy * speed * 0.8));
      rig.looked = 0;
    };
    const fingers = held.current;
    const release = () => {
      rig.stick.set(0, 0);
      if (thumbRef.current) thumbRef.current.style.opacity = "0";
    };
    // An open panel takes the thumb: whoever was walking stops.
    if (focus)
      for (const [id, finger] of fingers)
        if (finger.stick) {
          fingers.delete(id);
          release();
        }
    const scene = (event: Event) => event.target instanceof HTMLCanvasElement;
    const down = (event: PointerEvent) => {
      if (!scene(event) || event.button > 0) return;
      // The click that closes the menu does nothing else.
      if (document.querySelector(":popover-open")) return;
      const { clientX: x, clientY: y, pointerType } = event;
      const stick =
        pointerType !== "mouse" &&
        !!world &&
        !focus &&
        x < el.clientWidth / 2 &&
        ![...fingers.values()].some((finger) => finger.stick);
      fingers.set(event.pointerId, { x, y, far: 0, stick });
      if (pointerType !== "mouse") {
        el.setPointerCapture(event.pointerId);
        aimAt(x, y);
      }
      if (stick && thumbRef.current)
        Object.assign(thumbRef.current.style, {
          opacity: "1",
          transform: `translate(${x}px, ${y}px)`,
        });
    };
    const move = (event: PointerEvent) => {
      if (document.pointerLockElement === el) {
        rig.pointer.set(0, 0);
        if (!busyRef.current && !focus)
          turn(event.movementX, event.movementY, 0.0022);
        return;
      }
      const { clientX: x, clientY: y } = event;
      if (event.pointerType === "mouse") {
        aimAt(x, y);
        if (stage === "gate")
          el.toggleAttribute("data-over", scene(event) && !!holeAt(event));
      }
      const finger = fingers.get(event.pointerId);
      if (!finger) return;
      const dx = x - finger.x;
      const dy = y - finger.y;
      if (finger.stick) {
        const reach = Math.max(52, Math.hypot(dx, dy));
        rig.stick.set(dx / reach, -dy / reach);
        if (Math.hypot(dx, dy) > 8) setMoved(true);
        const knob = thumbRef.current?.firstElementChild as HTMLElement | null;
        if (knob)
          knob.style.transform = `translate(${(dx / reach) * 52}px, ${(dy / reach) * 52}px)`;
        return;
      }
      finger.x = x;
      finger.y = y;
      finger.far += Math.hypot(dx, dy);
      if (stage === "gate") {
        if (event.pointerType !== "mouse") {
          aimAt(x, y);
          if (!busyRef.current) dive(-dy * 3.4);
        }
      } else if (focus?.id === "look") rig.facing += dx * 0.01;
      else if (!focus && !busyRef.current)
        turn(dx, dy, event.pointerType === "mouse" ? 0.004 : 0.0062);
    };
    const up = (event: PointerEvent) => {
      const finger = fingers.get(event.pointerId);
      fingers.delete(event.pointerId);
      if (!finger) return;
      if (finger.stick) return release();
      const tap = finger.far < 8 && event.type === "pointerup";
      if (tap && !world && !busyRef.current) {
        const to = holeAt(event);
        if (to) {
          point(to);
          go(to);
        }
      }
      if (tap && world && !busyRef.current) {
        if (focus) close();
        else if (skyRef.current && !place) go("gate");
        else if (event.pointerType === "mouse" && !document.pointerLockElement)
          lock();
      }
      if (event.pointerType !== "mouse") rig.pointer.set(9, 9);
    };
    const press = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.code === "Escape" && world) {
        if (focus) close();
        else if (place) leave();
        else go("gate");
        return;
      }
      if (typing(event.target)) return;
      const control = controls[event.code];
      if (stage === "gate") {
        if (control === "left") point("anas");
        if (control === "right") point("muzvn00");
        return;
      }
      if (event.code === "KeyE" && !event.repeat) {
        if (focus) close();
        else if (skyRef.current && !near && !place) go("gate");
        else operate();
      }
      if (event.code === "KeyC" && !event.repeat) {
        if (focus?.id === "look") close();
        else if (!focus) dressUp();
      }
      if (!control || focus) return;
      event.preventDefault();
      rig.keys.add(control);
      if (control !== "run") setMoved(true);
    };
    const lift = (event: KeyboardEvent) =>
      rig.keys.delete(controls[event.code]);
    const drop = () => rig.keys.clear();

    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    window.addEventListener("keydown", press);
    window.addEventListener("keyup", lift);
    window.addEventListener("blur", drop);
    return () => {
      el.removeAttribute("data-over");
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      window.removeEventListener("keydown", press);
      window.removeEventListener("keyup", lift);
      window.removeEventListener("blur", drop);
    };
  }, [
    stage,
    world,
    place,
    focus,
    near,
    off,
    go,
    point,
    visit,
    operate,
    close,
    leave,
    lock,
    dressUp,
    setClimbing,
    setMoved,
    rootRef,
    thumbRef,
    busyRef,
    rideRef,
    depthRef,
    skyRef,
    tourRef,
    roundRef,
  ]);
}
