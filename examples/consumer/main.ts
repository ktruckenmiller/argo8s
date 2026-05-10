import { Size } from 'cdk8s';
import { Deployment, ServiceType, Service, Volume, Ingress, IngressBackend, Cpu } from 'cdk8s-plus-32';
import { AppContextBuilder } from '@ktruckenmiller/argo8s-core';

type ServiceEnvironment = {
  dnsPrefix?: string;
  image?: string;
  port?: number;
  replicas?: number;
};

// Use AppContextBuilder for fluent, immutable configuration
const { app, chart, env, envConfig, labels, appName, namespace } = AppContextBuilder
  .create<ServiceEnvironment>()
  // .withEnv('production')                              // Override environment
  // .withLabels({ team: 'platform', component: 'api' }) // Add custom labels
  // .withChartId('custom-chart-name')                   // Override chart ID
  .build();

// Alternative simple usage:
// import { createAppContext } from '@ktruckenmiller/argo8s-core';
// const { app, chart, envConfig, labels, appName, namespace } = createAppContext();

const port = envConfig.port || 8080;

// Create emptyDir volume
const tmpVolume = Volume.fromEmptyDir(chart, 'tmp', 'tmp');

// Create deployment
const deployment = new Deployment(chart, 'deployment', {
  metadata: { name: appName, labels, namespace },
  podMetadata: { labels },
});

const container = deployment.addContainer({
  name: appName,
  image: envConfig.image || 'nginxinc/nginx-unprivileged:latest',
  port: parseInt(String(port)),
  volumeMounts: [
    { path: '/tmp', volume: tmpVolume }
  ],
  envVariables: {
    ENVIRON: { value: env },
    PORT: { value: String(port) }
  },
  resources: {
    cpu: {
      request: Cpu.millis(100),
      limit: Cpu.millis(300),
    },
    memory: {
      request: Size.mebibytes(128),
      limit: Size.mebibytes(256),
    },
  },
});

// Create service
const service = new Service(chart, 'service', {
  metadata: { name: appName, namespace },
  type: ServiceType.CLUSTER_IP,
  ports: [{ port: parseInt(String(port)) }],
});

service.selectLabel('app', appName);

// Create ingress (optional, adjust as needed)
if (envConfig.dnsPrefix) {
  const ingress = new Ingress(chart, 'ingress', {
    metadata: { name: appName, namespace },
    className: 'tailscale',
  });

  ingress.addHostRule(
    envConfig.dnsPrefix,
    '/',
    IngressBackend.fromService(service)
  );
  ingress.addTls([{ hosts: [envConfig.dnsPrefix] }]);
}

app.synth();
