/**
 * Exports OpenAPI JSON from the running server build.
 * Usage:
 *   npm run build
 *   node dist/scripts/export-openapi.js   (after compiling scripts) OR
 *   npx tsx scripts/export-openapi.ts
 *
 * Note: requires the server to be buildable. This script imports the server builder
 * but does NOT connect to DB/Redis; it only generates the OpenAPI schema via Fastify swagger.
 */
import { buildServer } from '../src/api/server';
import fs from 'fs';
import path from 'path';

async function main() {
  // Minimal env defaults for schema generation
  process.env.SKIP_DB_CONNECT = 'true';
  const app = await buildServer();
  await app.ready();
  const spec = app.swagger();
  const out = path.resolve(process.cwd(), 'openapi.json');
  fs.writeFileSync(out, JSON.stringify(spec, null, 2));
  console.log(`OpenAPI exported to ${out}`);
  await app.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
