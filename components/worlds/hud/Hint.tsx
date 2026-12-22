import { AnimatePresence, motion } from "motion/react";
import type { World } from "../../../lib/catalog/world";

/** What waits on the other side of each hole. */
const beyond: Record<World, string> = {
  anas: "a Moroccan town built from my work",
  muzvn00: "a rainy Japanese night of gameplay",
};

/** The one line that says what to do next, or nothing once it is clear. */
export function hintFor({
  waiting,
  aim,
  inWorld,
  touch,
  climbing,
  busy,
  sky,
  moved,
  letters,
}: {
  /** The first picture is still being prepared. */
  waiting: boolean;
  /** The hole the visitor is pointing at, in front of both. */
  aim: World | null;
  inWorld: boolean;
  touch: boolean;
  climbing: boolean;
  /** Something else already has the visitor's attention. */
  busy: boolean;
  /** The pointer is on the wormhole in the sky. */
  sky: boolean;
  moved: boolean;
  /** The walking keys, as this keyboard names them. */
  letters: string;
}) {
  if (waiting) return "Loading the black holes…";
  if (!inWorld) {
    if (touch) return "Tap a black hole, or swipe up";
    if (aim) return `Click to enter ${beyond[aim]}`;
    return "Click a black hole, or scroll to fall in";
  }
  if (climbing) return "Keep scrolling to leave this world";
  if (busy) return "";
  if (sky)
    return touch ? "Tap the wormhole to leave" : "Click the wormhole to leave";
  if (!moved)
    return touch
      ? "Left thumb walks, right thumb looks"
      : `${letters} to walk, click to look around, or just scroll`;
  return "";
}

export default function Hint({ text }: { text: string }) {
  return (
    <AnimatePresence>
      {text && (
        <motion.p
          key={text}
          className="worlds-hint"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {text}
        </motion.p>
      )}
    </AnimatePresence>
  );
}
