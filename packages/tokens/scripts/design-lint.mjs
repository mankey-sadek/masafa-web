// سقف القيم المكتوبة بالإيد بدل رموز التصميم (ألوان hex، text-[Npx]، rounded-[Npx]).
// الأرقام في design-lint-baseline.json تنزل بس: أي تغيير يزوّدها يفشل.
//   node packages/tokens/scripts/design-lint.mjs            → فحص
//   node packages/tokens/scripts/design-lint.mjs --update   → يكتب العدد الحالي (بعد ما تشيل قيم حرة)
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const tokens = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = join(tokens, "..", "..");
const baselinePath = join(tokens, "design-lint-baseline.json");
const roots = { admin: "apps/admin/src", merchant: "apps/merchant/src", ui: "packages/ui/src" };
const rules = {
  rawColor: /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-fA-F-])/g,
  rawFontSize: /\btext-\[\d+px\]/g,
  rawRadius: /\brounded-\[\d+px\]/g,
};

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* files(p);
    else if (/\.(tsx|ts|css)$/.test(name) && !/\.(test|spec)\./.test(name)) yield p;
  }
}

const now = {};
for (const [key, rel] of Object.entries(roots)) {
  now[key] = Object.fromEntries(Object.keys(rules).map((r) => [r, 0]));
  for (const f of files(join(repo, rel))) {
    const src = readFileSync(f, "utf8");
    for (const [r, re] of Object.entries(rules)) now[key][r] += (src.match(re) ?? []).length;
  }
}

if (process.argv.includes("--update")) {
  writeFileSync(baselinePath, JSON.stringify(now, null, 2) + "\n");
  console.log("baseline updated", now);
  process.exit(0);
}
const base = JSON.parse(readFileSync(baselinePath, "utf8"));
const over = [];
for (const [k, counts] of Object.entries(now))
  for (const [r, n] of Object.entries(counts)) {
    const max = base[k]?.[r] ?? 0;
    if (n > max) over.push(`${k} ${r}: ${n} > ${max}`);
    else if (n < max) console.log(`lower the baseline: ${k} ${r} ${n} (was ${max}) → --update`);
  }
if (over.length) {
  console.error("Use design tokens (bg-brand, text-body, rounded-md…) instead of raw values:\n" + over.join("\n"));
  process.exit(1);
}
console.log("design lint ok");
