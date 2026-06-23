import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// ─── localStorage mock ──────────────────────────────────────────────────────
// api.ts accesses localStorage at module scope via helper functions, so we
// set up a lightweight in-memory mock before importing the module.

const localStorageStore: Record<string, string> = {};

const localStorageMock = {
  getItem: vi.fn((key: string) => localStorageStore[key] ?? null),
  setItem: vi.fn((key: string, value: string) => { localStorageStore[key] = value; }),
  removeItem: vi.fn((key: string) => { delete localStorageStore[key]; }),
  clear: vi.fn(() => { Object.keys(localStorageStore).forEach(k => delete localStorageStore[k]); }),
};

vi.stubGlobal('localStorage', localStorageMock);

// ─── fetch mock ─────────────────────────────────────────────────────────────

const fetchMock = vi.fn();
vi.stubGlobal('fetch', fetchMock);

function mockFetch(data: unknown) {
  fetchMock.mockResolvedValueOnce({
    ok: true,
    json: async () => data,
  });
}

function mockFetchError() {
  fetchMock.mockResolvedValueOnce({ ok: false, status: 500 });
}

// Import AFTER globals are stubbed so the module picks up the mocks.
const { fetchStoryIds, fetchStory } = await import('../api');

// ─── helpers ────────────────────────────────────────────────────────────────

function makeRawStory(id: number) {
  return { id, type: 'story', by: 'user', time: 1000000, title: `Story ${id}`, score: 10, descendants: 0 };
}

const THIRTY_MINUTES = 30 * 60 * 1000;

// ─── fetchStoryIds ──────────────────────────────────────────────────────────

describe('fetchStoryIds', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    localStorageMock.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('fetches from the API and caches to localStorage on first call', async () => {
    const ids = [1, 2, 3];
    mockFetch(ids);

    const result = await fetchStoryIds('top');

    expect(result).toEqual(ids);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(localStorageMock.setItem).toHaveBeenCalledWith(
      'hn_feed_top',
      expect.stringContaining('"data":[1,2,3]'),
    );
  });

  it('returns localStorage cache without hitting the API on second call (new module instance)', async () => {
    // Prime localStorage directly
    const ids = [4, 5, 6];
    localStorageMock.setItem('hn_feed_best', JSON.stringify({ data: ids, timestamp: Date.now() }));

    const result = await fetchStoryIds('best');

    expect(result).toEqual(ids);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('ignores expired localStorage cache and re-fetches', async () => {
    const stale = [7, 8, 9];
    const fresh = [10, 11, 12];

    // Write an entry that is 31 minutes old (past the 30-minute LS TTL)
    localStorageMock.setItem('hn_feed_new', JSON.stringify({
      data: stale,
      timestamp: Date.now() - (THIRTY_MINUTES + 60_000),
    }));

    mockFetch(fresh);

    const result = await fetchStoryIds('new');

    expect(result).toEqual(fresh);
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});

// ─── fetchStory ─────────────────────────────────────────────────────────────

describe('fetchStory', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    localStorageMock.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('fetches a story and caches it to localStorage', async () => {
    const raw = makeRawStory(42);
    mockFetch(raw);

    const story = await fetchStory(42);

    expect(story).toMatchObject({ id: 42, title: 'Story 42' });
    expect(localStorageMock.setItem).toHaveBeenCalledWith(
      'hn_story_42',
      expect.stringContaining('"id":42'),
    );
  });

  it('returns a story from localStorage without hitting the API', async () => {
    const raw = makeRawStory(99);
    localStorageMock.setItem('hn_story_99', JSON.stringify({ data: raw, timestamp: Date.now() }));

    const story = await fetchStory(99);

    expect(story).toMatchObject({ id: 99 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns null and does not throw when the API errors', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFetchError();
    const story = await fetchStory(404);
    expect(story).toBeNull();
    spy.mockRestore();
  });

  it('returns null for non-story item types', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ id: 1, type: 'comment', by: 'user', time: 1000000, score: 0, descendants: 0, title: 'comment text' }),
    });

    const story = await fetchStory(1);
    expect(story).toBeNull();
  });

  it('ignores expired localStorage cache and re-fetches', async () => {
    const stale = makeRawStory(55);
    const fresh = { ...makeRawStory(55), title: 'Updated title' };

    localStorageMock.setItem('hn_story_55', JSON.stringify({
      data: stale,
      timestamp: Date.now() - (THIRTY_MINUTES + 60_000),
    }));

    mockFetch(fresh);

    const story = await fetchStory(55);
    expect(story?.title).toBe('Updated title');
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
