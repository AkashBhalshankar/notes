import { formatINR } from './format';

describe('formatINR', () => {
  it('groups in lakh and crore', () => {
    expect(formatINR(1234567)).toBe('₹12,34,567');
    expect(formatINR(100000)).toBe('₹1,00,000');
    expect(formatINR(12345678)).toBe('₹1,23,45,678');
  });
  it('handles small, zero, negative and decimals', () => {
    expect(formatINR(0)).toBe('₹0');
    expect(formatINR(999)).toBe('₹999');
    expect(formatINR(1000)).toBe('₹1,000');
    expect(formatINR(-2500)).toBe('-₹2,500');
    expect(formatINR(1234.5)).toBe('₹1,234.50');
  });
});
