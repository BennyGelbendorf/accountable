// Looks for secrets in the git history and in the files of this folder, with gitleaks.
// With --staged, looks only at what is about to be committed.
// Downloads gitleaks the first time, and checks that it is the release we expect.
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const windows = process.platform === "win32";

// To update: change the version, and copy the checksums from the release's checksums.txt.
const VERSION = "8.30.1";
const ARCHIVES = {
  "darwin-arm64": ["darwin_arm64.tar.gz", "b40ab0ae55c505963e365f271a8d3846efbc170aa17f2607f13df610a9aeb6a5"],
  "darwin-x64": ["darwin_x64.tar.gz", "dfe101a4db2255fc85120ac7f3d25e4342c3c20cf749f2c20a18081af1952709"],
  "linux-arm64": ["linux_arm64.tar.gz", "e4a487ee7ccd7d3a7f7ec08657610aa3606637dab924210b3aee62570fb4b080"],
  "linux-x64": ["linux_x64.tar.gz", "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb"],
  "win32-arm64": ["windows_arm64.zip", "b95f5e4f5c425cedca7ee203d9afd29597e692c4924a12ed42f970537c72cc0f"],
  "win32-x64": ["windows_x64.zip", "d29144deff3a68aa93ced33dddf84b7fdc26070add4aa0f4513094c8332afc4e"],
};

const folder = join(root, ".cache", `gitleaks-${VERSION}`);
const program = join(folder, windows ? "gitleaks.exe" : "gitleaks");

async function download() {
  const platform = `${process.platform}-${process.arch}`;
  if (!ARCHIVES[platform]) throw new Error(`There is no gitleaks download for ${platform}`);
  const [name, checksum] = ARCHIVES[platform];
  console.log(`Downloading gitleaks ${VERSION}`);
  const address = `https://github.com/gitleaks/gitleaks/releases/download/v${VERSION}/gitleaks_${VERSION}_${name}`;
  const response = await fetch(address);
  if (!response.ok) throw new Error(`gitleaks couldn't be downloaded: ${response.status} from ${address}`);
  const content = Buffer.from(await response.arrayBuffer());
  if (createHash("sha256").update(content).digest("hex") !== checksum) {
    throw new Error("The gitleaks download doesn't match its checksum, so it wasn't used");
  }
  mkdirSync(folder, { recursive: true });
  const archive = join(folder, name);
  writeFileSync(archive, content);
  // Windows has its own tar, which reads zip files. The one in Git Bash doesn't.
  const tar = windows ? join(process.env.SystemRoot, "System32", "tar.exe") : "tar";
  const { status } = spawnSync(tar, ["-xf", archive, "-C", folder, basename(program)], { stdio: "inherit" });
  rmSync(archive);
  if (status !== 0 || !existsSync(program)) throw new Error("gitleaks couldn't be unpacked");
}

/** Resolves to whether nothing was found. Secrets themselves are never printed. */
function scan(...args) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, [...args, "--redact", "--verbose", "--no-banner"], { cwd: root, stdio: "inherit" });
    child.once("error", reject);
    child.once("exit", (code) => resolve(code === 0));
  });
}

if (!existsSync(program)) await download();
const results = await Promise.all(
  process.argv.includes("--staged")
    ? [scan("git", "--staged", ".")]
    : [scan("git", "."), scan("dir", ".", "--config", join(root, "scripts", "gitleaks-files.toml"))],
);
process.exitCode = results.every(Boolean) ? 0 : 1;
