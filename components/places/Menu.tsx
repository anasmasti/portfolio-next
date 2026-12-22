import Link from "next/link";
import { FiChevronUp } from "react-icons/fi";
import { places } from "../../lib/catalog/places";

/**
 * One button that holds every page. The browser opens it, closes it on Escape
 * or a click elsewhere, and does so before any script has arrived.
 */
export default function Menu() {
  return (
    <nav className="menu" aria-label="Pages">
      <button type="button" className="menu-button" popoverTarget="menu">
        Menu
        <FiChevronUp aria-hidden="true" />
      </button>
      <ul id="menu" popover="auto">
        {places.map(({ id, name, href }) => (
          <li key={id}>
            <Link href={href}>{name}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
