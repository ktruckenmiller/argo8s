import * as fs from 'fs';
import * as path from 'path';
import chalk from 'chalk';

const MAIN_TS_TEMPLATE = `import { Size } from 'cdk8s';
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
  // .withEnv('production')                             // Override environment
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
`;

const ENV_YAML_TEMPLATE = `global:
  namespace: default
  appName: my-app
  repository: https://github.com/example/my-app
  image: nginxinc/nginx-unprivileged:latest
  port: 8080

environments:
  development:
    dnsPrefix: my-app-dev.example.com
  production:
    dnsPrefix: my-app.example.com
`;

const PACKAGE_JSON_TEMPLATE = `{
  "name": "my-cdk8s-app",
  "version": "1.0.0",
  "main": "main.ts",
  "license": "MIT",
  "engines": {
    "node": ">=24.0.0"
  },
  "scripts": {
    "build": "tsc --noEmit",
    "synth": "ts-node main.ts",
    "synth:development": "ENV=development ts-node main.ts",
    "synth:production": "ENV=production ts-node main.ts",
    "validate": "a8s validate",
    "diff": "a8s diff --from development --to production"
  },
  "dependencies": {
    "@ktruckenmiller/argo8s-core": "^0.1.0",
    "cdk8s": "^2.70.61",
    "cdk8s-plus-32": "^2.5.0",
    "constructs": "^10.0.0"
  },
  "devDependencies": {
    "typescript": "^5.3.3",
    "ts-node": "^10.9.2",
    "@types/node": "^24.0.0"
  }
}
`;

const TSCONFIG_TEMPLATE = `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "commonjs",
    "lib": ["ES2022"],
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "moduleResolution": "node"
  },
  "include": ["*.ts"],
  "exclude": ["node_modules", "dist"]
}
`;

export async function initCommand(directory: string = '.') {
  const targetDir = path.resolve(directory);
  
  console.log(chalk.blue('🚀 Initializing CDK8s ApplicationSet project...\n'));
  
  // Create directory if it doesn't exist
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }
  
  // Check if directory is empty
  const files = fs.readdirSync(targetDir);
  if (files.length > 0 && !files.every(f => f.startsWith('.'))) {
    console.log(chalk.yellow('⚠️  Directory is not empty. Files may be overwritten.'));
  }
  
  // Write files
  const filesToCreate = [
    { path: 'main.ts', content: MAIN_TS_TEMPLATE },
    { path: 'argo8s.env.yaml', content: ENV_YAML_TEMPLATE },
    { path: 'package.json', content: PACKAGE_JSON_TEMPLATE },
    { path: 'tsconfig.json', content: TSCONFIG_TEMPLATE },
  ];
  
  for (const file of filesToCreate) {
    const filePath = path.join(targetDir, file.path);
    fs.writeFileSync(filePath, file.content);
    console.log(chalk.green('✓'), `Created ${file.path}`);
  }
  
  console.log(chalk.blue('\n✨ Project initialized successfully!\n'));
  console.log(chalk.white('Next steps:'));
  console.log(chalk.gray('  1. cd', directory !== '.' ? directory : '(current directory)'));
  console.log(chalk.gray('  2. npm install'));
  console.log(chalk.gray('  3. npm run synth:development'));
  console.log(chalk.gray('  4. Customize argo8s.env.yaml and main.ts for your application\n'));
}
