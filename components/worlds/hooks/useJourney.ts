import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import gsap from "gsap";
import { cue } from "../core/ambience";
import { placePlayer, rig } from "../core/rig";
import { arrival, type Door } from "../model/rooms";
import type { Stage } from "../scene/WorldsCanvas";

/**
 * Moving between places. Worlds never touch: a hole leads from the gate into
 * a world, and a wormhole leads from a world back to the gate. Inside a world,
 * doors lead into rooms behind a veil, so nobody sees the walls being swapped.
 */
export function useJourney({
  reduced,
  unlock,
  onDepart,
  onSwap,
  onDoor,
}: {
  reduced: boolean;
  unlock: () => void;
  /** A world is being left: whatever was open closes. */
  onDepart: () => void;
  /** The next scene replaces the last: whatever was near is gone. */
  onSwap: () => void;
  /** A door is taken, either way. */
  onDoor: () => void;
}) {
  const [stage, setStage] = useState<Stage>("gate");
  const [route, setRoute] = useState<[Stage, Stage]>(["gate", "gate"]);
  const [place, setPlace] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const [leaving, setLeaving] = useState(false);
  /** The first moment of a visit, before and while the names appear. */
  const [dawn, setDawn] = useState<"wait" | "rise" | null>("wait");
  const veil = useRef<HTMLDivElement>(null);
  /** True while a transition owns the camera. */
  const busy = useRef(true);
  /** The shortest ride through the wormhole. Scrolling makes time run faster. */
  const ride = useRef<gsap.core.Tween | null>(null);
  const landed = useRef(false);
  /** The door one came in by, which is also the way out. */
  const cameBy = useRef<Door | null>(null);
  const world = stage === "gate" ? null : stage;

  useEffect(
    () => () => {
      ride.current?.kill();
      gsap.killTweensOf(rig);
    },
    []
  );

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

  /** Changes the scene, through a hole or a wormhole. */
  const go = useCallback(
    (to: Stage, byRift = false) => {
      if (busy.current) return;
      busy.current = true;
      unlock();
      setLeaving(true);
      setDawn(null);
      onDepart();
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
        landed.current = false;
        setPlace(null);
        onSwap();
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
    [reduced, stage, unlock, arrive, onDepart, onSwap]
  );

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
  /** The room has drawn its first frames. */
  const settled = useCallback(() => {
    busy.current = false;
    gsap.to(veil.current, { autoAlpha: 0, duration: 0.6, overwrite: true });
  }, []);
  const enter = useCallback(
    (door: Door) => {
      if (busy.current || !world) return;
      cameBy.current = door;
      through(() => {
        // The room and the spot inside it have to reach the same frame.
        flushSync(() => {
          onDoor();
          setPlace(door.room);
        });
        const [at, facing] = arrival(door);
        placePlayer(at, facing, Math.PI - facing, true);
      });
    },
    [world, through, onDoor]
  );
  const leave = useCallback(() => {
    if (busy.current || !world || !place) return;
    const { at, out } = cameBy.current!;
    through(() => {
      flushSync(() => {
        onDoor();
        setPlace(null);
      });
      // Stepping out toward a camera that waits in front of the house.
      placePlayer(at, out, out);
      gsap.delayedCall(0.12, settled);
    });
  }, [world, place, through, settled, onDoor]);

  return {
    stage,
    world,
    route,
    place,
    opening,
    leaving,
    dawn,
    veilRef: veil,
    busyRef: busy,
    rideRef: ride,
    go,
    ready,
    settled,
    enter,
    leave,
  };
}
