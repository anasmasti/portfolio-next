import { worlds, type World } from "../../../lib/catalog/world";
import Menu from "../../places/Menu";
import Name from "./Name";
import Pages from "./Pages";

const roles: Record<World, string> = {
  anas: "Full-stack JavaScript engineer",
  muzvn00: "Gamer, after hours",
};

/** In front of the two black holes: a door for each world. */
export default function Gate({
  onPoint,
  onGo,
}: {
  onPoint: (to: World) => void;
  onGo: (to: World) => void;
}) {
  return (
    <>
      <h1 className="sr-only">Anas Masti, also known as Muzvn00</h1>
      <noscript>
        <section className="worlds worlds-plain">
          <p>The worlds need JavaScript, so here are the pages.</p>
          <Pages />
        </section>
      </noscript>
      {worlds.map((id) => (
        <button
          key={id}
          className={`worlds-door worlds-door-${id}`}
          onFocus={() => onPoint(id)}
          onClick={() => {
            onPoint(id);
            onGo(id);
          }}
        >
          <Name id={id} falls />
          <span className="worlds-door-role">{roles[id]}</span>
        </button>
      ))}
      {/* For whoever has a minute, not an evening. Works before the scene does. */}
      <Menu />
    </>
  );
}
