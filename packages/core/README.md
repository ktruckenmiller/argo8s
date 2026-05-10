# @ktruckenmiller/argo8s-core

Core library for building Argo CD `ApplicationSet` manifests from CDK8s apps.

## Main Exports

- `loadConfig(configPath)`
- `defineEnvironments(config)`
- `getEnvironmentNames(config)`
- `getEnvironmentConfig(config, env)`
- `generateStandardLabels(appName, env, customLabels?)`
- `createApplicationSet(app, options)`
- `renderManifests(options)`
- `renderManifestsToFile(options, outputDir, fileName?)`
- `renderEnvironmentManifests(options, environmentName, outputPath)`
- `createAppContext(options?)`
- `AppContextBuilder`

## Config

Config files can be `argo8s.env.yaml`, `argo8s.env.yml`, or `argo8s.env.json`.

```yaml
global:
  namespace: default
  appName: example-app
  repository: https://github.com/example/example-app

environments:
  development:
    replicas: 1
  production:
    replicas: 3
```

## Example

```ts
import { AppContextBuilder, getEnvironmentConfig, loadConfig } from '@ktruckenmiller/argo8s-core';

const config = loadConfig('./argo8s.env');
const envConfig = getEnvironmentConfig(config, 'development');

const { app, env } = AppContextBuilder.create().build();

console.log(env, envConfig);
app.synth();
```
