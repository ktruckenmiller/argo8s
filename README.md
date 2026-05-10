# argo8s-lib

Reusable CDK8s primitives and a small CLI for generating Argo CD `ApplicationSet` manifests.

## Packages

- `@ktruckenmiller/argo8s-core`: config loading, environment normalization, labels, render helpers, and `ApplicationSet` creation.
- `@ktruckenmiller/argo8s`: CLI for `init`, `validate`, `generate`, and `diff` exposed as `a8s` and `argo8s`.

## Config Shape

Use an explicit `environments` map. Environment names are arbitrary. Config files can be YAML or JSON and default to `argo8s.env.*`.

```yaml
global:
  namespace: default
  appName: example-app
  repository: https://github.com/example/example-app
  image: ghcr.io/example/example-app:latest
  port: 8080

environments:
  development:
    dnsPrefix: example-app-dev.example.com
    replicas: 1
  production:
    dnsPrefix: example-app.example.com
    replicas: 3
```

Legacy top-level `dev` / `stage` / `prod` keys still parse, but the intended API is `environments`.

## Core Example

```ts
import { AppContextBuilder } from '@ktruckenmiller/argo8s-core';

const { app, chart, env, envConfig, labels, appName, namespace } = AppContextBuilder
  .create()
  .build();

console.log(env, envConfig, labels, appName, namespace, chart);
app.synth();
```

If `ENV` is not set, the first configured environment is used.

## CLI

```bash
a8s validate --config ./argo8s.env
a8s generate --config ./argo8s.env --out ./dist
a8s diff --from development --to production --out ./dist
```

`generate` defaults to all configured environments when `--env` is omitted.

## Development

Requires Node.js 24 or newer.

```bash
npm install
./node_modules/.bin/vitest run packages/core/src
./node_modules/.bin/tsc -p packages/core/tsconfig.json --noEmit
./node_modules/.bin/tsc -p packages/cli/tsconfig.json --noEmit
```
