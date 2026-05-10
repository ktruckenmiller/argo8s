import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  renderEnvironmentManifests,
  renderManifests,
  renderManifestsToFile,
} from './render';

const baseOptions = {
  appName: 'payments',
  repoUrl: 'https://github.com/example/payments',
  namespace: 'platform',
  environments: [
    {
      name: 'development',
      values: {
        replicas: 1,
      },
    },
    {
      name: 'production',
      values: {
        replicas: 3,
      },
    },
  ],
} as const;

const tempDirectories: string[] = [];

function createTempDir(): string {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'argo8s-render-'));
  tempDirectories.push(directory);
  return directory;
}

afterEach(() => {
  for (const directory of tempDirectories.splice(0)) {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

describe('render helpers', () => {
  it('renders manifests to a YAML string', () => {
    const yaml = renderManifests(baseOptions);

    expect(yaml).toContain('kind: ApplicationSet');
    expect(yaml).toContain('name: payments');
  });

  it('renders manifests to files and supports consolidation', () => {
    const outputDir = createTempDir();

    const generatedFiles = renderManifestsToFile(baseOptions, outputDir);
    expect(generatedFiles.length).toBeGreaterThan(0);
    expect(fs.existsSync(generatedFiles[0])).toBe(true);

    const [combinedFile] = renderManifestsToFile(baseOptions, outputDir, 'combined.yaml');
    expect(combinedFile).toBe(path.join(outputDir, 'combined.yaml'));
    expect(fs.readFileSync(combinedFile, 'utf8')).toContain('kind: ApplicationSet');
  });

  it('renders a single environment to the requested output path', () => {
    const outputDir = createTempDir();
    const outputPath = path.join(outputDir, 'production-only.yaml');

    renderEnvironmentManifests(baseOptions, 'production', outputPath);

    const yaml = fs.readFileSync(outputPath, 'utf8');
    expect(yaml).toContain('kind: ApplicationSet');
    expect(yaml).toContain('environment: production');
    expect(yaml).not.toContain('environment: development');
  });
});
