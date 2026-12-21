import { AnimatePresence, motion } from "motion/react";
import type { World } from "../../../lib/catalog/world";
import { hidden, secrets, type Secret } from "../model/secrets";
import { worldName } from "../model/villages";

/** How many are found where this one was, and what is left elsewhere. */
function tally(found: Secret[], world: World) {
  const here = hidden.filter((secret) => secrets[secret].world === world);
  const got = here.filter((secret) => found.includes(secret)).length;
  if (got < here.length)
    return `${got} of ${here.length} hidden in ${worldName[world]}`;
  if (found.length < hidden.length)
    return `All ${here.length} found here. The other world still hides ${hidden.length - found.length}`;
  return "That was the last one. Write “wisteria” in a letter to Anas and he will know";
}

/** Word of a hidden thing just found, and of those still hiding. */
export default function Found({
  news,
  found,
}: {
  news: Secret | null;
  found: Secret[];
}) {
  return (
    <div aria-live="polite">
      <AnimatePresence mode="wait">
        {news && (
          <motion.div
            key={news}
            className="worlds-found"
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <h2>{secrets[news].name}</h2>
            <p>{secrets[news].says}</p>
            <p>{tally(found, secrets[news].world)}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
