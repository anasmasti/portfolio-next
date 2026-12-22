import Link from "next/link";
import { places } from "../../../lib/catalog/places";

/** Every place as a plain page, for when the worlds cannot be drawn. */
export default function Pages() {
  return (
    <ul>
      {places.map(({ id, name, href }) => (
        <li key={id}>
          <Link href={href}>{name}</Link>
        </li>
      ))}
    </ul>
  );
}
