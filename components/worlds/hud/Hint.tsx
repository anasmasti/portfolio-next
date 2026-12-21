import { AnimatePresence, motion } from "motion/react";

/** The one line that says what to do next, or nothing once it is clear. */
export function hintFor({
  inWorld,
  touch,
  climbing,
  busy,
  sky,
  moved,
  letters,
}: {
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
  if (!inWorld)
    return touch
      ? "Tap a black hole, or swipe up"
      : "Click a black hole, or scroll to fall in";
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
