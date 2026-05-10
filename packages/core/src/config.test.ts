import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, describe, it, expect } from 'vitest';
import {
  DEFAULT_CONFIG_BASENAME,
  defineEnvironments,
  generateStandardLabels,
  getEnvironmentConfig,
  loadConfig,
  resolveConfigPath,
} from './config';
import type { AppConfig } from './schema';

const tempDirectories: string[] = [];

function createTempDir(): string {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'argo8s-config-'));
  tempDirectories.push(directory);
  return directory;
}

afterEach(() => {
  for (const directory of tempDirectories.splice(0)) {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

describe('Config Utilities', () => {
  describe('loadConfig', () => {
    it('should load YAML config through the argo8s.env basename', () => {
      const directory = createTempDir();
      const configPath = path.join(directory, `${DEFAULT_CONFIG_BASENAME}.yaml`);

      fs.writeFileSync(
        configPath,
        `global:
  namespace: default
  appName: test-app
  repository: https://github.com/example/repo

environments:
  development:
    replicas: 1
`
      );

      const config = loadConfig(path.join(directory, DEFAULT_CONFIG_BASENAME));
      expect(config.global.appName).toBe('test-app');
      expect(config.environments.development?.replicas).toBe(1);
    });

    it('should resolve JSON config through the argo8s.env basename', () => {
      const directory = createTempDir();
      const configPath = path.join(directory, `${DEFAULT_CONFIG_BASENAME}.json`);

      fs.writeFileSync(
        configPath,
        JSON.stringify({
          global: {
            namespace: 'default',
            appName: 'test-app',
            repository: 'https://github.com/example/repo',
          },
          environments: {
            production: {
              replicas: 3,
            },
          },
        })
      );

      expect(resolveConfigPath(path.join(directory, DEFAULT_CONFIG_BASENAME))).toBe(configPath);
      const config = loadConfig(path.join(directory, DEFAULT_CONFIG_BASENAME));
      expect(config.environments.production?.replicas).toBe(3);
    });
  });

  describe('defineEnvironments', () => {
    it('should extract environments from config', () => {
      const config: AppConfig = {
        global: {
          namespace: 'default',
          appName: 'test-app',
          repository: 'https://github.com/example/repo',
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

      const envs = defineEnvironments(config);
      expect(envs).toHaveLength(2);
      expect(envs[0].name).toBe('development');
      expect(envs[1].name).toBe('production');
    });

    it('should throw if no environments defined', () => {
      const config: AppConfig = {
        global: {
          namespace: 'default',
          appName: 'test-app',
          repository: 'https://github.com/example/repo',
        },
        environments: {},
      };

      expect(() => defineEnvironments(config)).toThrow();
    });
  });

  describe('getEnvironmentConfig', () => {
    it('should merge global and env-specific config', () => {
      const config: AppConfig = {
        global: {
          namespace: 'default',
          appName: 'test-app',
          repository: 'https://github.com/example/repo',
          port: 8080,
        },
        environments: {
          development: {
            port: 3000,
            debug: true,
          },
        },
      };

      const envConfig = getEnvironmentConfig(config, 'development');
      expect(envConfig.port).toBe(3000); // Override
      expect(envConfig.debug).toBe(true); // Added
      expect(envConfig.appName).toBe('test-app'); // From global
    });

    it('should reject missing environments', () => {
      const config: AppConfig = {
        global: {
          namespace: 'default',
          appName: 'test-app',
          repository: 'https://github.com/example/repo',
        },
        environments: {
          development: {
            replicas: 1,
          },
        },
      };

      expect(() => getEnvironmentConfig(config, 'qa')).toThrow(
        "Configuration for environment 'qa' is not defined"
      );
    });
  });

  describe('generateStandardLabels', () => {
    it('should generate standard k8s labels', () => {
      const labels = generateStandardLabels('my-app', 'dev');
      
      expect(labels.app).toBe('my-app');
      expect(labels.env).toBe('dev');
      expect(labels['app.kubernetes.io/name']).toBe('my-app');
      expect(labels['app.kubernetes.io/instance']).toBe('my-app-dev');
      expect(labels['github.com/commit-sha']).toBeDefined();
    });

    it('should merge custom labels', () => {
      const labels = generateStandardLabels('my-app', 'dev', { team: 'platform' });
      
      expect(labels.team).toBe('platform');
      expect(labels.app).toBe('my-app');
    });
  });
});
