import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const hostEnvPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'grafana-host.env');

export function loadHostOtelEnv(): string {
  return fs.readFileSync(hostEnvPath, 'utf8');
}
