"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { parseWorld, type World } from "../../lib/portfolio";

const motionQuery = "(prefers-reduced-motion: reduce)";
function subscribeToMotion(onChange: () => void) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
const getReducedMotion = () => window.matchMedia(motionQuery).matches;
const serverReducedMotion = () => false;

type WorldContextValue = {
  world: World;
  effects: boolean;
  reduced: boolean;
  switchWorld: (world: World) => void;
  toggleEffects: () => void;
  href: (path: string) => string;
};
const WorldContext = createContext<WorldContextValue>({
  world: "anas",
  effects: false,
  reduced: false,
  switchWorld: () => {},
  toggleEffects: () => {},
  href: (path) => path,
});
export const useWorld = () => useContext(WorldContext);
export default function WorldProvider({ children }: { children: ReactNode }) {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const world = parseWorld(params?.get("world"));
  const reduced = useSyncExternalStore(
    subscribeToMotion,
    getReducedMotion,
    serverReducedMotion
  );
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        setEnabled(localStorage.getItem("portfolio-effects") !== "off");
      } catch {
        setEnabled(true);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const href = (path: string) => {
    const url = new URL(path, "https://portfolio.local");
    if (!url.searchParams.has("world")) url.searchParams.set("world", world);
    return `${url.pathname}${url.search}${url.hash}`;
  };
  function switchWorld(next: World) {
    const query = new URLSearchParams(params?.toString());
    query.set("world", next);
    router.push(`${pathname}?${query.toString()}`, { scroll: false });
  }
  function toggleEffects() {
    setEnabled((value) => {
      try {
        localStorage.setItem("portfolio-effects", value ? "off" : "on");
      } catch {}
      return !value;
    });
  }
  return (
    <WorldContext.Provider
      value={{
        world,
        effects: enabled && !reduced,
        reduced,
        switchWorld,
        toggleEffects,
        href,
      }}
    >
      <div
        className="site"
        data-world={world}
        data-motion={enabled && !reduced ? "on" : "off"}
      >
        {children}
      </div>
    </WorldContext.Provider>
  );
}
