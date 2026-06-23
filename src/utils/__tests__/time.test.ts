import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getRelativeTime, extractDomain } from '../time';

// ─── getRelativeTime ────────────────────────────────────────────────────────

describe('getRelativeTime', () => {
  beforeEach(() => {
    // Pin Date.now() to a fixed point so tests are deterministic
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2024-01-01T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const now = new Date('2024-01-01T12:00:00Z').getTime();
  const unix = (offsetMs: number) => Math.floor((now - offsetMs) / 1000);

  it('returns "just now" for timestamps within the last minute', () => {
    expect(getRelativeTime(unix(30_000))).toBe('just now');
    expect(getRelativeTime(unix(59_000))).toBe('just now');
  });

  it('returns singular minute', () => {
    expect(getRelativeTime(unix(60_000))).toBe('1 minute ago');
  });

  it('returns plural minutes', () => {
    expect(getRelativeTime(unix(5 * 60_000))).toBe('5 minutes ago');
    expect(getRelativeTime(unix(59 * 60_000))).toBe('59 minutes ago');
  });

  it('returns singular hour', () => {
    expect(getRelativeTime(unix(60 * 60_000))).toBe('1 hour ago');
  });

  it('returns plural hours', () => {
    expect(getRelativeTime(unix(3 * 60 * 60_000))).toBe('3 hours ago');
    expect(getRelativeTime(unix(23 * 60 * 60_000))).toBe('23 hours ago');
  });

  it('returns singular day', () => {
    expect(getRelativeTime(unix(24 * 60 * 60_000))).toBe('1 day ago');
  });

  it('returns plural days', () => {
    expect(getRelativeTime(unix(3 * 24 * 60 * 60_000))).toBe('3 days ago');
    expect(getRelativeTime(unix(6 * 24 * 60 * 60_000))).toBe('6 days ago');
  });

  it('returns singular week', () => {
    expect(getRelativeTime(unix(7 * 24 * 60 * 60_000))).toBe('1 week ago');
  });

  it('returns plural weeks', () => {
    expect(getRelativeTime(unix(14 * 24 * 60 * 60_000))).toBe('2 weeks ago');
    expect(getRelativeTime(unix(21 * 24 * 60 * 60_000))).toBe('3 weeks ago');
  });
});

// ─── extractDomain ──────────────────────────────────────────────────────────

describe('extractDomain', () => {
  it('extracts a plain domain', () => {
    expect(extractDomain('https://example.com/some/path')).toBe('example.com');
  });

  it('strips the www. prefix', () => {
    expect(extractDomain('https://www.example.com/article')).toBe('example.com');
  });

  it('handles subdomains other than www', () => {
    expect(extractDomain('https://blog.example.com/post')).toBe('blog.example.com');
  });

  it('handles URLs without a path', () => {
    expect(extractDomain('https://github.com')).toBe('github.com');
  });

  it('returns empty string for undefined', () => {
    expect(extractDomain(undefined)).toBe('');
  });

  it('returns empty string for an invalid URL', () => {
    expect(extractDomain('not-a-url')).toBe('');
  });

  it('returns empty string for an empty string', () => {
    expect(extractDomain('')).toBe('');
  });

  it('handles URLs with ports', () => {
    expect(extractDomain('http://localhost:3000/page')).toBe('localhost');
  });
});
