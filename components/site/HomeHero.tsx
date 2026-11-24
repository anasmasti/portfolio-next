"use client";
import dynamic from "next/dynamic";
import { FaGithub } from "react-icons/fa";
import Image from "next/image";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  FiArrowLeft,
  FiPlus,
  FiMinus,
} from "react-icons/fi";
import { useWorld } from "./WorldProvider";
import type { World } from "../../lib/portfolio";
import { orbitLabel, satellites, type Destination } from "../../lib/destinations";
const UniverseScene = dynamic(() => import("./scenes/UniverseScene"), {
  ssr: false,
});
const ProjectDeck = dynamic(() => import("./ProjectDeck"));
const SkillsExplorer = dynamic(() => import("./SkillsExplorer"));
const ContactPanel = dynamic(() => import("./ContactPanel"));
const WritingStation = dynamic(() => import("./WritingStation"));
const VideoGallery = dynamic(() => import("./VideoGallery"));
class SpaceBoundary extends Component<
  { children: ReactNode; onFail: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
const titles: Record<Destination, string> = {
  projects: "Artifacts",
  skills: "Neural constellation",
  contact: "Transmission",
  youtube: "After hours",
  writing: "Writing signals",
};
export default function HomeHero() {
  const { world, switchWorld, effects, reduced } = useWorld();
  const router = useRouter();
  const params = useSearchParams();
  const focus: World | null = params?.has("world") ? world : null;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [awake, setAwake] = useState(true);
  const panel = focus
    ? satellites[focus].find(({ id }) => id === params?.get("view"))?.id ?? null
    : null;
  const container = useRef<HTMLDivElement>(null);
  const destinationRef = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const live = !reduced && !failed;
  useEffect(() => {
    const lost = () => setFailed(true);
    const visibility = () => setAwake(!document.hidden);
    const el = container.current;
    el?.addEventListener("webglcontextlost", lost, true);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      el?.removeEventListener("webglcontextlost", lost, true);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  useEffect(() => {
    if (!panel) {
      trigger.current?.focus({ preventScroll: true });
      return;
    }
    destinationRef.current?.focus({ preventScroll: true });
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [panel]);
  function open(destination: Destination) {
    trigger.current = document.activeElement as HTMLElement;
    const url = new URL(window.location.href);
    url.searchParams.set("view", destination);
    window.history.pushState({ fromOrbit: true }, "", url);
  }
  function close() {
    if (window.history.state?.fromOrbit) {
      window.history.back();
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.delete("view");
    window.history.replaceState(null, "", url);
  }
  function zoom(direction: number) {
    const canvas = container.current?.querySelector("canvas");
    canvas?.dispatchEvent(
      new WheelEvent("wheel", {
        deltaY: direction * 220,
        bubbles: true,
        cancelable: true,
      })
    );
  }
  return (
    <section
      className="universe"
      data-destination={panel || "galaxy"}
      aria-label="Interactive portfolio galaxy"
    >
      <div className="flight-layer" inert={!!panel} aria-hidden={!!panel}>
        {focus && <h1 className="sr-only">Anas Galaxy</h1>}
        <div
          className="universe-canvas"
          ref={container}
          aria-label="Drag to orbit, scroll or pinch to zoom"
        >
          {live && (
            <SpaceBoundary onFail={() => setFailed(true)}>
              <UniverseScene
                focus={focus}
                onFocus={switchWorld}
                onOpen={open}
                onReady={() => setReady(true)}
                active={awake}
                motion={effects}
                destination={panel}
              />
            </SpaceBoundary>
          )}
        </div>
        {!live && (
          <div className="universe-fallback">
            <div className="fallback-planets">
              {(["anas", "muzvn00"] as const).map((id) => (
                <button
                  key={id}
                  className="fallback-world"
                  onClick={() => switchWorld(id)}
                  aria-label={`Select ${id === "anas" ? "Anas Masti" : "Muzvn00"} planet`}
                  aria-pressed={focus === id}
                >
                  <Image
                    src={`/images/planet-${id}.webp`}
                    width={360}
                    height={360}
                    alt=""
                  />
                  <small>{orbitLabel[id]}</small>
                  <strong>{id === "anas" ? "Anas Masti" : "Muzvn00"}</strong>
                </button>
              ))}
            </div>
            {focus && (
              <div className="fallback-satellites">
                {satellites[focus].map(({ id, label }) => (
                  <button
                    key={id}
                    className="satellite-beacon"
                    onClick={() => open(id)}
                  >
                    {id === "youtube" ? label : id}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <a
          className="source-probe"
          href="https://github.com/anasmasti/portfolio-next"
          target="_blank"
          rel="noreferrer"
        >
          <FaGithub aria-hidden="true" /> Browse the repo
        </a>
        {focus && (
          <button
            className="orbit-back"
            onClick={() => router.push("/", { scroll: false })}
          >
            <FiArrowLeft /> Galaxy
          </button>
        )}
        {!focus && (
          <div className="universe-invitation">
            <h1>Anas <span>Galaxy</span></h1>
          </div>
        )}
        <div className="flight-hint">
          {focus ? "Select a satellite to explore" : "Select a planet to enter"}
          <span>Drag to orbit · Scroll to travel</span>
        </div>
        {live && ready && (
          <div className="flight-zoom">
            <button aria-label="Zoom in" onClick={() => zoom(-1)}>
              <FiPlus />
            </button>
            <span />
            <button aria-label="Zoom out" onClick={() => zoom(1)}>
              <FiMinus />
            </button>
          </div>
        )}
        <noscript>
          <div className="space-noscript">
            <a href="/projects">Projects</a>
            <a href="/skills">Skills</a>
            <a href="/youtube?world=muzvn00">Gameplay</a>
            <a href="/contact">Contact</a>
            <a href="https://anasmasti.medium.com/">Writing</a>
          </div>
        </noscript>
      </div>
      {panel && (
        <section
          ref={destinationRef}
          tabIndex={-1}
          className={`destination-world world-${panel}`}
          aria-label={titles[panel]}
        >
          <button
            className="leave-world"
            onClick={close}
            aria-label="Return to orbit"
          >
            <FiArrowLeft />
            <span>Return to orbit</span>
          </button>
          <span className="destination-stamp" aria-hidden="true">
            {world === "anas" ? "ANAS MASTI" : "MUZVN00"} /{" "}
            {panel.toUpperCase()}
          </span>
          {panel === "projects" ? (
            <ProjectDeck />
          ) : panel === "skills" ? (
            <SkillsExplorer />
          ) : panel === "writing" ? (
            <WritingStation />
          ) : panel === "contact" ? (
            <ContactPanel />
          ) : (
            <VideoGallery />
          )}
        </section>
      )}
    </section>
  );
}
