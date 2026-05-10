import * as fs from 'fs';
import * as path from 'path';
import { execFileSync } from 'child_process';
import { parse as parseYaml } from 'yaml';
import {
  AppConfigSchema,
  type AppConfig,
  type Environment,
  type GlobalConfig,
} from './schema';

export const DEFAULT_CONFIG_BASENAME = 'argo8s.env';
export const SUPPORTED_CONFIG_EXTENSIONS = ['.yaml', '.yml', '.json'] as const;

function formatValidationError(error: string): string {
  return error.replace(/\n/g, '; ');
}

function parseConfigFile(filePath: string): unknown {
  const extension = path.extname(filePath).toLowerCase();
  const fileContents = fs.readFileSync(filePath, 'utf8');

  try {
    if (extension === '.yaml' || extension === '.yml') {
      return parseYaml(fileContents);
    }

    return JSON.parse(fileContents);
  } catch (error) {
    if (error instanceof Error) {
      const format = extension === '.yaml' || extension === '.yml' ? 'YAML' : 'JSON';
      throw new Error(`Configuration file is not valid ${format}: ${filePath}; ${error.message}`);
    }
    throw error;
  }
}

export function resolveConfigPath(configPath: string): string {
  if (fs.existsSync(configPath)) {
    return configPath;
  }

  const extension = path.extname(configPath);
  if (SUPPORTED_CONFIG_EXTENSIONS.includes(extension as (typeof SUPPORTED_CONFIG_EXTENSIONS)[number])) {
    throw new Error(`Configuration file not found: ${configPath}`);
  }

  for (const candidateExtension of SUPPORTED_CONFIG_EXTENSIONS) {
    const candidatePath = `${configPath}${candidateExtension}`;
    if (fs.existsSync(candidatePath)) {
      return candidatePath;
    }
  }

  throw new Error(
    `Configuration file not found: ${configPath} (${SUPPORTED_CONFIG_EXTENSIONS.join(', ')})`
  );
}

function runGitCommand(args: string[]): string | undefined {
  try {
    return execFileSync('git', args, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return undefined;
  }
}

function normalizeGitRemote(remote: string): string {
  const sshMatch = remote.match(/^git@([^:]+):(.+?)(?:\.git)?$/);
  if (sshMatch) {
    return `https://${sshMatch[1]}/${sshMatch[2]}`;
  }

  return remote.replace(/\.git$/, '');
}

/**
 * Load and validate configuration from a JSON file
 */
export function loadConfig<
  TEnvironment extends Record<string, unknown> = Record<string, unknown>,
  TGlobal extends GlobalConfig = GlobalConfig,
>(configPath: string): AppConfig<TEnvironment, TGlobal> {
  const resolvedConfigPath = resolveConfigPath(configPath);
  const rawConfig = parseConfigFile(resolvedConfigPath);

  // Validate with Zod
  const result = AppConfigSchema.safeParse(rawConfig);
  if (!result.success) {
    throw new Error(
      `Invalid configuration in ${resolvedConfigPath}: ${formatValidationError(result.error.message)}`
    );
  }

  return result.data as AppConfig<TEnvironment, TGlobal>;
}

/**
 * Define and normalize environments from config
 */
export function defineEnvironments<
  TEnvironment extends Record<string, unknown> = Record<string, unknown>,
  TGlobal extends GlobalConfig = GlobalConfig,
>(config: AppConfig<TEnvironment, TGlobal>): Environment[] {
  const environments = Object.entries(config.environments).map(
    ([envName, envConfig]) => ({
      name: envName,
      namespace: envConfig.namespace ?? config.global.namespace,
      values: {
        ...config.global,
        ...envConfig,
      },
    })
  );

  if (environments.length === 0) {
    throw new Error('At least one environment must be defined');
  }

  return environments;
}

export function getEnvironmentNames<
  TEnvironment extends Record<string, unknown> = Record<string, unknown>,
  TGlobal extends GlobalConfig = GlobalConfig,
>(config: AppConfig<TEnvironment, TGlobal>): string[] {
  return Object.keys(config.environments);
}

/**
 * Get Git repository URL
 */
export function getGitRepositoryUrl(): string {
  if (process.env.GITHUB_SERVER_URL && process.env.GITHUB_REPOSITORY) {
    return `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}`;
  }

  try {
    const remote = runGitCommand(['config', '--get', 'remote.origin.url']);
    return remote ? normalizeGitRemote(remote) : 'unknown-repo';
  } catch {
    return 'unknown-repo';
  }
}

/**
 * Get current Git SHA
 */
export function getGitSha(): string {
  if (process.env.GITHUB_SHA) {
    return process.env.GITHUB_SHA;
  }

  return runGitCommand(['rev-parse', 'HEAD']) ?? 'unknown-sha';
}

/**
 * Get Git actor/author
 */
export function getGitActor(): string {
  if (process.env.GITHUB_ACTOR) {
    return process.env.GITHUB_ACTOR;
  }
  if (process.env.USER) {
    return process.env.USER;
  }
  if (process.env.USERNAME) {
    return process.env.USERNAME;
  }
  return 'unknown';
}

/**
 * Merge global and environment-specific configuration
 */
export function getEnvironmentConfig<
  TEnvironment extends Record<string, unknown> = Record<string, unknown>,
  TGlobal extends GlobalConfig = GlobalConfig,
>(config: AppConfig<TEnvironment, TGlobal>, env: string): TGlobal & TEnvironment {
  const envConfig = config.environments[env];

  if (!envConfig) {
    throw new Error(`Configuration for environment '${env}' is not defined`);
  }

  return {
    ...config.global,
    ...envConfig,
  } as TGlobal & TEnvironment;
}

/**
 * Generate standard Kubernetes labels
 */
export function generateStandardLabels(
  appName: string,
  env: string,
  customLabels?: Record<string, string>
): Record<string, string> {
  const gitSha = getGitSha();
  const actor = getGitActor();

  return {
    app: appName,
    env,
    'app.kubernetes.io/name': appName,
    'app.kubernetes.io/instance': `${appName}-${env}`,
    'app.kubernetes.io/part-of': appName,
    'github.com/commit-sha': gitSha,
    'github.com/commit-author': actor,
    ...customLabels,
  };
}
