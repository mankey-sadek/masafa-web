// يولّد أنواع TypeScript من عقود OpenAPI المنسوخة من platform-services/contracts/openapi.
// لتحديث العقود: انسخ ملفات yaml الجديدة إلى openapi/ ثم شغّل: pnpm --filter @masafa/api gen
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const bin = join(root, "node_modules", ".bin", "openapi-typescript");
for (const file of readdirSync(join(root, "openapi"))) {
  if (!file.endsWith(".yaml") || file.startsWith("_")) continue;
  const name = file.replace(/\.yaml$/, "");
  execFileSync(bin, [join(root, "openapi", file), "-o", join(root, "src", "schema", `${name}.d.ts`)], { stdio: "inherit" });
}
