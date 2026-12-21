import type { RefObject } from "react";
import { useFleeting } from "../hooks/useFleeting";
import type { Secret } from "../model/secrets";
import type { Badge } from "../model/villages";
import type { Near } from "../scene/Explorer";

/** What can be done where the visitor stands, as said to them. */
export type Offer = {
  label: string;
  /** Only something to read: nothing happens here. */
  idle: boolean;
  links?: Badge[];
};

export function offerFor(near: Near, found: Secret[]): Offer | null {
  if (!near) return null;
  if ("door" in near) return { label: near.door.label, idle: false };
  const { label, sign, needs, without, links } = near.exhibit;
  const locked = !!needs && !found.includes(needs);
  return { label: locked ? without! : label, idle: locked || !!sign, links };
}

/** The bar at the bottom: a key to press, a line to read, or ways to go. */
export default function Offer({
  offer: { label, idle, links },
  touch,
  ways,
  onUse,
}: {
  offer: Offer;
  touch: boolean;
  /** Where the key brings the visitor when there are several ways. */
  ways: RefObject<HTMLElement | null>;
  onUse: () => void;
}) {
  const [copied, setCopied] = useFleeting<true>(2500);
  if (idle) return <p className="worlds-offer worlds-sign">{label}</p>;
  if (links)
    return (
      <nav ref={ways} className="worlds-offer worlds-ways" aria-label={label}>
        {links.map(({ id, label, href, copy }) =>
          href ? (
            <a key={id} href={href} target="_blank" rel="noopener">
              {label}
            </a>
          ) : (
            <button
              key={id}
              onClick={() =>
                navigator.clipboard?.writeText(copy!).then(
                  () => setCopied(true),
                  () => {}
                )
              }
            >
              {copied ? `Copied ${copy}` : label}
            </button>
          )
        )}
      </nav>
    );
  return (
    <button className="worlds-offer" onClick={onUse}>
      {!touch && <kbd>E</kbd>}
      {label}
    </button>
  );
}
