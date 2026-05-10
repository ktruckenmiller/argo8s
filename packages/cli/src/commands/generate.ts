import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';
import chalk from 'chalk';
import {
  DEFAULT_CONFIG_BASENAME,
  getEnvironmentNames,
  loadConfig,
  resolveConfigPath,
} from '@ktruckenmiller/argo8s-core';

function hasSynthScript(appDir: string): boolean {
  const packageJsonPath = path.join(appDir, 'package.json');
  if (!fs.existsSync(packageJsonPath)) {
    return false;
  }

  try {
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8')) as {
      scripts?: Record<string, string>;
    };
    return Boolean(packageJson.scripts?.synth);
  } catch {
    return false;
  }
}

function listGeneratedManifestFiles(outputDir: string): string[] {
  if (!fs.existsSync(outputDir)) {
    return [];
  }

  return fs.readdirSync(outputDir)
    .filter((file) => file.endsWith('.yaml') || file.endsWith('.yml'))
    .map((file) => path.join(outputDir, file))
    .sort();
}

export async function generateCommand(options: {
  env?: string[];
  out?: string;
  config?: string;
  appDir?: string;
}) {
  const {
    env = [],
    out = './dist',
    config = `./${DEFAULT_CONFIG_BASENAME}`,
    appDir = '.',
  } = options;
  const requestedEnvironments = env.flatMap((value) =>
    value.split(',').map((part) => part.trim()).filter(Boolean)
  );
  
  console.log(chalk.blue('🔨 Generating manifests...\n'));
  
  const resolvedAppDir = path.resolve(appDir);
  const resolvedOut = path.resolve(out);
  const requestedConfig = path.resolve(config);
  let resolvedConfig: string;
  try {
    resolvedConfig = resolveConfigPath(requestedConfig);
  } catch (error) {
    console.log(chalk.red('✗'), error instanceof Error ? error.message : `Configuration file not found: ${requestedConfig}`);
    process.exit(1);
  }

  const configData = loadConfig(resolvedConfig);
  const normalizedEnvironments = requestedEnvironments.length > 0
    ? requestedEnvironments
    : getEnvironmentNames(configData);
  
  // Create output directory
  if (!fs.existsSync(resolvedOut)) {
    fs.mkdirSync(resolvedOut, { recursive: true });
  }
  
  // Generate for each environment
  for (const envName of normalizedEnvironments) {
    console.log(chalk.gray(`Generating ${envName} manifests...`));
    
    try {
      // Set environment variable and run synth
      const envVars = {
        ...process.env,
        ENV: envName,
        CONFIG_PATH: resolvedConfig,
        CDK8S_OUTDIR: resolvedOut,
      };
      
      // Check if main.ts exists
      const mainPath = path.join(resolvedAppDir, 'main.ts');
      if (!fs.existsSync(mainPath)) {
        console.log(chalk.red('✗'), `main.ts not found in ${resolvedAppDir}`);
        process.exit(1);
      }
      
      if (hasSynthScript(resolvedAppDir)) {
        execSync('npm run synth', {
          cwd: resolvedAppDir,
          env: envVars,
          stdio: 'inherit',
        });
      } else {
        // Use ts-node directly
        execSync(`npx ts-node ${mainPath}`, {
          cwd: resolvedAppDir,
          env: envVars,
          stdio: 'inherit',
        });
      }

      const generatedFiles = listGeneratedManifestFiles(resolvedOut);
      if (generatedFiles.length === 0) {
        throw new Error(`No manifest files were generated in ${resolvedOut}`);
      }

      const envSpecificFiles = generatedFiles.filter((file) =>
        path.basename(file).startsWith(`${envName}-`)
      );
      const reportedCount = envSpecificFiles.length > 0 ? envSpecificFiles.length : generatedFiles.length;
      
      console.log(
        chalk.green('✓'),
        `Generated ${envName} manifests (${reportedCount} file${reportedCount === 1 ? '' : 's'})`
      );
      
    } catch (error) {
      console.log(chalk.red('✗'), `Failed to generate ${envName} manifests`);
      if (error instanceof Error) {
        console.error(error.message);
      }
      process.exit(1);
    }
  }
  
  console.log(chalk.blue('\n✨ All manifests generated successfully!'));
  console.log(chalk.gray(`Output directory: ${resolvedOut}\n`));
}
