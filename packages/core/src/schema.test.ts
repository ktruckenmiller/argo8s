import { describe, it, expect } from 'vitest';
import { AppConfigSchema, AppsetOptionsSchema, EnvironmentSchema } from './schema';

describe('Schema Validation', () => {
  describe('EnvironmentSchema', () => {
    it('should validate a valid environment', () => {
      const env = {
        name: 'dev',
        namespace: 'default',
        values: { foo: 'bar' },
      };
      expect(() => EnvironmentSchema.parse(env)).not.toThrow();
    });

    it('should require name', () => {
      const env = { namespace: 'default' };
      expect(() => EnvironmentSchema.parse(env)).toThrow();
    });
  });

  describe('AppConfigSchema', () => {
    it('should validate a complete config', () => {
      const config = {
        global: {
          namespace: 'default',
          appName: 'my-app',
          repository: 'https://github.com/example/repo',
          image: 'nginx:latest',
          port: 8080,
        },
        environments: {
          development: {
            replicas: 1,
          },
          production: {
            replicas: 3,
          },
        },
      };
      expect(() => AppConfigSchema.parse(config)).not.toThrow();
    });

    it('should allow additional global values', () => {
      const config = {
        global: {
          namespace: 'default',
          appName: 'my-app',
          repository: 'https://github.com/example/repo',
          dnsZone: 'example.com',
        },
        environments: {
          development: {
            replicas: 1,
          },
        },
      };

      const parsed = AppConfigSchema.parse(config);
      expect(parsed.global.dnsZone).toBe('example.com');
    });

    it('should require global section', () => {
      const config = {
        dev: { replicas: 1 },
      };
      expect(() => AppConfigSchema.parse(config)).toThrow();
    });

    it('should validate repository URL', () => {
      const config = {
        global: {
          namespace: 'default',
          appName: 'my-app',
          repository: 'not-a-url',
        },
        environments: {
          development: {},
        },
      };
      expect(() => AppConfigSchema.parse(config)).toThrow();
    });

    it('should normalize legacy top-level environments', () => {
      const config = {
        global: {
          namespace: 'default',
          appName: 'my-app',
          repository: 'https://github.com/example/repo',
        },
        dev: {
          replicas: 1,
        },
      };

      const parsed = AppConfigSchema.parse(config);
      expect(parsed.environments.development).toBeUndefined();
      expect(parsed.environments.dev).toEqual({ replicas: 1 });
    });
  });

  describe('AppsetOptionsSchema', () => {
    it('should validate valid options', () => {
      const options = {
        appName: 'test-app',
        repoUrl: 'https://github.com/example/repo',
        namespace: 'default',
        environments: [
          { name: 'dev' },
          { name: 'prod' },
        ],
      };
      expect(() => AppsetOptionsSchema.parse(options)).not.toThrow();
    });

    it('should require at least one environment', () => {
      const options = {
        appName: 'test-app',
        repoUrl: 'https://github.com/example/repo',
        namespace: 'default',
        environments: [],
      };
      expect(() => AppsetOptionsSchema.parse(options)).toThrow();
    });
  });
});
