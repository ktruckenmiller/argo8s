import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';

const LEGACY_ENVIRONMENT_NAMES = ['dev', 'stage', 'prod'] as const;

/**
 * Environment configuration schema
 */
export const EnvironmentSchema = z.object({
  name: z.string().min(1, 'Environment name is required'),
  namespace: z.string().optional(),
  values: z.record(z.unknown()).optional(),
});

export type Environment = z.infer<typeof EnvironmentSchema>;

/**
 * Sync policy configuration
 */
export const SyncPolicySchema = z.object({
  prune: z.boolean().default(true),
  selfHeal: z.boolean().default(true),
  allowEmpty: z.boolean().default(false),
  retries: z.number().int().min(0).default(3),
});

export type SyncPolicy = z.infer<typeof SyncPolicySchema>;

export const GlobalConfigSchema = z.object({
  namespace: z.string().min(1, 'Namespace is required'),
  appName: z.string().min(1, 'App name is required'),
  repository: z.string().url('Repository must be a valid URL'),
  image: z.string().optional(),
  port: z.number().int().positive().optional(),
  labels: z.record(z.string()).optional(),
}).passthrough();
export type GlobalConfig = z.infer<typeof GlobalConfigSchema>;

export const EnvironmentConfigSchema = z.object({
  namespace: z.string().min(1).optional(),
}).catchall(z.unknown());
export type EnvironmentConfig = z.infer<typeof EnvironmentConfigSchema>;

export type AppConfig<
  TEnvironment extends Record<string, unknown> = Record<string, unknown>,
  TGlobal extends GlobalConfig = GlobalConfig,
> = {
  global: TGlobal;
  environments: Record<string, TEnvironment & Pick<EnvironmentConfig, 'namespace'>>;
};

export const NormalizedAppConfigSchema = z.object({
  global: GlobalConfigSchema,
  environments: z.record(z.string().min(1), EnvironmentConfigSchema).refine(
    (environments) => Object.keys(environments).length > 0,
    'At least one environment must be defined'
  ),
});
type RuntimeAppConfig = z.infer<typeof NormalizedAppConfigSchema>;

function normalizeAppConfigInput(input: unknown): unknown {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return input;
  }

  const record = input as Record<string, unknown>;
  if (record.environments) {
    return record;
  }

  const legacyEnvironments = Object.fromEntries(
    LEGACY_ENVIRONMENT_NAMES.flatMap((name) =>
      record[name] === undefined ? [] : [[name, record[name]]]
    )
  );

  return {
    ...record,
    environments: legacyEnvironments,
  };
}

/**
 * Main application configuration schema
 */
export const AppConfigSchema = z.preprocess(
  normalizeAppConfigInput,
  NormalizedAppConfigSchema
);

/**
 * Options for creating an ApplicationSet
 */
export const AppsetOptionsSchema = z.object({
  appName: z.string().min(1, 'App name is required'),
  repoUrl: z.string().url('Repository URL must be valid'),
  namespace: z.string().min(1, 'Namespace is required'),
  environments: z.array(EnvironmentSchema).min(1, 'At least one environment is required'),
  project: z.string().min(1).default('default'),
  targetRevision: z.string().min(1).default('HEAD'),
  sourcePath: z.string().min(1).default('{{environment}}/{{appName}}'),
  destinationServer: z.string().url().default('https://kubernetes.default.svc'),
  syncOptions: z.array(z.string().min(1)).default(['CreateNamespace=true']),
  syncPolicy: SyncPolicySchema.optional(),
  labels: z.record(z.string()).optional(),
  annotations: z.record(z.string()).optional(),
});

export type AppsetOptions = z.infer<typeof AppsetOptionsSchema>;

/**
 * Generate JSON Schema for the AppConfig
 */
export function getAppConfigJsonSchema() {
  return zodToJsonSchema(AppConfigSchema, 'AppConfigSchema');
}

/**
 * Generate JSON Schema for AppsetOptions
 */
export function getAppsetOptionsJsonSchema() {
  return zodToJsonSchema(AppsetOptionsSchema, 'AppsetOptionsSchema');
}
