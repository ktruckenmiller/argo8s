import { ApiObject, Chart, Size } from 'cdk8s';
import type { App } from 'cdk8s';
import { Cpu, Deployment, Service, ServiceType } from 'cdk8s-plus-32';
import { AppsetOptionsSchema, type AppsetOptions, type SyncPolicy } from './schema';

/**
 * Create an opinionated ApplicationSet for Argo CD
 * 
 * This function provides a standardized way to create Argo CD ApplicationSets
 * with best practices baked in (prune, selfHeal, retries, etc.)
 */
export function createApplicationSet(app: App, options: AppsetOptions): Chart {
  // Validate options
  const validated = AppsetOptionsSchema.parse(options);

  const {
    appName,
    repoUrl,
    namespace,
    environments,
    project,
    targetRevision,
    sourcePath,
    destinationServer,
    syncOptions,
    syncPolicy = {},
    labels = {},
    annotations = {},
  } = validated;

  // Default sync policy with overrides
  const defaultSyncPolicy: SyncPolicy = {
    prune: true,
    selfHeal: true,
    allowEmpty: false,
    retries: 3,
  };

  const finalSyncPolicy = { ...defaultSyncPolicy, ...syncPolicy };

  // Standard labels for all resources
  const standardLabels = {
    'app.kubernetes.io/name': appName,
    'app.kubernetes.io/managed-by': 'cdk8s',
    'argocd.argoproj.io/managed-by': 'argocd',
    ...labels,
  };

  // Create a chart for the ApplicationSet
  const chart = new Chart(app, `${appName}-appset`, {
    namespace,
    labels: standardLabels,
  });

  // Generate the ApplicationSet manifest
  // This is a basic structure - in a real implementation, you'd use
  // proper cdk8s constructs or raw API objects
  const generatorElements = environments.map((env) => ({
    appName,
    cluster: 'in-cluster',
    environment: env.name,
    namespace: env.namespace ?? namespace,
    values: env.values ?? {},
  }));

  new ApiObject(chart, 'resource', {
    apiVersion: 'argoproj.io/v1alpha1',
    kind: 'ApplicationSet',
    metadata: {
      name: appName,
      namespace,
      labels: standardLabels,
      annotations,
    },
    spec: {
      generators: [
        {
          list: {
            elements: generatorElements,
          },
        },
      ],
      template: {
        metadata: {
          name: `{{environment}}-${appName}`,
          labels: standardLabels,
        },
        spec: {
          project,
          source: {
            repoURL: repoUrl,
            targetRevision,
            path: sourcePath,
          },
          destination: {
            server: destinationServer,
            namespace: '{{namespace}}',
          },
          syncPolicy: {
            automated: {
              prune: finalSyncPolicy.prune,
              selfHeal: finalSyncPolicy.selfHeal,
              allowEmpty: finalSyncPolicy.allowEmpty,
            },
            syncOptions,
            retry: {
              limit: finalSyncPolicy.retries,
              backoff: {
                duration: '5s',
                factor: 2,
                maxDuration: '3m',
              },
            },
          },
        },
      },
    },
  });

  return chart;
}

/**
 * Helper to create a standard Kubernetes deployment chart
 * This wraps common patterns from the example
 */
export function createDeploymentChart(
  app: App,
  name: string,
  options: {
    namespace: string;
    labels: Record<string, string>;
    image: string;
    port: number;
    resources?: {
      cpu: { request: number; limit: number };
      memory: { request: number; limit: number };
    };
    env?: Record<string, string>;
  }
): Chart {
  const chart = new Chart(app, name, {
    namespace: options.namespace,
    labels: options.labels,
  });

  const deployment = new Deployment(chart, 'deployment', {
    metadata: {
      name,
      namespace: options.namespace,
      labels: options.labels,
    },
    podMetadata: {
      labels: options.labels,
    },
  });

  deployment.addContainer({
    name,
    image: options.image,
    port: options.port,
    envVariables: Object.fromEntries(
      Object.entries(options.env ?? {}).map(([key, value]) => [key, { value }])
    ),
    resources: options.resources
      ? {
          cpu: {
            request: Cpu.millis(options.resources.cpu.request),
            limit: Cpu.millis(options.resources.cpu.limit),
          },
          memory: {
            request: Size.mebibytes(options.resources.memory.request),
            limit: Size.mebibytes(options.resources.memory.limit),
          },
        }
      : undefined,
  });

  new Service(chart, 'service', {
    metadata: {
      name,
      namespace: options.namespace,
    },
    selector: deployment,
    type: ServiceType.CLUSTER_IP,
    ports: [
      {
        port: options.port,
        targetPort: options.port,
      },
    ],
  });

  return chart;
}
