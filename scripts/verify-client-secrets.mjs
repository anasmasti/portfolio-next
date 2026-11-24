import fs from "node:fs";
import path from "node:path";
if (fs.existsSync(".env.local")) process.loadEnvFile(".env.local");
const secret = process.env.CONTACT_API_KEY;
let checked = 0;
function inspect(directory) {
  for (const file of fs.readdirSync(directory, { withFileTypes: true })) {
    const target = path.join(directory, file.name);
    if (file.isDirectory()) inspect(target);
    else if (/\.(js|css|json|map)$/.test(file.name)) {
      checked++;
      if (
        secret &&
        fs.readFileSync(target).includes(Buffer.from(secret))
      )
        throw new Error(
          "Server credential found in a public build asset; value withheld."
        );
    }
  }
}
inspect(".next/static");
console.log(
  `Checked ${checked} public build assets: ${secret ? "configured delivery key not found" : "no local delivery key configured"}.`
);
