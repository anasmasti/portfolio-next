"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { flushSync } from "react-dom";
import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { FiUser } from "react-icons/fi";
import { videos as featured } from "../../lib/catalog/videos";
import type { World } from "../../lib/catalog/world";
import type { MediumPost } from "../../lib/feeds/medium";
import type { GameplayVideo } from "../../lib/feeds/youtube";
import { useFeed } from "../feeds/useFeed";
import SceneBoundary from "../galaxy/SceneBoundary";
import { useWorld } from "../shell/WorldProvider";
import type { Near } from "./Explorer";
import MiniMap from "./MiniMap";
import { plain, recallLook, rememberLook, type Look } from "./look";
import Name from "./Name";
import Panel from "./Panel";
import { placePlayer, rig } from "./rig";
import { arrival, doors, phone, rooms, type Door, type Exhibit } from "./rooms";
import type { Act } from "./script";
import { cue } from "./ambience";
import { hidden, recall, remember, secrets, type Secret } from "./secrets";
import Sound from "./Sound";
import Talk from "./Talk";
import { heightAt } from "./terrain";
import { openSide, villages, worldName } from "./villages";
import Wardrobe from "./Wardrobe";
import { fetchRoom } from "./Baked";
import type { Stage } from "./WorldsCanvas";

const WorldsCanvas = dynamic(() => import("./WorldsCanvas"), { ssr: false });
const both = ["anas", "muzvn00"] as const;
const roles: Record<World, string> = {
  anas: "Full-stack JavaScript engineer",
  muzvn00: "Gamer, after hours",
};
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
const none: MediumPost[] = [];

/** How many are found where this one was, and what is left elsewhere. */
function tally(found: Secret[], world: World) {
  const here = hidden.filter((secret) => secrets[secret].world === world);
  const got = here.filter((secret) => found.includes(secret)).length;
  if (got < here.length)
    return `${got} of ${here.length} hidden in ${worldName[world]}`;
  if (found.length < hidden.length)
    return `All ${here.length} found here. The other world still hides ${hidden.length - found.length}`;
  return "That was the last one. Write “wisteria” in a letter to Anas and he will know";
}

/** Every place in both worlds as a plain page, for when the worlds cannot be drawn. */
const Pages = () => (
  <ul>
    {both.flatMap((id) =>
      villages[id].map(({ name, href }) => (
        <li key={href}>
          <Link href={href}>
            {name}
            {id === "muzvn00" && ", Muzvn00"}
          </Link>
        </li>
      ))
    )}
  </ul>
);

type Finger = { x: number; y: number; far: number; stick: boolean };

export default function Worlds() {
  const { reduced } = useWorld();
  const [stage, setStage] = useState<Stage>("gate");
  const [route, setRoute] = useState<[Stage, Stage]>(["gate", "gate"]);
  const [aim, setAim] = useState<World | null>(null);
  const [place, setPlace] = useState<string | null>(null);
  const [near, setNear] = useState<Near>(null);
  const [focus, setFocus] = useState<Exhibit | null>(null);
  const [talk, setTalk] = useState(-1);
  const [area, setArea] = useState(-1);
  const [skyAimed, setSkyAimed] = useState(false);
  const [climbing, setClimbing] = useState(false);
  const [moved, setMoved] = useState(false);
  const [sent, setSent] = useState(0);
  const [found, setFound] = useState<Secret[]>([]);
  const [look, setLook] = useState<Look>(plain);
  /** The hidden place that was found a moment ago. */
  const [news, setNews] = useState<Secret | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [touch, setTouch] = useState(false);
  const [letters, setLetters] = useState("W A S D");
  const [opening, setOpening] = useState(false);
  const [failed, setFailed] = useState(false);
  const [awake, setAwake] = useState(true);
  /** The first moment of a visit, before and while the names appear. */
  const [dawn, setDawn] = useState<"wait" | "rise" | null>("wait");
  const root = useRef<HTMLElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLDivElement>(null);
  /** Fingers on the glass. Kept across renders, or a thumb held while the
   * listeners are rebuilt would never be let go and the visitor would run on. */
  const held = useRef(new Map<number, Finger>());
  /** True while a transition owns the camera. */
  const busy = useRef(true);
  /** The village a guided walk was last sent to. */
  const tour = useRef(-1);
  /** The exhibit a guided walk was last sent to, inside a room. */
  const round = useRef(-1);
  /** The door one came in by, which is also the way out. */
  const cameBy = useRef<Door | null>(null);
  const sky = useRef(false);
  /** The shortest ride through the wormhole. Scrolling makes time run faster. */
  const ride = useRef<gsap.core.Tween | null>(null);
  const landed = useRef(false);
  /** Whether the mouse was steering the camera before a panel needed it. */
  const steering = useRef(false);
  /** How far the wheel has gone, in front of the holes or out of a world. */
  const depth = useRef(0);

  const world = stage === "gate" ? null : stage;
  const { items: posts } = useFeed<MediumPost>("/api/medium", "posts");
  const { items: videos } = useFeed<GameplayVideo>("/api/youtube", "videos");

  const posted = useCallback(() => {
    cue("sent");
    setSent((count) => count + 1);
  }, []);
  const lock = useCallback(() => {
    // Denied when the visitor has just pressed Escape; a click asks again.
    Promise.resolve(root.current?.requestPointerLock?.()).catch(() => {});
  }, []);
  const unlock = useCallback(() => {
    if (document.pointerLockElement) document.exitPointerLock();
  }, []);

  /** Lets the visitor out of the wormhole once the place and the ride are ready. */
  const arrive = useCallback(() => {
    if (!landed.current || ride.current?.isActive()) return;
    landed.current = false;
    setOpening(false);
    // Words wait until the throat has opened, so none float over it.
    gsap.delayedCall(1.2, () => setLeaving(false));
    gsap.to(rig, {
      exit: 1,
      duration: 1.5,
      ease: "power2.in",
      onComplete: () => {
        Object.assign(rig, { tunnel: 0, exit: 0 });
      },
    });
    gsap.delayedCall(1.2, () => (busy.current = false));
    if (rig.intro)
      gsap.to(rig, { intro: 0, duration: 3.4, ease: "power3.inOut" });
    if (rig.dive)
      gsap.to(rig, {
        dive: 0,
        duration: 2.8,
        ease: "power2.inOut",
        delay: 0.3,
      });
  }, []);
  /** The new scene has drawn its first frames. */
  const ready = useCallback(() => {
    if (rig.tunnel) {
      landed.current = true;
      return arrive();
    }
    busy.current = false;
    setOpening(false);
    setLeaving(false);
    setDawn((now) => now && "rise");
    gsap.to(veil.current, {
      autoAlpha: 0,
      duration: reduced ? 0.3 : 1.4,
      ease: "power2.out",
    });
  }, [reduced, arrive]);

  /**
   * Changes the scene. Worlds never touch: a hole leads from the gate into a
   * world, and a wormhole leads from a world back to the gate.
   */
  const go = useCallback(
    (to: Stage, byRift = false) => {
      if (busy.current) return;
      busy.current = true;
      unlock();
      setLeaving(true);
      setDawn(null);
      setFocus(null);
      setTalk(-1);
      rig.goal = null;
      rig.byRift = byRift;
      rig.sink = null;
      gsap.killTweensOf(rig);
      const swap = () => {
        placePlayer();
        Object.assign(rig, {
          // Deep enough to come out of the hole, not so deep that all is black.
          dive: to === "gate" && !reduced ? 0.6 : 0,
          intro: to === "gate" || reduced ? 0 : 1,
          lift: 0,
          fall: 0,
          exit: 0,
        });
        depth.current = 0;
        tour.current = -1;
        sky.current = false;
        landed.current = false;
        setPlace(null);
        setNear(null);
        setArea(-1);
        setSkyAimed(false);
        setClimbing(false);
        setOpening(to !== "gate");
        setStage(to);
      };
      setRoute([stage, to]);
      if (reduced) {
        gsap.to(veil.current, {
          autoAlpha: 1,
          duration: 0.3,
          onComplete: swap,
        });
        return;
      }
      const inside = stage === "gate";
      const left = 1 - rig.dive;
      // The fall goes on at the speed it already has, then lets go.
      const pace = inside ? Math.max(0, rig.plunge) / left : 0;
      const long = inside
        ? Math.max(0.5, Math.min(1 + 1.9 * left, 0.8 / pace))
        : 1.7;
      const drift = Math.min(0.9, pace * long);
      gsap
        .timeline({
          onComplete: () => {
            swap();
            ride.current = gsap.to({}, { duration: 2.1, onComplete: arrive });
          },
        })
        .to(rig, {
          // The wormhole opens before the darkness in the middle fills the view.
          [inside ? "dive" : "fall"]: inside ? 0.82 : 1,
          duration: long,
          ease: (p: number) => drift * p + (1 - drift) * p ** 2.6,
        })
        .to(
          rig,
          { tunnel: 1, duration: 0.85, ease: "power1.in" },
          inside ? "-=0.8" : "-=0.6"
        );
    },
    [reduced, stage, unlock, arrive]
  );

  const point = useCallback((to: World) => {
    if (busy.current || rig.dive > 0.15) return;
    rig.aim = to === "anas" ? -1 : 1;
    setAim(to);
  }, []);

  /** Behind the veil, so nobody sees the walls being swapped. */
  const through = useCallback((change: () => void) => {
    cue("door");
    busy.current = true;
    rig.goal = null;
    gsap.to(veil.current, {
      autoAlpha: 1,
      duration: 0.35,
      overwrite: true,
      onComplete: change,
    });
  }, []);
  const settled = useCallback(() => {
    busy.current = false;
    gsap.to(veil.current, { autoAlpha: 0, duration: 0.6, overwrite: true });
  }, []);
  const enter = useCallback(
    (door: Door) => {
      if (busy.current || !world) return;
      cameBy.current = door;
      through(() => {
        round.current = -1;
        // The room and the spot inside it have to reach the same frame.
        flushSync(() => {
          setNear(null);
          setPlace(door.room);
        });
        const [at, facing] = arrival(door);
        placePlayer(at, facing, Math.PI - facing, true);
      });
    },
    [world, through]
  );
  const leave = useCallback(() => {
    if (busy.current || !world || !place) return;
    const { at, out } = cameBy.current!;
    through(() => {
      flushSync(() => {
        setFocus(null);
        setNear(null);
        setPlace(null);
      });
      // Stepping out toward a camera that waits in front of the house.
      placePlayer(at, out, out);
      gsap.delayedCall(0.12, settled);
    });
  }, [world, place, through, settled]);

  const view = useCallback(
    (exhibit: Exhibit) => {
      steering.current = !!document.pointerLockElement;
      unlock();
      rig.goal = null;
      rig.keys.clear();
      rig.stick.set(0, 0);
      setFocus(exhibit);
      setTalk(-1);
      if (place !== "skills") cue("look");
      else
        void import("../skills/chest-sound").then(async (sound) => {
          const { chestKind } = await import("../skills/chest-kinds");
          sound.playChestOpen(chestKind[exhibit.id as keyof typeof chestKind]);
        });
    },
    [unlock, place]
  );
  /** Turns toward the camera, or toward the nearest side with room for it. */
  const dressUp = useCallback(() => {
    if (busy.current || !world || place || rig.fall || rig.lift > 0.1) return;
    const { x, z } = rig.player;
    const side = openSide(
      world,
      [x, z],
      -rig.yaw,
      // An upright screen needs more distance for the same body.
      innerWidth < innerHeight ? 9 : 5
    );
    view({
      id: "look",
      label: "",
      at: [x, heightAt(world, x, z) + 1.02, z],
      yaw: side,
      size: [1.5, 2.3],
      stand: [x, z],
      reach: 0,
    });
    const turn = side - rig.facing;
    gsap.to(rig, {
      facing: rig.facing + Math.atan2(Math.sin(turn), Math.cos(turn)),
      duration: reduced ? 0 : 0.9,
      ease: "power2.out",
    });
  }, [world, place, view, reduced]);
  const wear = useCallback((next: Look) => {
    setLook(next);
    rememberLook(next);
  }, []);
  const close = useCallback(() => {
    cue("back");
    setFocus(null);
    root.current?.focus({ preventScroll: true });
    if (steering.current) lock();
    steering.current = false;
  }, [lock]);
  const find = useCallback(
    (secret: Secret) => {
      const all = [...found, secret];
      setFound(all);
      remember(all);
      // Whatever is found is put on, even by somebody who took one off before.
      if (secret === "mask" || secret === "sword")
        wear({ ...look, [secret]: true });
      // The stone falls apart first, then it is spoken of.
      gsap.delayedCall(secret === "stone" ? 1.7 : 0.2, () => setNews(secret));
      rig.goal = null;
      cue(secret === "stone" ? "cut" : "found");
      if (secret === "stone")
        gsap.fromTo(
          rig,
          { cut: 1 },
          { cut: 0, duration: 1.3, ease: "power2.inOut" }
        );
    },
    [found, look, wear]
  );
  useEffect(() => {
    if (!news) return;
    const timer = setTimeout(() => setNews(null), 9000);
    return () => clearTimeout(timer);
  }, [news]);
  // Whoever stands at a door will open it, so the room is on its way already.
  useEffect(() => {
    if (near && "door" in near) fetchRoom(near.door.room);
  }, [near]);
  const operate = useCallback(() => {
    if (busy.current || !near) return;
    if ("door" in near) return enter(near.door);
    const { exhibit } = near;
    if (exhibit.sign) return;
    if (exhibit.id === "cat") {
      // Close enough for a hand, then down on one knee.
      const [x, z] = exhibit.stand;
      const away = Math.hypot(rig.player.x - x, rig.player.z - z) || 1;
      rig.petting = 3.4;
      if (away > 0.85)
        rig.goal = [
          x + ((rig.player.x - x) / away) * 0.7,
          z + ((rig.player.z - z) / away) * 0.7,
        ];
      // Seen from the side, so nobody stands in front of the cat.
      const toCat = Math.atan2(x - rig.player.x, rig.player.z - z);
      const across = Math.sin(rig.yaw - toCat) < 0 ? -1.15 : 1.15;
      rig.goalYaw = toCat + across;
      rig.looked = 99;
      return;
    }
    if (!exhibit.secret) return view(exhibit);
    if (!exhibit.needs || found.includes(exhibit.needs)) find(exhibit.secret);
  }, [near, enter, view, find, found]);

  /** A guided walk, for those who would rather scroll than steer. */
  const visit = useCallback(
    (index: number) => {
      if (busy.current || !world || place) return;
      const stop = villages[world][index]?.stop;
      if (!stop) return;
      tour.current = index;
      rig.goal = stop;
      rig.goalYaw = 0;
      rig.looked = 99;
      setMoved(true);
    },
    [world, place]
  );
  const act = useCallback(
    (what: Act) => {
      if (!world || talk < 0) return;
      if (what === "next") return visit(talk + 1);
      if (what !== "enter") return;
      const { id } = villages[world][talk];
      const door = doors[world].find(({ room }) => room === id);
      // The guide shows the whole house, not one thing in it.
      if (door) return enter({ ...door, before: undefined });
      // The phone box has no room: walk over and pick up.
      rig.goal = phone.stand;
      rig.goalYaw = 0;
      gsap.delayedCall(1.6, () => view(phone));
    },
    [world, talk, visit, enter, view]
  );

  useEffect(() => {
    placePlayer();
    Object.assign(rig, { dive: 0, aim: 0, intro: 0, lift: 0, fall: 0 });
    Object.assign(rig, { tunnel: 0, exit: 0, pull: 0, sink: null });
    const visibility = () => setAwake(!document.hidden);
    const frame = requestAnimationFrame(() => {
      setTouch(window.matchMedia("(pointer: coarse)").matches);
      setFound(recall());
      setLook(recallLook());
      // The same four keys have other names on a French or Moroccan keyboard.
      const { keyboard } = navigator as Navigator & {
        keyboard?: { getLayoutMap(): Promise<Map<string, string>> };
      };
      void keyboard
        ?.getLayoutMap()
        .then((map) =>
          setLetters(
            ["KeyW", "KeyA", "KeyS", "KeyD"]
              .map((code) => map.get(code)?.toUpperCase() ?? code.slice(3))
              .join(" ")
          )
        )
        .catch(() => {});
    });
    document.addEventListener("visibilitychange", visibility);
    return () => {
      cancelAnimationFrame(frame);
      ride.current?.kill();
      gsap.killTweensOf(rig);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  // One meaning everywhere: forward goes deeper, back comes out again.
  useEffect(() => {
    const el = root.current;
    if (!el || failed) return;
    let pulled = 0;
    let lastWheel = 0;
    let lastStep = 0;
    let sink: gsap.core.Tween | undefined;

    const dive = (amount: number) => {
      if (!rig.aim) point("anas");
      depth.current = Math.max(0, depth.current + amount / deep);
      if (depth.current >= 1) return go(rig.aim > 0 ? "muzvn00" : "anas");
      // It stays where it is left, so a half dive can be thought over.
      gsap.killTweensOf(rig, "dive");
      rig.sink = depth.current * 0.62;
    };
    const climb = (amount: number) => {
      depth.current = Math.max(0, depth.current + amount / high);
      rig.byRift = false;
      rig.goal = null;
      setClimbing(depth.current > 0.08);
      if (depth.current >= 1) return go("gate");
      // Only the lift: the arrival may still be bringing the camera down.
      gsap.killTweensOf(rig, "lift");
      gsap.to(rig, { lift: depth.current, duration: 0.6 });
      sink?.kill();
      sink = gsap.delayedCall(1.1, () => {
        depth.current = 0;
        setClimbing(false);
        if (!busy.current)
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
        ride.current?.timeScale(1 + rig.pull * 2.5);
        return;
      }
      if (busy.current) return;
      if (stage === "gate") return dive(delta);
      const now = performance.now();
      if (now - lastWheel > 220) pulled = 0;
      lastWheel = now;
      pulled += delta;
      if (delta < 0 && !focus && !place) return climb(-delta);
      if (depth.current > 0) return climb(-delta);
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
        round.current = (round.current + 1) % exhibits.length;
        const next = exhibits[round.current];
        rig.goal = next.stand;
        rig.goalYaw = -next.yaw;
        rig.looked = 99;
      } else if (sky.current) go("gate");
      else visit(tour.current + 1);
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
      return both[index];
    };
    const turn = (dx: number, dy: number, speed: number) => {
      rig.yaw += dx * speed;
      rig.pitch = Math.min(0.95, Math.max(-0.62, rig.pitch + dy * speed * 0.8));
      rig.looked = 0;
    };
    const fingers = held.current;
    const release = () => {
      rig.stick.set(0, 0);
      if (thumb.current) thumb.current.style.opacity = "0";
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
      if (stick && thumb.current)
        Object.assign(thumb.current.style, {
          opacity: "1",
          transform: `translate(${x}px, ${y}px)`,
        });
    };
    const move = (event: PointerEvent) => {
      if (document.pointerLockElement === el) {
        rig.pointer.set(0, 0);
        if (!busy.current && !focus)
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
        const knob = thumb.current?.firstElementChild as HTMLElement | null;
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
          if (!busy.current) dive(-dy * 3.4);
        }
      } else if (focus?.id === "look") rig.facing += dx * 0.01;
      else if (!focus && !busy.current)
        turn(dx, dy, event.pointerType === "mouse" ? 0.004 : 0.0062);
    };
    const up = (event: PointerEvent) => {
      const finger = fingers.get(event.pointerId);
      fingers.delete(event.pointerId);
      if (!finger) return;
      if (finger.stick) return release();
      const tap = finger.far < 8 && event.type === "pointerup";
      if (tap && !world && !busy.current) {
        const to = holeAt(event);
        if (to) {
          point(to);
          go(to);
        }
      }
      if (tap && world && !busy.current) {
        if (focus) close();
        else if (sky.current && !place) go("gate");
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
        else if (sky.current && !near && !place) go("gate");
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
    failed,
    go,
    point,
    visit,
    operate,
    close,
    leave,
    lock,
    dressUp,
  ]);

  if (failed)
    return (
      <section className="worlds worlds-plain">
        <h1>Anas Masti</h1>
        <p>This device cannot draw the 3D worlds, so here are the pages.</p>
        <Pages />
      </section>
    );

  const indoors = world && place;
  let offer = "";
  /** Whether the offer is only something to read. */
  let idle = false;
  if (near && world && !focus && !leaving) {
    if ("door" in near) offer = near.door.label;
    else {
      const { label, sign, needs, without } = near.exhibit;
      const locked = !!needs && !found.includes(needs);
      idle = locked || !!sign;
      offer = locked ? without! : label;
    }
  }
  let hint = "";
  if (!world)
    hint = touch
      ? "Tap a black hole, or swipe up"
      : "Click a black hole, or scroll to fall in";
  else if (climbing) hint = "Keep scrolling to leave this world";
  else if (focus || offer) hint = "";
  else if (skyAimed && !place)
    hint = touch ? "Tap the wormhole to leave" : "Click the wormhole to leave";
  else if (!moved)
    hint = touch
      ? "Left thumb walks, right thumb looks"
      : `${letters} to walk, click to look around, or just scroll`;

  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ duration: 0.7, ease: [0.2, 0.7, 0.2, 1] }}
    >
      <section
        ref={root}
        tabIndex={-1}
        className="worlds"
        data-stage={stage}
        data-aim={aim ?? undefined}
        data-dawn={dawn ?? undefined}
        data-sky={(skyAimed && !place) || undefined}
        data-leaving={leaving || undefined}
        data-focus={focus ? "" : undefined}
        aria-label="Two worlds to explore"
      >
        <SceneBoundary onFailure={() => setFailed(true)}>
          <WorldsCanvas
            stage={stage}
            from={route[0]}
            to={route[1]}
            active={awake}
            aim={aim}
            motion={!reduced}
            place={place}
            focus={focus}
            found={found}
            look={look}
            posts={posts ?? none}
            poster={featured[0].image}
            sent={sent}
            onReady={ready}
            onSettled={settled}
            onNear={setNear}
            onTalk={setTalk}
            onArea={setArea}
            onAim={(aimed) => {
              sky.current = aimed;
              setSkyAimed(aimed);
            }}
            onLeave={leave}
            onRift={() => go("gate", true)}
          />
        </SceneBoundary>
        {world && talk >= 0 && !focus && !leaving && (
          <Talk
            key={`${world} ${talk}`}
            world={world}
            village={talk}
            onAct={act}
          />
        )}
        <Sound
          stage={stage}
          place={place}
          hushed={focus?.id === "tv"}
          awake={awake}
          hidden={!!focus}
        />
        <div ref={veil} className="worlds-veil" />
        <AnimatePresence>
          {opening && world && (
            <motion.div
              className="worlds-opening"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 1.25 }}
            >
              <Name id={world} />
            </motion.div>
          )}
        </AnimatePresence>

        {!world ? (
          <>
            <h1 className="sr-only">Anas Masti, also known as Muzvn00</h1>
            <noscript>
              <section className="worlds worlds-plain">
                <p>The worlds need JavaScript, so here are the pages.</p>
                <Pages />
              </section>
            </noscript>
            {both.map((id) => (
              <button
                key={id}
                className={`worlds-door worlds-door-${id}`}
                onFocus={() => point(id)}
                onClick={() => {
                  point(id);
                  go(id);
                }}
              >
                <Name id={id} falls />
                <span className="worlds-door-role">{roles[id]}</span>
              </button>
            ))}
          </>
        ) : (
          <>
            <h1 className="sr-only">{worldName[world]}</h1>
            <button
              className="worlds-home"
              onClick={() => (focus ? close() : place ? leave() : go("gate"))}
            >
              {focus
                ? "Step back"
                : indoors
                  ? "Back outside"
                  : "Leave by wormhole"}
            </button>
            {!focus && (
              <nav
                className="worlds-map"
                aria-label="Villages"
                hidden={!!place}
              >
                {villages[world].map(({ id, name }, index) => (
                  <button
                    key={id}
                    onClick={() => visit(index)}
                    aria-current={index === area ? "location" : undefined}
                  >
                    <span>{name}</span>
                  </button>
                ))}
              </nav>
            )}
            {!place && !focus && (
              <>
                <button
                  className="worlds-dress"
                  aria-keyshortcuts="c"
                  onClick={dressUp}
                >
                  <FiUser aria-hidden="true" />
                  Customize character
                </button>
                <MiniMap world={world} village={area} onVisit={visit} />
              </>
            )}
            <AnimatePresence mode="wait">
              {area >= 0 && !focus && !leaving && (
                <motion.p
                  key={`${place ?? "out"} ${area}`}
                  className="worlds-area"
                  initial={{ opacity: 0, x: 30 }}
                  animate={{ opacity: [0, 1, 1, 0], x: 0 }}
                  transition={{
                    opacity: { duration: 4.5, times: [0, 0.14, 0.8, 1] },
                    x: { duration: 0.8 },
                  }}
                >
                  {place === "dojo" ? "Dojo" : villages[world][area].name}
                </motion.p>
              )}
            </AnimatePresence>
            <AnimatePresence>
              {focus?.id === "look" ? (
                <Wardrobe
                  key="look"
                  look={look}
                  found={found}
                  onWear={wear}
                  onClose={close}
                />
              ) : (
                focus && (
                  <Panel
                    key={focus.id}
                    place={place}
                    exhibit={focus.id}
                    posts={posts ?? none}
                    videos={videos}
                    onSent={posted}
                    onClose={close}
                  />
                )
              )}
            </AnimatePresence>
            {offer &&
              (idle ? (
                <p className="worlds-offer worlds-sign">{offer}</p>
              ) : (
                <button className="worlds-offer" onClick={operate}>
                  {!touch && <kbd>E</kbd>}
                  {offer}
                </button>
              ))}
            <div aria-live="polite">
              <AnimatePresence mode="wait">
                {news && talk < 0 && focus?.id !== "look" && (
                  <motion.div
                    key={news}
                    className="worlds-found"
                    initial={{ opacity: 0, y: -16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                  >
                    <h2>{secrets[news].name}</h2>
                    <p>{secrets[news].says}</p>
                    <p>{tally(found, secrets[news].world)}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <div ref={thumb} className="worlds-thumb" aria-hidden="true">
              <i />
            </div>
          </>
        )}
        <AnimatePresence>
          {hint && !leaving && (
            <motion.p
              key={hint}
              className="worlds-hint"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {hint}
            </motion.p>
          )}
        </AnimatePresence>
      </section>
    </MotionConfig>
  );
}
