import * as fs from 'fs';
import * as path from 'path';
import chalk from 'chalk';
import * as Diff from 'diff';

export async function diffCommand(options: {
  from: string;
  to: string;
  out?: string;
  appName?: string;
  markdown?: boolean;
}) {
  const {
    from,
    to,
    out = './dist',
    appName,
    markdown = false,
  } = options;
  
  console.log(chalk.blue(`🔍 Comparing ${from} → ${to}\n`));
  
  const resolvedOut = path.resolve(out);
  if (!fs.existsSync(resolvedOut)) {
    console.log(chalk.red('✗'), `Manifest directory not found: ${resolvedOut}`);
    process.exit(1);
  }
  
  const fromFiles = fs.readdirSync(resolvedOut).filter(f => {
    if (appName) {
      return f === `${from}-${appName}.k8s.yaml`;
    }
    return f.startsWith(`${from}-`) && f.endsWith('.k8s.yaml');
  }).sort();
  
  const toFiles = fs.readdirSync(resolvedOut).filter(f => {
    if (appName) {
      return f === `${to}-${appName}.k8s.yaml`;
    }
    return f.startsWith(`${to}-`) && f.endsWith('.k8s.yaml');
  }).sort();
  
  if (fromFiles.length === 0) {
    console.log(chalk.red('✗'), `No manifests found for environment: ${from}`);
    process.exit(1);
  }
  
  if (toFiles.length === 0) {
    console.log(chalk.red('✗'), `No manifests found for environment: ${to}`);
    process.exit(1);
  }
  
  let totalChanges = 0;
  const diffOutput: string[] = [];
  
  if (markdown) {
    diffOutput.push(`# Deployment Diff: ${from} → ${to}\n`);
  }
  
  // Compare each pair
  for (const fromFile of fromFiles) {
    // Find corresponding "to" file
    const baseName = fromFile.replace(`${from}-`, '');
    const toFile = `${to}-${baseName}`;
    
    if (!toFiles.includes(toFile)) {
      console.log(chalk.yellow('⚠'), `No corresponding file for ${fromFile} in ${to} environment`);
      continue;
    }
    
    const fromPath = path.join(resolvedOut, fromFile);
    const toPath = path.join(resolvedOut, toFile);
    
    const fromContent = fs.readFileSync(fromPath, 'utf8');
    const toContent = fs.readFileSync(toPath, 'utf8');
    
    if (fromContent === toContent) {
      console.log(chalk.gray('○'), `${baseName}: No changes`);
      continue;
    }
    
    const diff = Diff.createPatch(baseName, fromContent, toContent, from, to);
    const lines = diff.split('\n');
    
    // Count changes
    const additions = lines.filter(l => l.startsWith('+')).length - 1;
    const deletions = lines.filter(l => l.startsWith('-')).length - 1;
    totalChanges += additions + deletions;
    
    console.log(chalk.green('✓'), `${baseName}: ${additions} additions, ${deletions} deletions`);
    
    if (markdown) {
      diffOutput.push(`## ${baseName}\n`);
      diffOutput.push(`**Changes:** ${additions} additions, ${deletions} deletions\n`);
      diffOutput.push('```diff');
      diffOutput.push(diff);
      diffOutput.push('```\n');
    } else {
      diffOutput.push(`\n${chalk.bold(baseName)}:`);
      // Colorize diff
      for (const line of lines) {
        if (line.startsWith('+') && !line.startsWith('+++')) {
          diffOutput.push(chalk.green(line));
        } else if (line.startsWith('-') && !line.startsWith('---')) {
          diffOutput.push(chalk.red(line));
        } else if (line.startsWith('@@')) {
          diffOutput.push(chalk.cyan(line));
        } else {
          diffOutput.push(chalk.gray(line));
        }
      }
    }
  }
  
  console.log();
  
  if (totalChanges === 0) {
    console.log(chalk.blue('ℹ'), 'No differences detected between environments');
  } else {
    console.log(chalk.blue('📊'), `Total changes: ${totalChanges}\n`);
    
    // Output diff
    if (markdown) {
      const outputFile = path.join(resolvedOut, `diff-${from}-to-${to}.md`);
      fs.writeFileSync(outputFile, diffOutput.join('\n'));
      console.log(chalk.green('✓'), `Markdown diff written to: ${outputFile}`);
    } else {
      console.log(diffOutput.join('\n'));
    }
  }
  
  console.log();
}
