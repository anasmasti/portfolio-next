"use client";
import dynamic from "next/dynamic";
import { FaGithub } from "react-icons/fa";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FiArrowLeft, FiPlus, FiMinus } from "react-icons/fi";
import { useWorld } from "../shell/WorldProvider";
import SatelliteBeacon from "./SatelliteBeacon";
import SceneBoundary from "./SceneBoundary";
import MoonTitle from "../shell/MoonTitle";
import { useExpedition } from "../skills/useExpedition";
import { useDestinationFlight } from "./useDestinationFlight";
import { useRelay } from "../contact/useRelay";
import type { World } from "../../lib/catalog/world";
import {
  orbitLabel,
  satellites,
  type Destination,
} from "../../lib/destinations";
const UniverseScene = dynamic(() => import("./UniverseScene"), {
  ssr: false,
});
const ProjectDeck = dynamic(() => import("../projects/ProjectDeck"));
const SkillsExplorer = dynamic(() => import("../skills/SkillsExplorer"));
const ContactPanel = dynamic(() => import("../contact/ContactPanel"));
const WritingStation = dynamic(() => import("../feeds/WritingStation"));
const VideoGallery = dynamic(() => import("../feeds/VideoGallery"));
const AboutPanel = dynamic(() => import("../about/AboutPanel"));
const titles: Record<Destination, string> = {
  about: "About Anas",
  projects: "Artifacts",
  skills: "Skills moon",
  contact: "Transmission",
  youtube: "After hours",
  writing: "Writing signals",
};
export default function HomeHero() {
  const { world, switchWorld, effects, reduced } = useWorld();
  const params = useSearchParams();
  const focus: World | null = params?.has("world") ? world : null;
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [awake, setAwake] = useState(true);
  const panel = focus
    ? (satellites[focus].find(({ id }) => id === params?.get("view"))?.id ??
      null)
    : null;
  const container = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLElement>(null);
  const expedition = useExpedition();
  const relay = useRelay();
  const live = !reduced && !failed;
  const { scene, returning, landingFlight, destinationRef, open, close } =
    useDestinationFlight(
      root,
      focus,
      panel,
      live && effects,
      relay,
      expedition
    );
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
      ref={root}
      className="universe"
      data-destination={scene || "galaxy"}
      data-flight={returning ? "returning" : undefined}
      aria-label="Interactive portfolio galaxy"
    >
      {returning && (
        <span className="sr-only" role="status">
          Returning to orbit
        </span>
      )}
      <div className="flight-layer" inert={!!scene} aria-hidden={!!scene}>
        {focus && (
          <h1 className="sr-only">
            {focus === "muzvn00" ? "Muzvn00" : "Anas Masti"} orbit
          </h1>
        )}
        <div
          className="universe-canvas"
          ref={container}
          aria-label="Drag to orbit, scroll or pinch to zoom"
        >
          {live && (
            <SceneBoundary onFailure={() => setFailed(true)}>
              <UniverseScene
                focus={focus}
                onFocus={switchWorld}
                onOpen={open}
                onReady={() => setReady(true)}
                active={awake}
                motion={effects}
                destination={scene}
                returning={returning}
                expedition={expedition}
                relay={relay}
                direct={!landingFlight.current}
              />
            </SceneBoundary>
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
                  {!focus && <i>Enter orbit ↗</i>}
                </button>
              ))}
            </div>
            {focus && (
              <div className="fallback-satellites">
                {satellites[focus].map(({ id, label, radius }) => (
                  <SatelliteBeacon
                    key={id}
                    radius={radius}
                    world={focus}
                    id={id}
                    label={label}
                    onOpen={open}
                  />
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
            className="back-link orbit-back"
            onClick={() => window.history.pushState(null, "", "/")}
          >
            <FiArrowLeft /> Galaxy
          </button>
        )}
        {!focus && (
          <div className="universe-invitation">
            <h1>
              Anas <span>Galaxy</span>
            </h1>
          </div>
        )}
        <div className="flight-hint">
          {focus && "Select a satellite to explore"}
          {live && <span>Drag to orbit · Scroll or pinch to zoom</span>}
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
            <a href="/about">About</a>
            <a href="/projects">Projects</a>
            <a href="/skills">Skills</a>
            <a href="/youtube?world=muzvn00">Gameplay</a>
            <a href="/contact">Contact</a>
            <a href="https://anasmasti.medium.com/">Writing</a>
          </div>
        </noscript>
      </div>
      {scene && (
        <section
          ref={destinationRef}
          inert={returning}
          aria-hidden={returning}
          tabIndex={-1}
          className={`destination-world world-${scene}`}
          aria-label={titles[scene]}
        >
          <button
            className="back-link leave-world"
            onClick={close}
            aria-label="Return to orbit"
          >
            <FiArrowLeft />
            <span>Return to orbit</span>
          </button>
          <span className="destination-stamp" aria-hidden="true">
            {world === "anas" ? "ANAS MASTI" : "MUZVN00"} /{" "}
            {scene.toUpperCase()}
          </span>
          {scene === "about" ? (
            <AboutPanel />
          ) : scene === "projects" ? (
            <ProjectDeck />
          ) : scene === "skills" ? (
            <SkillsExplorer
              shared={expedition}
              renderLocally={!live}
              noWebGL={failed}
            />
          ) : scene === "writing" ? (
            <WritingStation />
          ) : scene === "contact" ? (
            <ContactPanel
              shared={relay}
              renderLocally={reduced && !failed}
              noWebGL={failed}
            />
          ) : (
            <>
              <MoonTitle name="Gameplay" />
              <VideoGallery />
            </>
          )}
        </section>
      )}
    </section>
  );
}
