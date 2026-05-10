import * as path from 'path';
import chalk from 'chalk';
import {
  DEFAULT_CONFIG_BASENAME,
  getEnvironmentNames,
  loadConfig,
  resolveConfigPath,
} from '@ktruckenmiller/argo8s-core';

export async function validateCommand(configPath: string = `./${DEFAULT_CONFIG_BASENAME}`) {
  const requestedPath = path.resolve(configPath);
  
  console.log(chalk.blue('🔍 Validating configuration...\n'));
  
  let resolvedPath: string;
  try {
    resolvedPath = resolveConfigPath(requestedPath);
  } catch (error) {
    console.log(
      chalk.red('✗'),
      error instanceof Error ? error.message : `Configuration file not found: ${requestedPath}`
    );
    process.exit(1);
  }
  
  try {
    // Load and validate
    const config = loadConfig(resolvedPath);
    
    console.log(chalk.green('✓'), 'Configuration is valid');
    console.log(chalk.gray('\nConfiguration summary:'));
    console.log(chalk.gray(`  App Name: ${config.global.appName}`));
    console.log(chalk.gray(`  Namespace: ${config.global.namespace}`));
    console.log(chalk.gray(`  Repository: ${config.global.repository}`));
    
    const envs = getEnvironmentNames(config);
    
    console.log(chalk.gray(`  Environments: ${envs.join(', ')}`));
    console.log();
    
  } catch (error) {
    console.log(chalk.red('✗'), 'Validation failed');
    if (error instanceof Error) {
      console.log(chalk.red('\nError:'), error.message);
    }
    process.exit(1);
  }
}
