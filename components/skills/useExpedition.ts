"use client";
import { useCallback, useRef, useState } from "react";
import type { capabilities } from "../../lib/catalog/skills";
export type SkillId = (typeof capabilities)[number]["id"];

export const signalColors: Record<SkillId, string> = {
  frontend: "#8ef3dc",
  backend: "#80cafe",
  mobile: "#ffbc78",
  tools: "#c5acff",
  quality: "#fbab98",
  design: "#eab3ea",
  ai: "#c1da8d",
};

export function useExpedition() {
  const buttons = useRef<Partial<Record<SkillId, HTMLButtonElement>>>({});
  const registerButton = useCallback(
    (id: SkillId, el: HTMLButtonElement | null) => {
      if (el) buttons.current[id] = el;
      else delete buttons.current[id];
    },
    []
  );
  const [highlighted, highlight] = useState<SkillId | null>(null);
  const [selected, select] = useState<SkillId | null>(null);
  const [revealed, reveal] = useState<SkillId | null>(null);
  const [status, setStatus] = useState<
    "loading" | "approaching" | "landed" | "fallback"
  >("loading");
  const approach = useCallback(() => setStatus("approaching"), []);
  const landed = useCallback(() => setStatus("landed"), []);
  const fallback = useCallback(() => setStatus("fallback"), []);
  const reset = useCallback(() => {
    highlight(null);
    select(null);
    reveal(null);
    setStatus("loading");
  }, []);
  return {
    buttons,
    registerButton,
    highlighted,
    highlight,
    selected,
    select,
    revealed,
    reveal,
    status,
    approach,
    landed,
    fallback,
    reset,
  };
}
export type Expedition = ReturnType<typeof useExpedition>;
