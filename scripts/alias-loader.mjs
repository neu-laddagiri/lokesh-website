import { existsSync } from "node:fs";
import { dirname, resolve as resolvePath } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/**
 * A resolve hook so Node can run the repo's TypeScript directly, with no extra
 * dependency. It maps the "@/..." alias to src/ and adds the ".ts" extension
 * that the source omits. Registered by scripts/register-alias.mjs.
 */
const root = resolvePath(dirname(fileURLToPath(import.meta.url)), "..");

function withExtension(path) {
  for (const candidate of [path, `${path}.ts`, `${path}/index.ts`]) {
    if (existsSync(candidate) && /\.ts$/.test(candidate)) return candidate;
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  let target = null;
  if (specifier.startsWith("@/")) {
    target = withExtension(resolvePath(root, "src", specifier.slice(2)));
  } else if (
    (specifier.startsWith("./") || specifier.startsWith("../")) &&
    context.parentURL?.startsWith("file:")
  ) {
    const parent = dirname(fileURLToPath(context.parentURL));
    target = withExtension(resolvePath(parent, specifier));
  }
  if (target) {
    return { url: pathToFileURL(target).href, shortCircuit: true };
  }
  return nextResolve(specifier, context);
}
