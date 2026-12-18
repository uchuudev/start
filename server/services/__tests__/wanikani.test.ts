import { afterEach, describe, expect, it, vi } from 'vitest';

import { getWanikani, mapWanikaniSummary } from '../wanikani';
import { clearCache } from '../shared';

afterEach(() => clearCache());

const now = Date.parse('2026-12-18T12:00:00Z');
const at = (hours: number): string => new Date(now + hours * 3_600_000).toISOString();

const summary = {
  data: {
    lessons: [{ available_at: at(0), subject_ids: [1, 2, 3] }],
    next_reviews_at: at(-2),
    reviews: [
      { available_at: at(-2), subject_ids: [10, 11] },
      { available_at: at(0), subject_ids: [12] },
      { available_at: at(1), subject_ids: [] },
      { available_at: at(2), subject_ids: [13, 14, 15] },
      { available_at: at(3), subject_ids: [16] }
    ]
  }
};

describe('mapWanikaniSummary', () => {
  it('counts due reviews and lists upcoming non-empty buckets', () => {
    expect(mapWanikaniSummary(summary, now)).toMatchObject({
      status: 'ready',
      reviewsAvailable: 3,
      lessonsAvailable: 3,
      nextReviewsAt: at(-2),
      upcomingReviews: [
        { availableAt: at(2), count: 3 },
        { availableAt: at(3), count: 1 }
      ]
    });
  });

  it('copes with an empty summary', () => {
    expect(mapWanikaniSummary({ data: { lessons: [], reviews: [], next_reviews_at: null } }, now)).toMatchObject({
      reviewsAvailable: 0,
      lessonsAvailable: 0,
      nextReviewsAt: undefined,
      upcomingReviews: []
    });
  });
});

describe('getWanikani', () => {
  it('reports missing configuration without calling the API', async () => {
    vi.stubEnv('WANIKANI_API_TOKEN', '');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    expect((await getWanikani()).status).toBe('missing-config');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('sends the token and revision header', async () => {
    vi.stubEnv('WANIKANI_API_TOKEN', 'test-token');
    const fetchMock = vi.fn(async (_url: string | URL, _init?: RequestInit) => Response.json(summary));
    vi.stubGlobal('fetch', fetchMock);

    expect((await getWanikani()).status).toBe('ready');
    const headers = fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer test-token');
    expect(headers['Wanikani-Revision']).toBe('20170710');
  });

  it('explains a rejected token without echoing it', async () => {
    vi.stubEnv('WANIKANI_API_TOKEN', 'bad-token');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"error":"Unauthorized"}', { status: 401 })));

    const section = await getWanikani();
    expect(section.status).toBe('error');
    expect(section.message).toMatch(/WANIKANI_API_TOKEN/);
    expect(JSON.stringify(section)).not.toContain('bad-token');
  });
});
