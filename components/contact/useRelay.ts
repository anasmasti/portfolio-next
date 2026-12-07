"use client";

import { useCallback, useRef, useState } from "react";
import type { World } from "../../lib/catalog/world";

export const relayChannels = [
  { label: "Name", field: "first_name", color: "#a2e5ce" },
  { label: "Email", field: "email", color: "#a4caff" },
  { label: "Message", field: "message", color: "#f5ce91" },
] as const;

export type Signal = {
  phase: "idle" | "sending" | "sent" | "failed";
  receipt: number;
  channel: number;
  completedChannels: number;
};

type RelayFlight = {
  world: World;
  phase: "approaching" | "docked" | "unavailable";
};

const idle: Signal = {
  phase: "idle",
  receipt: 0,
  channel: 0,
  completedChannels: 0,
};

export function useRelay() {
  const source = useRef<{
    x: number;
    y: number;
    canvas: HTMLCanvasElement;
  } | null>(null);
  const projector = useRef<
    ((x: number, y: number, canvas: HTMLCanvasElement) => void) | null
  >(null);
  const bindProjector = useCallback((listener: typeof projector.current) => {
    projector.current = listener;
    const last = source.current;
    if (last) listener?.(last.x, last.y, last.canvas);
  }, []);
  const project = useCallback(
    (x: number, y: number, canvas: HTMLCanvasElement) => {
      const previous = source.current;
      if (previous?.x === x && previous.y === y && previous.canvas === canvas)
        return;
      source.current = { x, y, canvas };
      projector.current?.(x, y, canvas);
    },
    []
  );
  const [burst, setBurst] = useState(0);
  const receive = useCallback(() => setBurst((n) => n + 1), []);
  const [bearing, setBearing] = useState(0);
  const [flight, setFlight] = useState<RelayFlight | null>(null);
  const [signal, setSignal] = useState<Signal>(idle);
  const reportFlight = useCallback(
    (world: World, phase: RelayFlight["phase"]) => {
      setFlight((flight) =>
        flight?.world === world && flight.phase === phase
          ? flight
          : { world, phase }
      );
    },
    []
  );
  const reset = useCallback(() => {
    source.current = null;
    setFlight(null);
    setSignal(idle);
    setBearing(0);
  }, []);
  return {
    receive,
    burst,
    bindProjector,
    project,
    bearing,
    setBearing,
    flight,
    signal,
    setSignal,
    reportFlight,
    reset,
  };
}

export type Relay = ReturnType<typeof useRelay>;
