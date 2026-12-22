import { getImageProps } from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { FiArrowRight } from "react-icons/fi";
import { places, type PlaceId } from "../../lib/catalog/places";
import Menu from "./Menu";

/** A picture taken inside the 3D worlds, wide or tall like the screen. */
function View({ id }: { id: PlaceId }) {
  const common = { alt: "", sizes: "100vw", priority: true };
  const wide = getImageProps({
    ...common,
    src: `/images/places/${id}.webp`,
    width: 2400,
    height: 1350,
  }).props;
  const tall = getImageProps({
    ...common,
    src: `/images/places/${id}-tall.webp`,
    width: 1080,
    height: 1350,
  }).props;
  return (
    <picture className="place-view">
      <source media="(orientation: portrait)" srcSet={tall.srcSet} />
      <img {...wide} alt="" />
    </picture>
  );
}

/** The frame every plain page shares: its place in the worlds, then its words. */
export default function Place({
  id,
  intro,
  children,
}: {
  id: PlaceId;
  intro: ReactNode;
  children?: ReactNode;
}) {
  const index = places.findIndex((place) => place.id === id);
  const next = places[(index + 1) % places.length];
  return (
    <div className="place" data-place={id}>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <View id={id} />
      <header className="place-top">
        <Link href="/" className="place-owner" aria-label="Anas Masti, home">
          Anas Masti
        </Link>
        <nav className="place-links" aria-label="Pages">
          {places.map(({ id: other, name, href }) => (
            <Link
              key={other}
              href={href}
              aria-current={other === id ? "page" : undefined}
            >
              {name}
            </Link>
          ))}
        </nav>
        <Menu />
      </header>
      <main id="main-content" tabIndex={-1}>
        <div className="place-head">
          <h1>{places[index].name}</h1>
          {intro}
        </div>
        {children}
      </main>
      <footer className="place-foot">
        <Link href={next.href} className="place-next">
          <span>Next</span>
          {next.name}
          <FiArrowRight aria-hidden="true" />
        </Link>
        <Link href="/">Walk through these places in 3D</Link>
      </footer>
    </div>
  );
}
