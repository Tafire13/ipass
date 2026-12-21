/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "..");
const monacoPkgPath = path.join(
  projectRoot,
  "node_modules",
  "monaco-editor",
  "package.json",
);
const sourceDir = path.join(
  projectRoot,
  "node_modules",
  "monaco-editor",
  "min",
  "vs",
);
const targetRoot = path.join(projectRoot, "public", "monaco");
const targetDir = path.join(targetRoot, "vs");
const stampPath = path.join(targetRoot, ".version");

if (!fs.existsSync(sourceDir) || !fs.existsSync(monacoPkgPath)) {
  console.warn("monaco-editor not installed yet; skipping public/monaco copy.");
  process.exit(0);
}

const monacoVersion = JSON.parse(fs.readFileSync(monacoPkgPath, "utf8")).version;
const currentStamp = fs.existsSync(stampPath)
  ? fs.readFileSync(stampPath, "utf8").trim()
  : "";

if (currentStamp === monacoVersion && fs.existsSync(path.join(targetDir, "loader.js"))) {
  process.exit(0);
}

fs.rmSync(targetDir, { recursive: true, force: true });
fs.mkdirSync(targetRoot, { recursive: true });
fs.cpSync(sourceDir, targetDir, { recursive: true });
fs.writeFileSync(stampPath, `${monacoVersion}\n`, "utf8");
console.log(`Copied monaco-editor@${monacoVersion} static assets to public/monaco/vs`);
