import type { World } from "../../../lib/catalog/world";

/** A small thing lying somewhere outdoors, see scripts/worlds/trinkets.py. */
type Trinket = {
  world: World;
  name: string;
  says: string;
  /** What the key does, said when one stands close. */
  label: string;
  at: readonly [x: number, z: number];
  yaw: number;
};
const anas = (
  name: string,
  says: string,
  label: string,
  at: Trinket["at"],
  yaw: number
): Trinket => ({ world: "anas", name, says, label, at, yaw });
const muzvn00 = (...args: Parameters<typeof anas>): Trinket => ({
  ...anas(...args),
  world: "muzvn00",
});

const placed = {
  duck: anas(
    "The debugging duck",
    "Tell it what your code should do. Halfway through the sentence you see the bug. Works every time.",
    "Pick up the duck",
    [-7.6, 3.2],
    0.6
  ),
  teapot: anas(
    "Tea for the road",
    "Mint, green tea and far too much sugar. Nobody in Morocco says no to the third glass.",
    "Pour a glass",
    [-7.2, -40],
    2.2
  ),
  slipper: anas(
    "One babouche",
    "Somebody is hopping home on one foot. Anas says it was not him.",
    "Pick up the slipper",
    [-15.5, -41.2],
    1.1
  ),
  lamp: anas(
    "The lamp",
    "You rubbed it. No genie, only a note: “Wishes are out of scope for this sprint.”",
    "Rub the lamp",
    [8.6, -88.4],
    -0.7
  ),
  floppy: anas(
    "1.44 megabytes",
    "The first version of this site. Today not even the favicon would fit.",
    "Pick up the floppy disk",
    [-8.9, -107.6],
    0.3
  ),
  esc: anas(
    "The Esc key",
    "Lost in the sand. That explains why nobody ever leaves this desert.",
    "Pick up the key",
    [12.5, -26.5],
    0.5
  ),
  mug: anas(
    "The fourth coffee",
    "Half full and long cold. The other three went into the code.",
    "Pick up the mug",
    [-6.6, -99.4],
    2.6
  ),
  compass: anas(
    "A compass",
    "It points north. Also, a little, at the next deadline.",
    "Pick up the compass",
    [-14, -134],
    0.9
  ),
  hourglass: anas(
    "Sand inside sand",
    "Time is hard to tell in a desert. Anas still answers within a day.",
    "Turn the hourglass",
    [15, -142],
    0.2
  ),
  fossil: anas(
    "An ammonite",
    "Four hundred million years old, and Morocco is full of them. Still younger than some legacy code.",
    "Dig out the fossil",
    [-20.8, -68.5],
    1.7
  ),
  scarab: anas(
    "A bug, caught",
    "So they can be caught after all. Anas keeps this one as proof.",
    "Catch the bug",
    [21.5, -41],
    -1.2
  ),
  camel: anas(
    "A carved camel",
    "Palm wood from the oasis. It will not move for fewer than three dates.",
    "Pick up the camel",
    [16.5, -116],
    -2.2
  ),
  semicolon: anas(
    "Two pebbles; one semicolon",
    "JavaScript says you may leave it out. The desert kept it anyway.",
    "Pick up the pebbles",
    [2.8, -144.6],
    0.4
  ),
  pad: muzvn00(
    "The controller",
    "Three percent battery and still warm. Somebody is respawning.",
    "Pick up the controller",
    [7.6, -0.8],
    0.8
  ),
  maneki: muzvn00(
    "The beckoning cat",
    "It waves at everybody all night long and calls it networking.",
    "Wave back",
    [1.8, -31.4],
    -0.4
  ),
  umbrella: muzvn00(
    "A paper umbrella",
    "Somebody forgot it. The rain did not.",
    "Pick up the umbrella",
    [-11, -3],
    2.4
  ),
  ramen: muzvn00(
    "Ramen, still hot",
    "Nobody leaves ramen behind. Unless the match just started.",
    "Take a sip",
    [-9.4, -24.4],
    1.3
  ),
  crane: muzvn00(
    "A paper crane",
    "Fold a thousand and you get one wish. This is number one.",
    "Pick up the crane",
    [12, -40],
    -0.9
  ),
  daruma: muzvn00(
    "Daruma",
    "One eye is painted when a wish is made. The other waits until the channel reaches its goal.",
    "Pick up the daruma",
    [-11.5, -36.5],
    0.5
  ),
  token: muzvn00(
    "An arcade token",
    "Insert coin. Not needed here: everything in this world is free to play.",
    "Pick up the token",
    [10.5, -56],
    1.9
  ),
  headset: muzvn00(
    "The spare headset",
    "Muzvn00's second pair. It has heard every clutch and every excuse.",
    "Pick up the headset",
    [-12.5, -60],
    -0.6
  ),
  lotus: muzvn00(
    "A lotus",
    "It grows out of the mud and stays clean. Good advice for any comment section.",
    "Touch the lotus",
    [14.5, -13],
    0
  ),
  tanuki: muzvn00(
    "Tanuki",
    "Big hat, bigger belly, a bottle for luck. He swears he is not a raccoon.",
    "Bow to the tanuki",
    [-10.6, -51.5],
    0.9
  ),
  can: muzvn00(
    "An empty can",
    "That explains the stream at four in the morning.",
    "Pick up the can",
    [6.5, -64],
    1.4
  ),
  card: muzvn00(
    "A flower card",
    "The moon over the grass, the card of a quiet night. A game far older than any console.",
    "Pick up the card",
    [17.5, -48],
    -1.6
  ),
  lantern: muzvn00(
    "A floating lantern",
    "It carries one wish across the water: “No lag.”",
    "Read the wish",
    [-7.5, 5.5],
    0.3
  ),
} satisfies Record<string, Trinket>;

/** What is hidden in the two worlds, where, and what finding it says. */
export const secrets = {
  sword: {
    world: "anas",
    name: "The walled garden",
    says: "Wisteria, silence, and a sword that waited for somebody curious. It is yours now.",
  },
  box: {
    world: "anas",
    name: "The box that knocks",
    says: "Somebody small looked out, said “Hm!” and went back to sleep.",
  },
  stone: {
    world: "muzvn00",
    name: "One clean cut",
    says: "Some people train for two years to do that. You pressed one key.",
  },
  mask: {
    world: "muzvn00",
    name: "The missing mask",
    says: "Festival rules: nobody knows who you are now. Not even recruiters. “Customize character” takes it off again.",
  },
  ...placed,
} satisfies Record<string, { world: World; name: string; says: string }>;
export type Secret = keyof typeof secrets;
export const hidden = Object.keys(secrets) as Secret[];
export const trinkets = Object.entries(placed) as [
  keyof typeof placed,
  Trinket,
][];

const key = "portfolio-found";
/** Storage can be closed or filled with anything, so only known names count. */
export function recall(): Secret[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(saved)
      ? hidden.filter((secret) => saved.includes(secret))
      : [];
  } catch {
    return [];
  }
}
export function remember(found: Secret[]) {
  try {
    localStorage.setItem(key, JSON.stringify(found));
  } catch {
    // Private windows forget, and that is fine.
  }
}
