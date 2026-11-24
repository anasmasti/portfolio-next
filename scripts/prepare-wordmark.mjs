import fs from "node:fs";
import opentype from "opentype.js";
const bytes = fs.readFileSync("public/fonts/cinzel.ttf");
const font = opentype.parse(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
);
const glyphs = {};
const n = (value) => Math.round(value * 100) / 100;
for (const char of new Set("Anas MastiMuzvn0.")) {
  const glyph = font.charToGlyph(char);
  const outline = [];
  for (const cmd of glyph.getPath(0, 0, 1000).commands) {
    if (cmd.type === "M" || cmd.type === "L")
      outline.push(cmd.type.toLowerCase(), n(cmd.x), n(-cmd.y));
    if (cmd.type === "Q")
      outline.push("q", n(cmd.x), n(-cmd.y), n(cmd.x1), n(-cmd.y1));
    if (cmd.type === "C")
      outline.push(
        "b",
        n(cmd.x),
        n(-cmd.y),
        n(cmd.x1),
        n(-cmd.y1),
        n(cmd.x2),
        n(-cmd.y2)
      );
  }
  // Website-specific numeric zero: add an integrated slash to its extrusion.
  if (char === "0")
    outline.push(
      "m",
      110,
      120,
      "l",
      145,
      100,
      "l",
      505,
      600,
      "l",
      470,
      620,
      "l",
      110,
      120
    );
  glyphs[char] = {
    ha: n((glyph.advanceWidth * 1000) / font.unitsPerEm),
    x_min: 0,
    x_max: 1000,
    o: outline.join(" "),
  };
}
fs.writeFileSync(
  "public/fonts/cinzel-three.json",
  JSON.stringify({
    glyphs,
    familyName: "Cinzel website adaptation",
    resolution: 1000,
    boundingBox: { yMin: -200, yMax: 1000 },
    underlineThickness: 50,
    original_font_information: { license: "SIL OFL 1.1; see cinzel-OFL.txt" },
  })
);
console.log("Prepared extruded website wordmark with slashed numeric zeros.");
