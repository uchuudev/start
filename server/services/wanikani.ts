import type { WanikaniReviewBucket, WanikaniSection } from '../../src/types/dashboard';

import { cached, ensureOk, errorMeta, getEnv, missingConfig, readyMeta, ServiceError, withTimeout } from './shared';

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

/** Maps the WaniKani `/v2/summary` payload: buckets already available count as due reviews. */
export const mapWanikaniSummary = (summary: WanikaniSummary, now: number): WanikaniSection => {
  const reviews = summary.data?.reviews ?? [];
  const lessons = summary.data?.lessons ?? [];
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
    nextReviewsAt: summary.data?.next_reviews_at ?? undefined,
    upcomingReviews
  };
};

const loadWanikani = async (): Promise<WanikaniSection> => {
  const token = getEnv('WANIKANI_API_TOKEN');
  if (!token) {
    return {
      ...missingConfig('Set WANIKANI_API_TOKEN to show reviews and lessons.'),
      reviewsAvailable: 0,
      lessonsAvailable: 0,
      upcomingReviews: []
    };
  }

  const response = await withTimeout((signal) =>
    fetch('https://api.wanikani.com/v2/summary', {
      signal,
      headers: {
        Authorization: `Bearer ${token}`,
        'Wanikani-Revision': '20170710',
        Accept: 'application/json'
      }
    })
  );
  if (response.status === 401 || response.status === 403) {
    throw new ServiceError(`WaniKani rejected the API token (HTTP ${response.status}). Check WANIKANI_API_TOKEN.`);
  }
  await ensureOk(response, 'WaniKani summary request');

  return mapWanikaniSummary((await response.json()) as WanikaniSummary, Date.now());
};

export const getWanikani = async (): Promise<WanikaniSection> => {
  try {
    return await cached('wanikani', 60_000, loadWanikani);
  } catch (error) {
    return {
      ...errorMeta(error, 'WaniKani summary is unavailable.'),
      reviewsAvailable: 0,
      lessonsAvailable: 0,
      upcomingReviews: []
    };
  }
};
