import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import type { Vector3 } from "three";
import type { World } from "../../../lib/catalog/world";
import { cue } from "../core/ambience";
import { rig } from "../core/rig";
import { talks, type Act } from "../model/script";
import { villages } from "../model/villages";

/** Keeps a bubble over a head. The scene says every frame where that is. */
function usePinned(ref: RefObject<HTMLDivElement | null>, at: Vector3) {
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const bubble = ref.current;
      const stage = bubble?.parentElement;
      if (!bubble || !stage) return;
      const half = bubble.offsetWidth / 2;
      const edge = 16;
      // It stays on screen when the head is close to a border.
      const x = Math.min(
        stage.clientWidth - half - edge,
        Math.max(half + edge, at.x)
      );
      const y = Math.min(
        stage.clientHeight - edge,
        Math.max(bubble.offsetHeight + edge, at.y)
      );
      bubble.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, -100%)`;
      bubble.style.setProperty(
        "--tail",
        `${Math.min(half - 28, Math.max(28 - half, at.x - x))}px`
      );
      bubble.style.visibility = at.z > 0 ? "visible" : "hidden";
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [ref, at]);
}

/** Letters arriving one by one. The whole line keeps its place from the start. */
function Typed({ text, onDone }: { text: string; onDone: () => void }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (count >= text.length) return onDone();
    // A breath after each sentence.
    const pause = /[.!?]/.test(text[count - 1] ?? "") ? 260 : 24;
    const timer = setTimeout(() => setCount(count + 1), pause);
    return () => clearTimeout(timer);
  }, [count, text, onDone]);
  return (
    <p onClick={() => setCount(text.length)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {text.slice(0, count)}
        <span className="worlds-unsaid">{text.slice(count)}</span>
      </span>
    </p>
  );
}

/** A conversation with whoever lives in a village, word for word as written. */
export default function Talk({
  world,
  village,
  onAct,
}: {
  world: World;
  village: number;
  onAct: (act: Act) => void;
}) {
  const script = talks[world][villages[world][village].id];
  const [at, setAt] = useState("hello");
  const [said, setSaid] = useState(false);
  const [mine, setMine] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const guide = useRef<HTMLDivElement>(null);
  const self = useRef<HTMLDivElement>(null);
  usePinned(guide, rig.guideAt);
  usePinned(self, rig.selfAt);
  const line = script[at];
  const done = useCallback(() => setSaid(true), []);

  const answer = useCallback(
    (index: number) => {
      const reply = line.replies[index];
      if (!reply || mine || over) return;
      cue("reply");
      setMine(reply.say);
    },
    [line, mine, over]
  );
  useEffect(() => cue("hello"), [at]);
  // The visitor's own words stand in the air for a moment before they work.
  useEffect(() => {
    if (!mine) return;
    const reply = line.replies.find(({ say }) => say === mine);
    const timer = setTimeout(() => {
      setMine(null);
      if (!reply) return;
      if ("to" in reply) {
        setAt(reply.to);
        setSaid(false);
      } else {
        setOver(true);
        onAct(reply.act);
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [mine, line, onAct]);
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code);
      if (digit && !event.ctrlKey && !event.metaKey && !event.altKey)
        answer(+digit[1] - 1);
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [answer]);

  return (
    <>
      <div ref={guide} className="worlds-bubble" aria-live="polite">
        <AnimatePresence>
          {!over && (
            <motion.div
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ type: "spring", stiffness: 320, damping: 26 }}
              className="worlds-cloud"
            >
              <Typed key={at} text={line.say} onDone={done} />
              <div className="worlds-replies" data-ready={said || undefined}>
                {line.replies.map(({ say }, index) => (
                  <button
                    key={say}
                    onClick={() => answer(index)}
                    disabled={!!mine}
                  >
                    <kbd>{index + 1}</kbd>
                    {say}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div ref={self} className="worlds-bubble worlds-bubble-self">
        <AnimatePresence>
          {mine && (
            <motion.div
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 380, damping: 28 }}
              className="worlds-cloud"
            >
              <p>{mine}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
