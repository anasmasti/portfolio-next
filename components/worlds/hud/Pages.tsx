import Link from "next/link";
import { worlds } from "../../../lib/catalog/world";
import { villages } from "../model/villages";

/** Every place in both worlds as a plain page, for when the worlds cannot be drawn. */
export default function Pages() {
  return (
    <ul>
      {worlds.flatMap((id) =>
        villages[id].map(({ name, href }) => (
          <li key={href}>
            <Link href={href}>
              {name}
              {id === "muzvn00" && ", Muzvn00"}
            </Link>
          </li>
        ))
      )}
    </ul>
  );
}
