import type { CoolifyAppState } from '@/types/dashboard';

/** The four status colours of the theme (`--ok`, `--warn`, `--down`, `--idle` in `src/index.css`). */
export type Tone = 'ok' | 'warn' | 'down' | 'idle';

/** Text colour of a tone; also colours `.lamp` and `.meter`, which use the current colour. */
export const toneText: Record<Tone, string> = {
  ok: 'text-ok',
  warn: 'text-warn',
  down: 'text-down',
  idle: 'text-idle'
};

export const toneBg: Record<Tone, string> = {
  ok: 'bg-ok',
  warn: 'bg-warn',
  down: 'bg-down',
  idle: 'bg-idle'
};

export const coolifyTone: Record<CoolifyAppState, Tone> = {
  up: 'ok',
  degraded: 'warn',
  down: 'down',
  unknown: 'idle'
};

/** Meter colour for a usage percentage: signal colour until it needs attention. */
export const usageTone = (percent: number, warnAt = 80, downAt = 92): string => {
  if (percent >= downAt) {
    return 'text-down';
  }
  return percent >= warnAt ? 'text-warn' : 'text-primary';
};
