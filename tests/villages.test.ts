import { archivedPortfolios } from "../lib/catalog/archive";
import { describe, expect, it } from "vitest";
import { projects } from "../lib/catalog/projects";
import { capabilities } from "../lib/catalog/skills";
import {
  arrival,
  doors,
  entry,
  outdoors,
  roam,
  rooms,
} from "../components/worlds/model/rooms";
import { asLook, clothes, plain, worn } from "../components/worlds/model/look";
import { hidden, secrets, trinkets } from "../components/worlds/model/secrets";
import { talks } from "../components/worlds/model/script";
import {
  houses,
  pathX,
  start,
  towers,
  villages,
  type Spot,
} from "../components/worlds/model/villages";
import {
  nearVillage,
  openSide,
  push,
  reach,
  settle,
  solids,
  steer,
  walk,
  type Solid,
} from "../components/worlds/model/walking";

const worlds = ["anas", "muzvn00"] as const;
const far = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Walks in a straight line, the way a key held down does. */
function head(
  from: Spot,
  to: Spot,
  move: (at: Spot, dx: number, dz: number) => Spot
) {
  let at = from;
  for (let i = 0; i < 4000 && far(at, to) > 0.2; i++) {
    const left = far(at, to);
    at = move(
      at,
      ((to[0] - at[0]) / left) * 0.05,
      ((to[1] - at[1]) / left) * 0.05
    );
  }
  return at;
}

describe("solids", () => {
  const wall: Solid = [0, 0, 3, 0.5, 0.2];

  it("pushes a body out of a box, to the nearest side", () => {
    expect(push(wall, 0, 0.4)![1]).toBeCloseTo(1.05);
    expect(push(wall, 0, -0.4)![1]).toBeCloseTo(-1.05);
    expect(push(wall, 0, 2)).toBeNull();
  });

  it("turns with the box", () => {
    const turned: Solid = [0, 0, 3, 0.5, 0.2, 1, Math.PI / 2];
    expect(push(turned, 0.4, 0)![0]).toBeCloseTo(1.05);
    expect(push(turned, 0, 2.5)).not.toBeNull();
  });
});

describe.each(worlds)("the world of %s", (world) => {
  it("leads a guided walk to every stop without getting stuck", () => {
    let at: Spot = start;
    for (const { stop, id } of villages[world]) {
      for (let i = 0; i < 9000 && far(at, stop) > 0.15; i++) {
        const [dx, dz] = steer(world, at, stop);
        const step = 0.06 / Math.hypot(dx, dz);
        at = walk(world, at, dx * step, dz * step);
      }
      expect(far(at, stop), id).toBeLessThanOrEqual(0.15);
      expect(nearVillage(world, at), id).toBe(
        villages[world].findIndex((village) => village.id === id)
      );
    }
  });

  it("keeps the whole path clear", () => {
    for (let z = 7; z > villages[world].at(-1)!.stop[1]; z -= 0.25) {
      const at: Spot = [pathX(z, world), z];
      expect(far(settle(solids[world], ...at), at), `z ${z}`).toBeLessThan(0.1);
    }
  });

  it("lets one stand at every door and everything in use outdoors", () => {
    const spots = [
      ...doors[world].map(({ at }) => at),
      ...outdoors[world].map(({ stand }) => stand),
    ];
    for (const spot of spots)
      expect(far(settle(solids[world], ...spot), spot)).toBeLessThan(1);
  });

  it("never lets anybody out of the valley", () => {
    const [side, , end] = reach[world];
    const [x, z] = walk(world, [0, 0], 999, -999);
    expect(Math.abs(x)).toBeLessThanOrEqual(side + 1);
    expect(z).toBeGreaterThanOrEqual(end - 1);
  });
});

describe("the desert", () => {
  it("has a tower for every project and a house for every skill", () => {
    expect(towers).toHaveLength(projects.length);
    expect(houses).toHaveLength(capabilities.length);
  });

  it("lets people through the town wall only at its gate", () => {
    const cross = (x: number) => {
      let at: Spot = [x, -8];
      for (let i = 0; i < 80; i++) at = walk("anas", at, 0, -0.1);
      return at[1];
    };
    expect(cross(pathX(-12))).toBeLessThan(-14);
    expect(cross(-10)).toBeGreaterThan(-11.5);
    expect(cross(6)).toBeGreaterThan(-11);
  });
});

describe("rooms", () => {
  it("exist behind every door, with something to use", () => {
    for (const world of worlds)
      for (const { room } of doors[world])
        expect(rooms[room].exhibits.length, room).toBeGreaterThan(0);
  });

  it("open in front of what the door promised, with room to stand", () => {
    for (const door of [...doors.anas, ...doors.muzvn00]) {
      const [spot] = arrival(door);
      const at = roam(rooms[door.room], spot, 0, 0);
      expect(far(at, spot), door.label).toBeLessThan(0.05);
      if (door.before)
        expect(rooms[door.room].exhibits.map(({ id }) => id)).toContain(
          door.before
        );
    }
  });

  it("keep every exhibit within reach of the entrance", () => {
    for (const [id, room] of Object.entries(rooms))
      for (const { id: name, stand, reach: close } of room.exhibits) {
        // Around whatever stands in the middle, on one side or the other.
        const ways = [
          [],
          [[-2.7, -4.2]],
          [[2.7, -4.2]],
          [[-2.9, -9]],
          [[2.9, -9]],
        ];
        const nearest = Math.min(
          ...ways.map((way) => {
            let at: Spot = entry;
            for (const stop of [...way, stand])
              at = head(at, stop as Spot, (from, dx, dz) =>
                roam(room, from, dx, dz)
              );
            return far(at, stand);
          })
        );
        expect(nearest, `${id} ${name}`).toBeLessThan(close);
      }
  });

  it("show the whole catalogue", () => {
    expect(rooms.projects.exhibits.map(({ id }) => id)).toEqual(
      [...projects, ...archivedPortfolios].map(({ id }) => id)
    );
    expect(rooms.skills.exhibits).toHaveLength(capabilities.length);
  });
});

describe("hidden places", () => {
  const all = [
    ...outdoors.anas,
    ...outdoors.muzvn00,
    ...Object.values(rooms).flatMap(({ exhibits }) => exhibits),
  ];
  const ways: Record<string, Spot[]> = {
    // Around the garden to its gate, around the towers, around the house.
    sword: [
      [-0.4, -22],
      [-9, -27.5],
      [-16.5, -27.5],
      [-16.5, -23.5],
    ],
    box: [
      [-1.4, -46],
      [-4.5, -51],
      [-7.6, -57],
    ],
    mask: [
      [-3.2, -15.5],
      [8, -16.6],
      [18.2, -13.5],
      [21.2, -17.5],
    ],
  };

  it("can all be found once", () => {
    const real = all.filter(({ secret, sign }) => secret && !sign);
    expect(real.map(({ secret }) => secret).sort()).toEqual([...hidden].sort());
  });

  it("can be walked to", () => {
    for (const world of worlds)
      for (const { id, secret, stand, reach: close } of outdoors[world]) {
        if (!secret) continue;
        if (!ways[id]) continue;
        let at: Spot = [pathX(ways[id][0][1], world), ways[id][0][1]];
        for (const stop of [...ways[id], stand])
          at = head(at, stop, (from, dx, dz) => walk(world, from, dx, dz));
        expect(far(at, stand), id).toBeLessThan(close);
      }
  });

  it("do not let anybody into the garden from the front", () => {
    let at: Spot = [-16.5, -13.8];
    for (let i = 0; i < 80; i++) at = walk("anas", at, 0, -0.1);
    expect(at[1]).toBeGreaterThan(-15.5);
  });
});

describe("the wardrobe", () => {
  it("only accepts clothes that exist", () => {
    expect(asLook(null)).toEqual(plain);
    expect(asLook("[]")).toEqual(plain);
    expect(asLook({ clothes: "toString", hat: 4, mask: false })).toEqual({
      ...plain,
      mask: false,
    });
    expect(asLook({ clothes: "haori", dye: "ink" })).toMatchObject({
      clothes: "haori",
      dye: "ink",
    });
  });

  it("shows one set of clothes, and what was found", () => {
    const bare = worn({ ...plain, clothes: "hoodie" }, []);
    expect(bare.has("hoodie")).toBe(true);
    expect(Object.keys(clothes.coat.layers).some((l) => bare.has(l))).toBe(
      false
    );
    expect(bare.has("mask") || bare.has("sheath")).toBe(false);
    const found = worn(plain, ["mask", "sword"]);
    expect(found.has("mask") && found.has("sheath")).toBe(true);
    expect(worn({ ...plain, mask: false }, ["mask"]).has("mask")).toBe(false);
  });

  it("finds a free side for the camera at the start of every world", () => {
    for (const world of worlds) {
      const side = openSide(world, start, 0, 4);
      for (let away = 0.8; away <= 4; away += 0.4)
        for (const thing of solids[world])
          expect(
            push(
              thing,
              start[0] + Math.sin(side) * away,
              start[1] + Math.cos(side) * away,
              0.35
            )
          ).toBeFalsy();
    }
  });
});

describe("conversations", () => {
  it("are written for every guide, and every reply leads somewhere", () => {
    for (const world of worlds)
      for (const { id } of villages[world]) {
        const lines = talks[world][id];
        const seen = new Set(["hello"]);
        for (const name of seen)
          for (const reply of lines[name].replies)
            if ("to" in reply) {
              expect(lines[reply.to], `${id} ${reply.to}`).toBeDefined();
              seen.add(reply.to);
            }
        expect([...seen].sort()).toEqual(Object.keys(lines).sort());
        const acts = Object.values(lines).flatMap(({ replies }) => replies);
        expect(
          acts.some((reply) => "act" in reply && reply.act === "enter")
        ).toBe(true);
      }
  });
});

describe("hidden things", () => {
  it("hides at least fifteen in each world", () => {
    for (const world of worlds)
      expect(
        hidden.filter((secret) => secrets[secret].world === world).length
      ).toBeGreaterThanOrEqual(15);
  });
  it("lies where one can walk up to it, away from doors and guides", () => {
    for (const [id, { world, at }] of trinkets) {
      const [side, near, end] = reach[world];
      expect(Math.abs(at[0]), id).toBeLessThan(side - 1);
      expect(at[1], id).toBeLessThan(near - 1);
      expect(at[1], id).toBeGreaterThan(end + 1);
      expect(
        solids[world].some((thing) => push(thing, ...at, 0.5)),
        id
      ).toBe(false);
      for (const door of doors[world])
        expect(far(door.at, at), id).toBeGreaterThan(2.5);
      for (const { guide } of villages[world])
        expect(far(guide, at), id).toBeGreaterThan(3);
      for (const other of outdoors[world])
        if (other.id !== id)
          expect(far(other.stand, at), `${id} ${other.id}`).toBeGreaterThan(3);
    }
  });
  it("can each be reached on foot from the start", () => {
    for (const world of worlds) {
      // Every half metre one can step to from the start, around everything solid.
      const key = ([x, z]: Spot) => `${Math.round(x * 2)} ${Math.round(z * 2)}`;
      const seen = new Set([key(start)]);
      const open: Spot[] = [start];
      while (open.length) {
        const at = open.pop()!;
        for (const [dx, dz] of [
          [0.5, 0],
          [-0.5, 0],
          [0, 0.5],
          [0, -0.5],
        ]) {
          const to = walk(world, at, dx, dz);
          if (far(to, [at[0] + dx, at[1] + dz]) > 0.05 || seen.has(key(to)))
            continue;
          seen.add(key(to));
          open.push(to);
        }
      }
      for (const [id, trinket] of trinkets.filter(
        ([, t]) => t.world === world
      )) {
        const [x, z] = trinket.at;
        const near = [...seen].some((cell) => {
          const [i, j] = cell.split(" ").map(Number);
          return Math.hypot(i / 2 - x, j / 2 - z) < 1.2;
        });
        expect(near, id).toBe(true);
      }
    }
  });
});
