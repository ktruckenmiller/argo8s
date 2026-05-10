# Contributing

Keep changes small, keep the public API stable, and add tests for behavior changes in `packages/core/src`.

Use Node.js 24 or newer. For local verification:

```bash
./node_modules/.bin/vitest run packages/core/src
./node_modules/.bin/tsc -p packages/core/tsconfig.json --noEmit
./node_modules/.bin/tsc -p packages/cli/tsconfig.json --noEmit
```
