import { useEffect, useRef, type RefObject } from "react";
import type { World } from "../../lib/catalog/world";
import type { Destination } from "../../lib/destinations";
import type { Relay } from "../contact/useRelay";
import type { Expedition } from "../skills/useExpedition";
export function useDestinationFlight(
  root: RefObject<HTMLElement | null>,
  focus: World | null,
  panel: Destination | null,
  animate: boolean,
  relay: Relay,
  expedition: Expedition
) {
  const landingFlight = useRef(false);
  const destinationRef = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const lastDestination = useRef<Destination | null>(null);
  let returningToOrbit: Destination | null = null;
  if (!panel && focus && animate) {
    if (relay.flight?.world === focus && relay.flight.phase !== "unavailable")
      returningToOrbit = "contact";
    else if (
      focus === "anas" &&
      (expedition.status === "approaching" || expedition.status === "landed")
    )
      returningToOrbit = "skills";
  }
  const returning = !!returningToOrbit;
  const scene = returningToOrbit ?? panel;
  const resetExpedition = expedition.reset;
  const resetRelay = relay.reset;
  useEffect(() => {
    if (scene !== "skills") resetExpedition();
    if (scene !== "contact") resetRelay();
    if (returning) return;
    if (!panel) {
      landingFlight.current = false;
      const moon = lastDestination.current;
      const beacon =
        moon &&
        root.current?.querySelector<HTMLButtonElement>(`[data-moon="${moon}"]`);
      (trigger.current?.isConnected ? trigger.current : beacon || null)?.focus({
        preventScroll: true,
      });
      return;
    }
    lastDestination.current = panel;
    destinationRef.current?.focus({ preventScroll: true });
    const escape = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        !destinationRef.current?.querySelector("dialog[open]")
      )
        close();
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [root, panel, scene, returning, resetExpedition, resetRelay]);
  function open(destination: Destination) {
    trigger.current = document.activeElement as HTMLElement;
    landingFlight.current =
      destination === "skills" || destination === "contact";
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
  return { scene, returning, landingFlight, destinationRef, open, close };
}
