export type SectionStatus = 'ready' | 'error';

export type SectionMeta = {
  status: SectionStatus;
  message?: string;
  updatedAt?: string;
};

export type CurrencyRate = {
  currency: string;
  symbol: string;
  amount: string;
  rate: number;
};

export type CurrencySection = SectionMeta & {
  base: {
    currency: string;
    symbol: string;
    amount: string;
  };
  rates: CurrencyRate[];
};

export type SystemSection = SectionMeta & {
  hostname: string;
  platform: string;
  arch: string;
  uptimeSeconds: number;
  loadAverage: number[];
  cpuCount: number;
  cpuModel: string;
  memory: {
    total: number;
    free: number;
    used: number;
    usedPercent: number;
  };
  disk?: {
    mount: string;
    total: number;
    used: number;
    available: number;
    usedPercent: number;
  };
  temperatureCelsius?: number;
  nodeVersion: string;
};

export type CoolifyAppState = 'up' | 'degraded' | 'down' | 'unknown';

export type CoolifyApp = {
  id: string;
  kind: 'application' | 'service';
  name: string;
  /** Raw Coolify status word, e.g. "running" or "exited". */
  status: string;
  /** Health suffix from Coolify, e.g. "healthy" or "unhealthy". */
  health?: string;
  state: CoolifyAppState;
  url?: string;
  branch?: string;
  updatedAt?: string;
  faviconUrl?: string;
};

export type CoolifySection = SectionMeta & {
  apps: CoolifyApp[];
};

export type CalendarEvent = {
  id: string;
  title: string;
  startsAt: string;
  endsAt?: string;
  location?: string;
  calendar?: string;
} & (
  | { allDay: false }
  | {
      allDay: true;
      /** The first and last day (`YYYY-MM-DD`), which are the same in every time zone. */
      firstDay: string;
      lastDay: string;
    }
);

export type CalendarSection = SectionMeta & {
  events: CalendarEvent[];
};

export type WanikaniReviewBucket = {
  availableAt: string;
  count: number;
};

export type WanikaniSection = SectionMeta & {
  /** Left out when WaniKani could not be asked, which is not the same as 0. */
  reviewsAvailable?: number;
  lessonsAvailable?: number;
  nextReviewsAt?: string;
  upcomingReviews: WanikaniReviewBucket[];
};
