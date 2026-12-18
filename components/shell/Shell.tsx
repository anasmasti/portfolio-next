"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode } from "react";
import { FiArrowLeft, FiActivity } from "react-icons/fi";
import { useWorld } from "./WorldProvider";
export function WorldLink({
  href,
  children,
  className,
  current,
}: {
  href: string;
  children: ReactNode;
  className?: string;
  current?: boolean;
}) {
  const world = useWorld();
  return (
    <Link
      href={world.href(href)}
      className={className}
      aria-current={current ? "page" : undefined}
    >
      {children}
    </Link>
  );
}
export default function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const home = path === "/";
  const { effects, reduced, toggleEffects } = useWorld();
  // Version 3 fills the screen and brings its own navigation.
  if (path === "/") return <main id="main-content">{children}</main>;
  return (
    <div className={home ? "universe-shell" : "destination-shell"}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      {!home && (
        <WorldLink href="/" className="back-link return-galaxy">
          <FiArrowLeft /> Return to galaxy
        </WorldLink>
      )}
      <main id="main-content" tabIndex={-1}>
        {children}
      </main>
      <button
        className="universe-motion"
        onClick={toggleEffects}
        aria-pressed={effects}
        disabled={reduced}
        aria-label={
          reduced ? "Reduced motion" : effects ? "Motion on" : "Motion off"
        }
      >
        <FiActivity />
        <span>
          {reduced
            ? "Still universe"
            : effects
              ? "Pause motion"
              : "Resume motion"}
        </span>
      </button>
    </div>
  );
}
