// Merges two OpenAPI documents into ./openapi.json.
// The base document wins; operations and schemas that only exist in the extra one are added.
// Usage: node scripts/merge-openapi.mjs <base.json> <extra.json>
import { readFileSync, writeFileSync } from 'node:fs';

const [basePath, extraPath] = process.argv.slice(2);
if (!basePath || !extraPath) {
  console.error('Usage: node scripts/merge-openapi.mjs <base.json> <extra.json>');
  process.exit(1);
}

const base = JSON.parse(readFileSync(basePath, 'utf8'));
const extra = JSON.parse(readFileSync(extraPath, 'utf8'));
const added = [];

for (const [path, ops] of Object.entries(extra.paths ?? {})) {
  base.paths[path] ??= {};
  for (const [method, op] of Object.entries(ops)) {
    if (!base.paths[path][method]) {
      base.paths[path][method] = op;
      added.push(`${method.toUpperCase()} ${path}`);
    }
  }
}

for (const [name, schema] of Object.entries(extra.components?.schemas ?? {})) {
  base.components.schemas[name] ??= schema;
}

// The client middleware (src/lib/api/client.ts) adds Idempotency-Key to every write,
// so call sites shouldn't have to pass it.
for (const ops of Object.values(base.paths)) {
  for (const op of Object.values(ops)) {
    if (Array.isArray(op?.parameters)) {
      op.parameters = op.parameters.filter((p) => !(p.in === 'header' && p.name?.toLowerCase() === 'idempotency-key'));
    }
  }
}

writeFileSync(new URL('../openapi.json', import.meta.url), `${JSON.stringify(base, null, 2)}\n`);
console.log(`Wrote openapi.json. Added from extra: ${added.join(', ') || 'nothing'}`);
