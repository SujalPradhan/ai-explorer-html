import { build } from "esbuild";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const exams = ["as1", "as2", "as3", "as4", "p1"].map((short) => ({ short, quiz: `aix-2026-11-${short}` }));

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

cpSync(join(root, "content"), dist, { recursive: true });
cpSync(join(root, "config.js"), join(dist, "config.js"));
writeFileSync(join(dist, ".nojekyll"), "");

await build({
  entryPoints: [
    join(root, "src/exam.js"),
    join(root, "src/score.js"),
    ...exams.flatMap(({ quiz }) => [join(root, `src/exam-${quiz}.js`), join(root, `src/exam-${quiz}.info.js`)]),
  ],
  external: ["./exam-*.js"],
  bundle: true,
  minify: true,
  format: "esm",
  outdir: dist,
  logLevel: "warning",
});

const page = (name, vars) =>
  readFileSync(join(root, "pages", name), "utf8").replace(/\{\{(\w+)\}\}/g, (_, key) => vars[key] ?? `{{${key}}}`);

writeFileSync(join(dist, "score.html"), page("score.html", { ROOT: "./" }));

for (const { short, quiz } of exams) {
  mkdirSync(join(dist, quiz));
  writeFileSync(join(dist, quiz, "index.html"), page("exam.html", { ROOT: "../", QUIZ: quiz }));
  mkdirSync(join(dist, short));
  writeFileSync(join(dist, short, "index.html"), page("redirect.html", { TARGET: `../${quiz}/` }));
}

if (!existsSync(join(dist, "index.html"))) throw new Error("content/index.html missing from dist");
console.log(`Built ${exams.length} exams into ${dist}`);
