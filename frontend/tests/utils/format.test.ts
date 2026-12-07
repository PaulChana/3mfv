import {describe, expect, it} from 'vitest';
import {formatSize} from '$lib/utils/format';

describe('formatSize', () => {
  it('uses the largest unit that keeps the number readable', () => {
    expect(formatSize(512, 'en')).toBe('512 byte');
    expect(formatSize(1500, 'en')).toBe('1.5 kB');
    expect(formatSize(2_400_000, 'en')).toBe('2.4 MB');
    expect(formatSize(345_000_000, 'en')).toBe('345 MB');
  });
});
