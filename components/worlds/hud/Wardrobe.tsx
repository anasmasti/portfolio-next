import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { motion } from "motion/react";
import { FiX } from "react-icons/fi";
import { clothes, dyes, glasses, hats, type Look } from "../model/look";
import type { Secret } from "../model/secrets";

/** One question with one answer. */
function Choice<T extends string>({
  title,
  name,
  options,
  value,
  onPick,
}: {
  title: string;
  name: string;
  options: { id: T; label: string; colors?: string[] }[];
  value: T;
  onPick: (id: T) => void;
}) {
  return (
    <fieldset>
      <legend>{title}</legend>
      <div className="worlds-rack">
        {options.map(({ id, label, colors }) => (
          <label
            key={id}
            className={colors ? "worlds-dye" : "worlds-piece"}
            title={colors && label}
            style={
              colors &&
              ({
                "--a": colors[0],
                "--b": colors[1] ?? colors[0],
                "--c": colors[2] ?? colors[0],
              } as CSSProperties)
            }
          >
            <input
              type="radio"
              name={name}
              checked={id === value}
              onChange={() => onPick(id)}
            />
            <span className={colors && "sr-only"}>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const list = <T extends string, V>(
  from: Record<T, V>,
  make: (value: V) => { label: string; colors?: string[] }
) => (Object.keys(from) as T[]).map((id) => ({ id, ...make(from[id]) }));

/** Where the visitor changes clothes, with the visitor standing beside it. */
export default function Wardrobe({
  look,
  found,
  onWear,
  onClose,
}: {
  look: Look;
  found: Secret[];
  onWear: (look: Look) => void;
  onClose: () => void;
}) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => panel.current?.focus({ preventScroll: true }), []);
  const wear = (change: Partial<Look>) => onWear({ ...look, ...change });
  const extra = (
    key: "mask" | "sword" | "rug",
    label: ReactNode,
    owned = true
  ) =>
    owned && (
      <label className="worlds-piece">
        <input
          type="checkbox"
          checked={look[key]}
          onChange={({ target }) => wear({ [key]: target.checked })}
        />
        <span>{label}</span>
      </label>
    );
  const masked = found.includes("mask");
  const armed = found.includes("sword");
  return (
    <motion.section
      ref={panel}
      tabIndex={-1}
      className="worlds-panel worlds-wardrobe"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0, transition: { delay: 0.35 } }}
      exit={{ opacity: 0, y: 12, transition: { duration: 0.25 } }}
      aria-label="Customize your character"
    >
      <button className="worlds-close" onClick={onClose} aria-label="Close">
        <FiX aria-hidden="true" />
      </button>
      <h2>Customize your character</h2>
      <Choice
        title="Outfit"
        name="clothes"
        options={list(clothes, ({ name }) => ({ label: name }))}
        value={look.clothes}
        onPick={(id) => wear({ clothes: id })}
      />
      <Choice
        title="Outfit colour"
        name="dye"
        options={list(dyes, ({ name, cloth, over, sash }) => ({
          label: name,
          colors: [cloth, over, sash],
        }))}
        value={look.dye}
        onPick={(id) => wear({ dye: id })}
      />
      <Choice
        title="Hat"
        name="hat"
        options={list(hats, (label) => ({ label }))}
        value={look.hat}
        onPick={(id) => wear({ hat: id })}
      />
      <Choice
        title="Helmet glass"
        name="glass"
        options={list(glasses, ({ name, pane }) => ({
          label: name,
          colors: [pane],
        }))}
        value={look.glass}
        onPick={(id) => wear({ glass: id })}
      />
      <fieldset>
        <legend>Extras</legend>
        <div className="worlds-rack">
          {extra("rug", "Rug")}
          {extra("mask", "Fox mask", masked)}
          {extra("sword", "Sword", armed)}
        </div>
        {!(masked && armed) && (
          <p className="worlds-parts">
            {masked
              ? "A sword is hidden in the world of Anas Masti."
              : armed
                ? "A mask is hidden in the world of Muzvn00."
                : "A sword and a mask are hidden in the two worlds."}
          </p>
        )}
      </fieldset>
    </motion.section>
  );
}
