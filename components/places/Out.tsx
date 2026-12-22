import type { ReactNode } from "react";
import { FiArrowUpRight } from "react-icons/fi";

/** A way out of the site, always in its own tab. */
export function Out({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="out" href={href} target="_blank" rel="noreferrer">
      {children}
      <FiArrowUpRight aria-hidden="true" />
    </a>
  );
}
