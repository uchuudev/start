import packageJson from '../package.json' with { type: 'json' };

/** Response header carrying `buildId` on every `/api` JSON response. */
export const buildIdHeader = 'X-Start-Build';

/**
 * Identifies the running server: `BUILD_ID` from env when set, otherwise the package version plus
 * the process start time. It changes on every deploy (and restart), which tells an open tab to
 * reload once. No host names or paths.
 */
export const buildId: string =
  process.env.BUILD_ID?.trim() || `${packageJson.version}-${Date.now().toString(36)}`;
