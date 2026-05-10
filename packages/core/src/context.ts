import { App, Chart } from 'cdk8s';
import {
  DEFAULT_CONFIG_BASENAME,
  generateStandardLabels,
  getEnvironmentConfig,
  getEnvironmentNames,
  loadConfig,
} from './config';
import type { AppConfig, GlobalConfig } from './schema';

export interface CreateAppContextOptions {
  env?: string; // override ENV
  configPath?: string; // override CONFIG_PATH
  chartId?: string; // override generated chart id
  extraLabels?: Record<string, string>; // add/override labels
}

export type AppContext<
  TEnvironment extends Record<string, unknown> = Record<string, unknown>,
  TGlobal extends GlobalConfig = GlobalConfig,
> = Readonly<{
  app: App;
  chart: Chart;
  env: string;
  config: AppConfig<TEnvironment, TGlobal>;
  envConfig: TGlobal & TEnvironment;
  labels: Record<string, string>;
  appName: string;
  namespace: string;
}>;

/**
 * Convenience helper that bundles common setup for CDK8s apps:
 * - Loads config (`argo8s.env.*` by default)
 * - Resolves environment (ENV)
 * - Builds envConfig and standard labels
 * - Creates App and Chart with consistent ids
 */
export function createAppContext<
  TEnvironment extends Record<string, unknown> = Record<string, unknown>,
  TGlobal extends GlobalConfig = GlobalConfig,
>(options: CreateAppContextOptions = {}): AppContext<TEnvironment, TGlobal> {
  const configPath = options.configPath ?? process.env.CONFIG_PATH ?? `./${DEFAULT_CONFIG_BASENAME}`;
  const config = loadConfig<TEnvironment, TGlobal>(configPath);
  const availableEnvironments = getEnvironmentNames(config);
  const env = options.env ?? process.env.ENV ?? availableEnvironments[0];

  if (!env) {
    throw new Error('No environments are defined in the configuration');
  }

  const envConfig = getEnvironmentConfig(config, env);

  const baseAppName = config.global.appName;
  const appName = `${env}-${baseAppName}`;
  const labels = generateStandardLabels(appName, env, options.extraLabels);
  const namespace = config.global.namespace;

  const app = new App();
  const chartId = options.chartId ?? appName;
  const chart = new Chart(app, chartId, {
    namespace,
    labels,
  });

  const ctx: AppContext<TEnvironment, TGlobal> = {
    app,
    chart,
    env,
    config,
    envConfig,
    labels,
    appName,
    namespace,
  };
  return Object.freeze(ctx);
}

/**
 * Fluent, immutable builder for AppContext.
 * Each modifier returns a new builder instance; build() creates a frozen AppContext.
 */
export class AppContextBuilder<
  TEnvironment extends Record<string, unknown> = Record<string, unknown>,
  TGlobal extends GlobalConfig = GlobalConfig,
> {
  private readonly options: CreateAppContextOptions;

  private constructor(options: CreateAppContextOptions) {
    this.options = options;
  }

  static create<
    TEnvironment extends Record<string, unknown> = Record<string, unknown>,
    TGlobal extends GlobalConfig = GlobalConfig,
  >(): AppContextBuilder<TEnvironment, TGlobal> {
    return new AppContextBuilder<TEnvironment, TGlobal>({});
  }

  static from<
    TEnvironment extends Record<string, unknown> = Record<string, unknown>,
    TGlobal extends GlobalConfig = GlobalConfig,
  >(ctx: AppContext<TEnvironment, TGlobal>): AppContextBuilder<TEnvironment, TGlobal> {
    // Seed from an existing context; default env/configPath/chartId consistent with ctx
    return new AppContextBuilder<TEnvironment, TGlobal>({
      env: ctx.env,
      chartId: ctx.chart.node.id,
    });
  }

  withEnv(env: string): AppContextBuilder<TEnvironment, TGlobal> {
    return new AppContextBuilder<TEnvironment, TGlobal>({ ...this.options, env });
  }

  withConfigPath(configPath: string): AppContextBuilder<TEnvironment, TGlobal> {
    return new AppContextBuilder<TEnvironment, TGlobal>({ ...this.options, configPath });
  }

  withChartId(chartId: string): AppContextBuilder<TEnvironment, TGlobal> {
    return new AppContextBuilder<TEnvironment, TGlobal>({ ...this.options, chartId });
  }

  withLabels(extra: Record<string, string>): AppContextBuilder<TEnvironment, TGlobal> {
    const merged = { ...(this.options.extraLabels ?? {}), ...extra };
    return new AppContextBuilder<TEnvironment, TGlobal>({ ...this.options, extraLabels: merged });
  }

  build(): AppContext<TEnvironment, TGlobal> {
    return createAppContext<TEnvironment, TGlobal>(this.options);
  }
}
