import { describe, expect, it } from 'vitest';
import {
  formatDateThai,
  formatFullMonthYear,
  formatLAK,
  formatNumber,
  formatShortMonthYear,
  getYearMonthKey,
  parsePositiveInt,
} from '../utils/format';

describe('format utilities', () => {
  it('formats LAK currency with thousand separators and rounds decimals', () => {
    expect(formatLAK(7_500_000)).toBe('7,500,000 กีบ');
    expect(formatLAK(0)).toBe('0 กีบ');
    expect(formatLAK(1234.6)).toBe('1,235 กีบ');
    expect(formatLAK(Number.NaN)).toBe('0 กีบ');
    expect(formatLAK(Number.POSITIVE_INFINITY)).toBe('0 กีบ');
  });

  it('formats plain numbers safely', () => {
    expect(formatNumber(3_850_000)).toBe('3,850,000');
    expect(formatNumber(Number.NaN)).toBe('0');
  });

  it('formats Thai short and full month/year labels', () => {
    expect(formatShortMonthYear(2026, 10)).toBe('ต.ค. 2026');
    expect(formatShortMonthYear(2027, 3)).toBe('มี.ค. 2027');
    expect(formatFullMonthYear(2026, 10)).toBe('ตุลาคม 2026');
    expect(formatFullMonthYear(2027, 12)).toBe('ธันวาคม 2027');
  });

  it('formats Thai ISO dates and handles edge cases', () => {
    expect(formatDateThai('2026-10-05')).toBe('5 ต.ค. 2026');
    expect(formatDateThai('')).toBe('-');
    expect(formatDateThai('invalid')).toBe('invalid');
  });

  it('builds zero-padded YYYY-MM keys', () => {
    expect(getYearMonthKey(2027, 1)).toBe('2027-01');
    expect(getYearMonthKey(2026, 12)).toBe('2026-12');
  });

  it('parses positive integers from strings and numbers safely', () => {
    expect(parsePositiveInt('1,250,000')).toBe(1_250_000);
    expect(parsePositiveInt('  50000  ')).toBe(50_000);
    expect(parsePositiveInt(1234.4)).toBe(1234);
    expect(parsePositiveInt('-500')).toBe(0);
    expect(parsePositiveInt('abc')).toBe(0);
    expect(parsePositiveInt(Number.NaN)).toBe(0);
  });
});
