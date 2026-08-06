import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const bump = process.argv[2];

function run(command, args, capture = false) {
  return execFileSync(command, args, {
    cwd: root,
    encoding: "utf8",
    stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit"
  });
}

function fail(message) {
  throw new Error(message);
}

function readJson(path) {
  return JSON.parse(readFileSync(resolve(root, path), "utf8"));
}

function nextVersion(current, requested) {
  if (/^\d+\.\d+\.\d+$/.test(requested)) {
    return requested;
  }

  if (!/^\d+\.\d+\.\d+$/.test(current)) {
    fail(`Invalid current version: ${current}`);
  }
  const [major, minor, patch] = current.split(".").map(Number);
  if (requested === "major") {
    return `${major + 1}.0.0`;
  }
  if (requested === "minor") {
    return `${major}.${minor + 1}.0`;
  }
  return `${major}.${minor}.${patch + 1}`;
}

function writeManifestVersion(version) {
  const path = resolve(root, "manifest.json");
  const manifest = readJson("manifest.json");
  manifest.version = version;
  writeFileSync(path, `${JSON.stringify(manifest, null, 2)}\n`);
}

function main() {
  if (!bump || !/^(patch|minor|major|\d+\.\d+\.\d+)$/.test(bump)) {
    fail("Use: npm run release -- patch|minor|major|x.y.z");
  }
  if (run("git", ["status", "--porcelain"], true).trim()) {
    fail("Commit or stash changes before releasing");
  }

  run("gh", ["auth", "status"], true);

  const pkg = readJson("package.json");
  const manifest = readJson("manifest.json");
  if (pkg.version !== manifest.version) {
    fail("package.json and manifest.json versions do not match");
  }

  const version = nextVersion(pkg.version, bump);
  const tag = `v${version}`;
  if (run("git", ["tag", "--list", tag], true).trim()) {
    fail(`${tag} already exists`);
  }

  run("npm", ["version", version, "--no-git-tag-version"], true);
  writeManifestVersion(version);
  run("npm", ["run", "build"]);
  run("git", ["add", "package.json", "package-lock.json", "manifest.json"]);
  run("git", ["commit", "-m", `Release ${tag}`]);
  run("git", ["tag", "-a", "-m", tag, tag]);
  run("git", ["push", "--atomic", "origin", "HEAD", tag]);
  run("gh", [
    "release",
    "create",
    tag,
    resolve(root, `dist-pkg/${pkg.name}-${version}.zip`),
    "--title",
    tag,
    "--generate-notes"
  ]);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
