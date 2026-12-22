"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { FiUser } from "react-icons/fi";
import { videos as featured } from "../../lib/catalog/videos";
import type { World } from "../../lib/catalog/world";
import type { MediumPost } from "../../lib/feeds/medium";
import type { GameplayVideo } from "../../lib/feeds/youtube";
import { useFeed } from "../feeds/useFeed";
import { cue } from "./core/ambience";
import { placePlayer, rig } from "./core/rig";
import { useControls } from "./hooks/useControls";
import { useFleeting } from "./hooks/useFleeting";
import { useJourney } from "./hooks/useJourney";
import { useReduced } from "./hooks/useReduced";
import Found from "./hud/Found";
import Gate from "./hud/Gate";
import Hint, { hintFor } from "./hud/Hint";
import MiniMap from "./hud/MiniMap";
import Name from "./hud/Name";
import Offer, { offerFor } from "./hud/Offer";
import Pages from "./hud/Pages";
import Panel from "./hud/Panel";
import Sound from "./hud/Sound";
import Talk from "./hud/Talk";
import Wardrobe from "./hud/Wardrobe";
import { plain, recallLook, rememberLook, type Look } from "./model/look";
import { doors, phone, type Exhibit } from "./model/rooms";
import type { Act } from "./model/script";
import { recall, remember, type Secret } from "./model/secrets";
import { heightAt } from "./model/terrain";
import { villages, worldName } from "./model/villages";
import { openSide } from "./model/walking";
import { fetchRoom } from "./scene/Baked";
import type { Near } from "./scene/Explorer";
import SceneBoundary from "./scene/SceneBoundary";

const WorldsCanvas = dynamic(() => import("./scene/WorldsCanvas"), {
  ssr: false,
});
const none: MediumPost[] = [];

/**
 * The home page: two black holes, each the way into a world to walk through.
 * The scene draws on a canvas; everything to read or press lies over it.
 */
export default function Worlds() {
  const reduced = useReduced();
  const [aim, setAim] = useState<World | null>(null);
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
  /** The hidden thing that was found a moment ago. */
  const [news, setNews] = useFleeting<Secret>(9000);
  const [touch, setTouch] = useState(false);
  const [letters, setLetters] = useState("W A S D");
  const [failed, setFailed] = useState(false);
  const [awake, setAwake] = useState(true);
  const root = useRef<HTMLElement>(null);
  /** The ways to follow, while their post is near. */
  const ways = useRef<HTMLElement>(null);
  const thumb = useRef<HTMLDivElement>(null);
  /** The village a guided walk was last sent to. */
  const tour = useRef(-1);
  /** The exhibit a guided walk was last sent to, inside a room. */
  const round = useRef(-1);
  const sky = useRef(false);
  /** Whether the mouse was steering the camera before a panel needed it. */
  const steering = useRef(false);
  /** The hole that was chosen before the scene was there to fall through. */
  const wanted = useRef<World | null>(null);
  /** How far the wheel has gone, in front of the holes or out of a world. */
  const depth = useRef(0);

  const lock = useCallback(() => {
    // Denied when the visitor has just pressed Escape; a click asks again.
    Promise.resolve(root.current?.requestPointerLock?.()).catch(() => {});
  }, []);
  const unlock = useCallback(() => {
    if (document.pointerLockElement) document.exitPointerLock();
  }, []);
  /** Leaving a world closes whatever was open in it. */
  const depart = useCallback(() => {
    setFocus(null);
    setTalk(-1);
  }, []);
  /** A new scene: nothing of the last one is near any more. */
  const forget = useCallback(() => {
    depth.current = 0;
    tour.current = -1;
    sky.current = false;
    setNear(null);
    setArea(-1);
    setSkyAimed(false);
    setClimbing(false);
  }, []);
  /** Through a door, either way. */
  const turnAway = useCallback(() => {
    round.current = -1;
    setFocus(null);
    setNear(null);
  }, []);
  const journey = useJourney({
    reduced,
    unlock,
    onDepart: depart,
    onSwap: forget,
    onDoor: turnAway,
  });
  const { stage, world, route, place, opening, leaving, dawn } = journey;
  const { busyRef, veilRef, rideRef } = journey;
  const { go, enter, leave } = journey;

  const { items: posts } = useFeed<MediumPost>("/api/medium", "posts");
  const { items: videos } = useFeed<GameplayVideo>("/api/youtube", "videos");

  const posted = useCallback(() => {
    cue("sent");
    setSent((count) => count + 1);
  }, []);
  const point = useCallback(
    (to: World) => {
      if (busyRef.current || rig.dive > 0.15) return;
      rig.aim = to === "anas" ? -1 : 1;
      setAim(to);
    },
    [busyRef]
  );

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
    if (busyRef.current || !world || place || rig.fall || rig.lift > 0.1)
      return;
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
  }, [busyRef, world, place, view, reduced]);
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
    [found, look, wear, setNews]
  );
  // Whoever stands at a door will open it, so the room is on its way already.
  useEffect(() => {
    if (near && "door" in near) fetchRoom(near.door.room);
  }, [near]);
  // Ways to follow need a pointer to click them with.
  const linked = !!near && !("door" in near) && !!near.exhibit.links;
  useEffect(() => {
    if (linked) unlock();
  }, [linked, unlock]);
  const operate = useCallback(() => {
    if (busyRef.current || !near) return;
    if ("door" in near) return enter(near.door);
    const { exhibit } = near;
    if (exhibit.sign) return;
    // Several ways to go: the key only brings them within reach of Tab.
    if (exhibit.links)
      return ways.current?.querySelector<HTMLElement>("a, button")?.focus();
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
  }, [busyRef, near, enter, view, find, found]);

  /** A guided walk, for those who would rather scroll than steer. */
  const visit = useCallback(
    (index: number) => {
      if (busyRef.current || !world || place) return;
      const stop = villages[world][index]?.stop;
      if (!stop) return;
      tour.current = index;
      rig.goal = stop;
      rig.goalYaw = 0;
      rig.looked = 99;
      setMoved(true);
    },
    [busyRef, world, place]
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
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  useControls(
    { stage, world, place, focus, near, off: failed },
    {
      rootRef: root,
      thumbRef: thumb,
      busyRef,
      rideRef,
      depthRef: depth,
      skyRef: sky,
      tourRef: tour,
      roundRef: round,
    },
    {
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
    }
  );

  if (failed)
    return (
      <section className="worlds worlds-plain">
        <h1>Anas Masti</h1>
        <p>This device cannot draw the 3D worlds, so here are the pages.</p>
        <Pages />
      </section>
    );

  const offer = world && !focus && !leaving ? offerFor(near, found) : null;
  const hint = hintFor({
    waiting: dawn === "wait",
    aim,
    inWorld: !!world,
    touch,
    climbing,
    busy: !!focus || !!offer?.label,
    sky: skyAimed && !place,
    moved,
    letters,
  });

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
            onReady={() => {
              journey.ready();
              if (!wanted.current) return;
              point(wanted.current);
              go(wanted.current);
              wanted.current = null;
            }}
            onSettled={journey.settled}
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
        <div ref={veilRef} className="worlds-veil" />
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
          <Gate
            onPoint={point}
            onGo={(to) => {
              if (dawn === "wait") wanted.current = to;
              else go(to);
            }}
          />
        ) : (
          <>
            <h1 className="sr-only">{worldName[world]}</h1>
            <button
              className="worlds-home"
              onClick={() => (focus ? close() : place ? leave() : go("gate"))}
            >
              {focus
                ? "Step back"
                : place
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
            {offer?.label && (
              <Offer offer={offer} touch={touch} ways={ways} onUse={operate} />
            )}
            <Found
              news={talk < 0 && focus?.id !== "look" ? news : null}
              found={found}
            />
            <div ref={thumb} className="worlds-thumb" aria-hidden="true">
              <i />
            </div>
          </>
        )}
        <Hint text={leaving ? "" : hint} />
      </section>
    </MotionConfig>
  );
}
