import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const collectorYamlPath = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  'grafana-collector.yaml'
);

export function loadGrafanaCollectorConfig(): string {
  return fs.readFileSync(collectorYamlPath, 'utf8');
}
