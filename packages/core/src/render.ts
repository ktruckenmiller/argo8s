import { App } from 'cdk8s';
import * as fs from 'fs';
import * as path from 'path';
import type { AppsetOptions } from './schema';
import { createApplicationSet } from './appset';

function listManifestFiles(directory: string): string[] {
  return fs.readdirSync(directory)
    .filter((file) => file.endsWith('.yaml') || file.endsWith('.yml'))
    .map((file) => path.join(directory, file))
    .sort();
}

/**
 * Render manifests to YAML string
 */
export function renderManifests(options: AppsetOptions): string {
  const app = new App();
  createApplicationSet(app, options);

  return app.synthYaml();
}

/**
 * Render manifests to files in output directory
 */
export function renderManifestsToFile(
  options: AppsetOptions,
  outputDir: string,
  fileName?: string
): string[] {
  const app = new App({ outdir: outputDir });
  createApplicationSet(app, options);

  app.synth();

  const generatedFiles = listManifestFiles(outputDir);
  if (!fileName) {
    return generatedFiles;
  }

  const targetPath = path.join(outputDir, fileName);
  const combinedManifest = generatedFiles
    .filter((file) => file !== targetPath)
    .map((file) => fs.readFileSync(file, 'utf8').trim())
    .filter(Boolean)
    .join('\n---\n');

  fs.writeFileSync(targetPath, combinedManifest.endsWith('\n') ? combinedManifest : `${combinedManifest}\n`);

  return [targetPath];
}

/**
 * Render manifests for specific environment
 */
export function renderEnvironmentManifests(
  options: AppsetOptions,
  environmentName: string,
  outputPath: string
): void {
  const env = options.environments.find(e => e.name === environmentName);
  if (!env) {
    throw new Error(`Environment '${environmentName}' not found`);
  }

  const singleEnvOptions = {
    ...options,
    environments: [env],
  };

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, renderManifests(singleEnvOptions));
}
