import { getEnv, type CardEnv } from './services/shared';

/** `PORT`, or 3000 when it is unset or blank. Throws when it is not a port number. */
export const portFromEnv = (env: CardEnv): number => {
  const value = getEnv('PORT', env) ?? '3000';
  const port = /^\d+$/.test(value) ? Number(value) : Number.NaN;
  if (!(port <= 65_535)) {
    throw new Error(`PORT must be a whole number from 0 to 65535, not "${value}".`);
  }
  return port;
};
