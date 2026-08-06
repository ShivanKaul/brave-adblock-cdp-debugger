import { build } from "esbuild";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(root, "dist");
const minify = process.argv.includes("--minify");

const ENTRY_POINTS = ["src/background.ts", "src/popup.ts", "src/viewer.ts"];
const STATIC = ["popup.html", "viewer.html", "feed.css", "icons"];

function readJson(path) {
  return JSON.parse(readFileSync(resolve(root, path), "utf8"));
}

async function main() {
  const manifest = readJson("manifest.json");
  const pkg = readJson("package.json");
  if (manifest.version !== pkg.version) {
    throw new Error(
      `Version mismatch: manifest.json is ${manifest.version} but package.json is ${pkg.version}`
    );
  }

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  await build({
    entryPoints: ENTRY_POINTS.map((e) => resolve(root, e)),
    bundle: true,
    format: "esm",
    target: "chrome110",
    minify,
    legalComments: "none",
    outdir: outDir
  });
  console.log(`Built ${ENTRY_POINTS.length} entry points${minify ? " (minified)" : ""}`);

  writeFileSync(
    resolve(outDir, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`
  );
  for (const file of STATIC) {
    cpSync(resolve(root, file), resolve(outDir, file), {
      recursive: true,
      filter: (src) => !src.endsWith(".svg")
    });
  }

  console.log(`Load unpacked from ${outDir}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
