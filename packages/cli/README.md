# @ktruckenmiller/argo8s

CLI for validating config, generating manifests, and diffing environments.

The default config lookup is `./argo8s.env.yaml`, `./argo8s.env.yml`, then `./argo8s.env.json`.

## Commands

```bash
a8s init my-app
a8s validate --config ./argo8s.env
a8s generate --config ./argo8s.env --out ./dist
a8s generate --config ./argo8s.env --env development production
a8s diff --from development --to production --out ./dist
```

`generate` uses all configured environments if `--env` is not provided.

## Config

```yaml
global:
  namespace: default
  appName: example-app
  repository: https://github.com/example/example-app

environments:
  development: {}
  production: {}
```
