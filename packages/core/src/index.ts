/**
 * @ktruckenmiller/argo8s-core
 * 
 * Opinionated CDK8s library for Argo CD ApplicationSets with standardized patterns
 */

// Schema and types
export * from './schema';

// Configuration utilities
export {
  DEFAULT_CONFIG_BASENAME,
  SUPPORTED_CONFIG_EXTENSIONS,
  loadConfig,
  resolveConfigPath,
  defineEnvironments,
  getEnvironmentNames,
  getGitRepositoryUrl,
  getGitSha,
  getGitActor,
  getEnvironmentConfig,
  generateStandardLabels,
} from './config';

// ApplicationSet creation
export {
  createApplicationSet,
  createDeploymentChart,
} from './appset';

// Rendering utilities
export {
  renderManifests,
  renderManifestsToFile,
  renderEnvironmentManifests,
} from './render';

// App context helper
export { createAppContext, AppContextBuilder } from './context';
export type { AppContext, CreateAppContextOptions } from './context';
