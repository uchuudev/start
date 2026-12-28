import type { WanikaniReviewBucket, WanikaniSection } from '../../src/types/dashboard';

import { ensureOk, readyMeta, ServiceError, withTimeout } from './shared';

type SummaryBucket = {
  available_at: string;
  subject_ids: number[];
};

export type WanikaniSummary = {
  data: {
    lessons: SummaryBucket[];
    next_reviews_at: string | null;
    reviews: SummaryBucket[];
  };
};

const countSubjects = (buckets: SummaryBucket[]): number =>
  buckets.reduce((total, bucket) => total + bucket.subject_ids.length, 0);

const areBuckets = (value: unknown): boolean =>
  Array.isArray(value) &&
  value.every((bucket: Partial<SummaryBucket> | null) => Array.isArray(bucket?.subject_ids) && !Number.isNaN(Date.parse(String(bucket.available_at))));

/** Maps the WaniKani `/v2/summary` payload: buckets already available count as due reviews. Throws when it has no counts. */
export const mapWanikaniSummary = (summary: WanikaniSummary, now: number): WanikaniSection => {
  if (!areBuckets(summary?.data?.reviews) || !areBuckets(summary.data.lessons)) {
    throw new ServiceError('WaniKani sent an unexpected answer.');
  }
  const { reviews, lessons } = summary.data;
  const reviewsAvailable = countSubjects(reviews.filter((bucket) => new Date(bucket.available_at).getTime() <= now));
  const upcomingReviews = reviews
    .filter((bucket) => bucket.subject_ids.length > 0 && new Date(bucket.available_at).getTime() > now)
    .slice(0, 6)
    .map<WanikaniReviewBucket>((bucket) => ({
      availableAt: bucket.available_at,
      count: bucket.subject_ids.length
    }));

  return {
    ...readyMeta(),
    reviewsAvailable,
    lessonsAvailable: countSubjects(lessons.filter((bucket) => new Date(bucket.available_at).getTime() <= now)),
    nextReviewsAt: summary.data.next_reviews_at ?? undefined,
    upcomingReviews
  };
};

/** Loads the WaniKani summary with the given API token. Throws on failure. */
export const loadWanikani = async (token: string, now = Date.now(), signal?: AbortSignal): Promise<WanikaniSection> => {
  const summary = await withTimeout(
    async (requestSignal) => {
      const response = await fetch('https://api.wanikani.com/v2/summary', {
        signal: requestSignal,
        headers: {
          Authorization: `Bearer ${token}`,
          'Wanikani-Revision': '20170710',
          Accept: 'application/json'
        }
      });
      if (response.status === 401 || response.status === 403) {
        throw new ServiceError(`WaniKani rejected the API token (HTTP ${response.status}). Check WANIKANI_API_TOKEN.`);
      }
      await ensureOk(response, 'WaniKani summary request');
      return (await response.json()) as WanikaniSummary;
    },
    8_000,
    signal
  );

  return mapWanikaniSummary(summary, now);
};
