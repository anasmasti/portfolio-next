/** Every plain page, in the order the menu lists them. */
export const places = [
  { id: "about", name: "About", href: "/about" },
  { id: "projects", name: "Projects", href: "/projects" },
  { id: "skills", name: "Skills", href: "/skills" },
  { id: "writing", name: "Writing", href: "/writing" },
  { id: "gameplay", name: "Gameplay", href: "/youtube" },
  { id: "contact", name: "Contact", href: "/contact" },
] as const;
export type PlaceId = (typeof places)[number]["id"];
