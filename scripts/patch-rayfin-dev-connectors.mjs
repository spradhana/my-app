/**
 * Re-apply after `npm install`: keep connectors on the rayfin-dev redirect
 * settings patch so Cat-B connectors (e.g. salesmodel) are not wiped.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = path.join(
  root,
  'node_modules/@microsoft/rayfin-cli/dist/local-services/dev/fabric-dev-provider.js'
);

if (!existsSync(target)) {
  console.warn('patch-rayfin-dev-connectors: rayfin-cli not installed; skip');
  process.exit(0);
}

const marker =
  'connectors: config.connectors,\n                            label: \'runtime-settings-patch\'';
const needle = `await workload.applyRuntimeSettings(target.workload, {
                            services,
                            label: 'runtime-settings-patch',
                        });`;
const replacement = `await workload.applyRuntimeSettings(target.workload, {
                            services,
                            connectors: config.connectors,
                            label: 'runtime-settings-patch',
                        });`;

const source = readFileSync(target, 'utf8');
if (source.includes(marker)) {
  console.log('patch-rayfin-dev-connectors: already applied');
  process.exit(0);
}
if (!source.includes(needle)) {
  console.warn(
    'patch-rayfin-dev-connectors: expected snippet not found; CLI may have changed'
  );
  process.exit(0);
}

writeFileSync(target, source.replace(needle, replacement), 'utf8');
console.log('patch-rayfin-dev-connectors: applied');
