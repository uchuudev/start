import { coolifyTone, toneText, type Tone } from '@/components/dashboard/tone';
import { formatRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { CardPayloads, DataCardId } from '@/types/cards';

type Lamp = {
  id: DataCardId;
  /** Short name of the feed, e.g. "CAL". */
  label: string;
  /** Its one headline value; empty while it loads. */
  value: string;
  tone: Tone;
  /** Things that want attention behind this lamp (a failed feed, apps that are not up). */
  issues: number;
};

const worst = (tones: Tone[]): Tone => (['down', 'warn', 'idle', 'ok'] as const).find((tone) => tones.includes(tone)) ?? 'ok';

const lampFor = (id: DataCardId, data: Partial<CardPayloads>): Lamp => {
  const base = { id, value: '', tone: 'idle' as Tone, issues: 0 };
  const failed = (label: string): Lamp => ({ ...base, label, value: 'error', tone: 'down', issues: 1 });

  switch (id) {
    case 'calendar': {
      const calendar = data.calendar;
      if (!calendar) {
        return { ...base, label: 'CAL' };
      }
      if (calendar.status === 'error') {
        return failed('CAL');
      }
      const next = calendar.events[0];
      return { ...base, label: 'CAL', value: next ? formatRelative(next.startsAt) : 'clear', tone: 'ok' };
    }
    case 'currency': {
      const currency = data.currency;
      if (!currency) {
        return { ...base, label: 'FX' };
      }
      if (currency.status === 'error') {
        return failed('FX');
      }
      const rate = currency.rates[0];
      return { ...base, label: 'FX', value: rate ? `${rate.currency} ${rate.amount}` : 'no rates', tone: 'ok' };
    }
    case 'wanikani': {
      const wanikani = data.wanikani;
      if (!wanikani) {
        return { ...base, label: 'WK' };
      }
      if (wanikani.status === 'error') {
        return failed('WK');
      }
      return { ...base, label: 'WK', value: `${wanikani.reviewsAvailable} due`, tone: 'ok' };
    }
    case 'server': {
      const server = data.server;
      if (!server) {
        return { ...base, label: 'SRV' };
      }
      if (server.status === 'error') {
        return failed('SRV');
      }
      const high = Math.max(server.memory.usedPercent, server.disk?.usedPercent ?? 0);
      const tone: Tone = high >= 92 ? 'down' : high >= 80 ? 'warn' : 'ok';
      return { ...base, label: 'SRV', value: `mem ${server.memory.usedPercent}%`, tone, issues: tone === 'ok' ? 0 : 1 };
    }
    case 'coolify': {
      const coolify = data.coolify;
      if (!coolify) {
        return { ...base, label: 'APPS' };
      }
      if (coolify.status === 'error') {
        return failed('APPS');
      }
      const up = coolify.apps.filter((app) => app.state === 'up').length;
      const notUp = coolify.apps.filter((app) => app.state === 'down' || app.state === 'degraded').length;
      return {
        ...base,
        label: 'APPS',
        value: `${up}/${coolify.apps.length} up`,
        tone: worst(coolify.apps.map((app) => coolifyTone[app.state])),
        issues: notUp
      };
    }
  }
};

type StatusLineProps = {
  /** The server cards on screen, in display order. */
  ids: readonly DataCardId[];
  data: Partial<CardPayloads>;
};

/**
 * The status line of the top bar: one overall verdict, then a lamp per feed with its headline
 * value. The verdict is always visible; the lamps appear when there is room for them.
 */
export const StatusLine = ({ ids, data }: StatusLineProps): React.JSX.Element | null => {
  if (!ids.length) {
    return null;
  }

  const lamps = ids.map((id) => lampFor(id, data));
  const waiting = lamps.some((lamp) => !lamp.value);
  const issues = lamps.reduce((total, lamp) => total + lamp.issues, 0);
  const overall: Tone = issues ? worst(lamps.filter((lamp) => lamp.issues).map((lamp) => lamp.tone)) : waiting ? 'idle' : 'ok';
  const verdict = issues ? `${issues} ${issues === 1 ? 'issue' : 'issues'}` : waiting ? 'connecting' : 'nominal';

  return (
    <div className="flex min-w-0 flex-1 items-center gap-4 overflow-hidden" data-status={overall}>
      <p className={cn('readout flex shrink-0 items-center gap-2 text-xs font-medium uppercase tracking-wide', toneText[overall])}>
        <span className={cn('lamp', waiting && !issues && 'animate-pulse')} aria-hidden="true" />
        {verdict}
      </p>
      {/* One line high and wrapping: a lamp that does not fit drops out whole instead of being cut off. */}
      <ul className="hidden h-4 min-w-0 flex-wrap items-center gap-x-4 gap-y-2 overflow-hidden border-l pl-4 md:flex" aria-label="Feeds">
        {lamps.map((lamp) => (
          <li key={lamp.id} className="readout flex h-4 shrink-0 items-center gap-1.5 whitespace-nowrap text-[11px]" data-lamp={lamp.id}>
            <span className={cn('lamp h-1.5 w-1.5', toneText[lamp.tone])} aria-hidden="true" />
            <span className="font-medium tracking-wider text-muted-foreground">{lamp.label}</span>
            <span>{lamp.value || '…'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
