// Regenerates PNG icons from icons/icon.svg (macOS: qlmanage + sips).
import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const iconsDir = resolve(root, "icons");
const svg = resolve(iconsDir, "icon.svg");
const SIZES = [16, 32, 48, 128];

// qlmanage anchors the SVG at its intrinsic size top-left, so icon.svg is
// authored at width/height 512 to fill a 512 thumbnail. Downscale from that.
execFileSync("qlmanage", ["-t", "-s", "512", "-o", iconsDir, svg], {
  stdio: "ignore"
});
const master = resolve(iconsDir, "icon.svg.png");
for (const size of SIZES) {
  execFileSync(
    "sips",
    ["-z", String(size), String(size), master, "--out",
     resolve(iconsDir, `icon${size}.png`)],
    { stdio: "ignore" }
  );
}
rmSync(master, { force: true });
execFileSync("cp", [
  resolve(iconsDir, "icon128.png"),
  resolve(root, "store", "store-icon-128.png")
]);
console.log(`Generated icon${SIZES.join(", icon")} + store-icon-128 from icon.svg`);
