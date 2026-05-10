import { Command } from 'commander';
import * as path from 'path';
import { DEFAULT_CONFIG_BASENAME } from '@ktruckenmiller/argo8s-core';
import { initCommand } from './commands/init';
import { validateCommand } from './commands/validate';
import { generateCommand } from './commands/generate';
import { diffCommand } from './commands/diff';

const program = new Command();
const commandName = path.basename(process.argv[1] ?? 'a8s');

program
  .name(commandName || 'a8s')
  .description('CLI for managing CDK8s ApplicationSets with standardized workflows')
  .version('0.1.0');

program
  .command('init')
  .description('Initialize a new CDK8s ApplicationSet project')
  .argument('[directory]', 'Directory to initialize in', '.')
  .action(async (directory) => {
    await initCommand(directory);
  });

program
  .command('validate')
  .description('Validate configuration file')
  .option('-c, --config <path>', 'Path to config file', `./${DEFAULT_CONFIG_BASENAME}`)
  .action(async (options) => {
    await validateCommand(options.config);
  });

program
  .command('generate')
  .description('Generate Kubernetes manifests')
  .option('-e, --env <environments...>', 'Environments to generate (defaults to all configured environments)')
  .option('-o, --out <path>', 'Output directory', './dist')
  .option('-c, --config <path>', 'Path to config file', `./${DEFAULT_CONFIG_BASENAME}`)
  .option('-d, --app-dir <path>', 'Application directory', '.')
  .action(async (options) => {
    await generateCommand(options);
  });

program
  .command('diff')
  .description('Show differences between environments')
  .requiredOption('-f, --from <env>', 'Source environment')
  .requiredOption('-t, --to <env>', 'Target environment')
  .option('-o, --out <path>', 'Manifests directory', './dist')
  .option('-a, --app-name <name>', 'Specific app to diff')
  .option('-m, --markdown', 'Output as Markdown', false)
  .action(async (options) => {
    await diffCommand(options);
  });

program.parse();
