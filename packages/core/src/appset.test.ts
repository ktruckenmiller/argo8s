import { Testing } from 'cdk8s';
import { describe, expect, it } from 'vitest';
import { createApplicationSet } from './appset';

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
      namespace: 'payments-production',
      values: {
        replicas: 3,
      },
    },
  ],
} as const;

describe('createApplicationSet', () => {
  it('synthesizes a single ApplicationSet with one list generator', () => {
    const app = Testing.app();
    const chart = createApplicationSet(app, baseOptions);
    const [manifest] = Testing.synth(chart);

    expect(manifest.kind).toBe('ApplicationSet');
    expect(manifest.metadata.name).toBe('payments');
    expect(manifest.spec.generators).toHaveLength(1);
    expect(manifest.spec.generators[0].list.elements).toMatchObject([
      {
        appName: 'payments',
        environment: 'development',
        namespace: 'platform',
      },
      {
        appName: 'payments',
        environment: 'production',
        namespace: 'payments-production',
      },
    ]);
    expect(manifest.spec.template.spec.source.path).toBe('{{environment}}/{{appName}}');
    expect(manifest.spec.template.spec.destination.server).toBe('https://kubernetes.default.svc');
  });

  it('respects source and sync overrides', () => {
    const app = Testing.app();
    const chart = createApplicationSet(app, {
      ...baseOptions,
      project: 'platform',
      targetRevision: 'main',
      sourcePath: 'services/{{appName}}/{{environment}}',
      destinationServer: 'https://cluster.example.com',
      syncOptions: ['CreateNamespace=true', 'ServerSideApply=true'],
      syncPolicy: {
        prune: false,
        selfHeal: true,
        allowEmpty: true,
        retries: 5,
      },
    });
    const [manifest] = Testing.synth(chart);

    expect(manifest.spec.template.spec.project).toBe('platform');
    expect(manifest.spec.template.spec.source.targetRevision).toBe('main');
    expect(manifest.spec.template.spec.source.path).toBe('services/{{appName}}/{{environment}}');
    expect(manifest.spec.template.spec.destination.server).toBe('https://cluster.example.com');
    expect(manifest.spec.template.spec.syncPolicy.syncOptions).toEqual([
      'CreateNamespace=true',
      'ServerSideApply=true',
    ]);
    expect(manifest.spec.template.spec.syncPolicy.automated).toEqual({
      prune: false,
      selfHeal: true,
      allowEmpty: true,
    });
    expect(manifest.spec.template.spec.syncPolicy.retry.limit).toBe(5);
  });
});
