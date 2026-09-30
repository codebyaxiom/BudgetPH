import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getNextPayday, roundToCentavo, calculateUtangRepayment, getCutoffAllocation } from '../src/utils/phFinance.js';

describe('phFinance utils', () => {
  describe('getNextPayday (15/30 schedule)', () => {
    it('returns the 15th if current day is before 15th', () => {
      const next = getNextPayday('2024-03-05', '15/30');
      assert.equal(next.getFullYear(), 2024);
      assert.equal(next.getMonth(), 2); // March is 2
      assert.equal(next.getDate(), 15);
    });

    it('returns the last day of month if current day is 15th or after but before last day', () => {
      const next = getNextPayday('2024-03-15', '15/30');
      assert.equal(next.getFullYear(), 2024);
      assert.equal(next.getMonth(), 2);
      assert.equal(next.getDate(), 31);

      const next2 = getNextPayday('2024-03-20', '15/30');
      assert.equal(next2.getFullYear(), 2024);
      assert.equal(next2.getMonth(), 2);
      assert.equal(next2.getDate(), 31);
    });

    it('returns the 15th of the next month if current day is the last day of the month', () => {
      const next = getNextPayday('2024-03-31', '15/30');
      assert.equal(next.getFullYear(), 2024);
      assert.equal(next.getMonth(), 3); // April is 3
      assert.equal(next.getDate(), 15);
    });

    it('handles February leap year correctly', () => {
      const next = getNextPayday('2024-02-15', '15/30');
      assert.equal(next.getFullYear(), 2024);
      assert.equal(next.getMonth(), 1);
      assert.equal(next.getDate(), 29);

      const next2 = getNextPayday('2024-02-29', '15/30');
      assert.equal(next2.getFullYear(), 2024);
      assert.equal(next2.getMonth(), 2); // March is 2
      assert.equal(next2.getDate(), 15);
    });

    it('handles February non-leap year correctly', () => {
      const next = getNextPayday('2023-02-15', '15/30');
      assert.equal(next.getFullYear(), 2023);
      assert.equal(next.getMonth(), 1);
      assert.equal(next.getDate(), 28);

      const next2 = getNextPayday('2023-02-28', '15/30');
      assert.equal(next2.getFullYear(), 2023);
      assert.equal(next2.getMonth(), 2);
      assert.equal(next2.getDate(), 15);
    });
  });

  describe('roundToCentavo', () => {
    it('rounds numbers to exactly two decimal places', () => {
      assert.equal(roundToCentavo(100.123), 100.12);
      assert.equal(roundToCentavo(100.125), 100.13);
      assert.equal(roundToCentavo(100.128), 100.13);
      assert.equal(roundToCentavo(100), 100.00);
      assert.equal(roundToCentavo(0.1 + 0.2), 0.30); // Floating point precision test
    });
  });

  describe('calculateUtangRepayment', () => {
    it('calculates monthly repayment for zero interest', () => {
      assert.equal(calculateUtangRepayment(5000, 0, 1), 5000);
      assert.equal(calculateUtangRepayment(5000, 0, 2), 2500);
      assert.equal(calculateUtangRepayment(5000, 0, 3), 1666.67);
    });

    it('calculates monthly repayment with simple interest', () => {
      // 5000 principal, 10% total interest = 5500 / 2 months = 2750
      assert.equal(calculateUtangRepayment(5000, 10, 2), 2750);
      
      // 10000 principal, 5% total interest = 10500 / 3 months = 3500
      assert.equal(calculateUtangRepayment(10000, 5, 3), 3500);
    });

    it('returns 0 for invalid months', () => {
      assert.equal(calculateUtangRepayment(5000, 10, 0), 0);
      assert.equal(calculateUtangRepayment(5000, 10, -1), 0);
    });
  });

  describe('getCutoffAllocation', () => {
    it('allocates to 1st cutoff correctly', () => {
      assert.deepEqual(getCutoffAllocation(10000, '1st_cutoff'), { cutoff1: 10000, cutoff2: 0 });
    });

    it('allocates to 2nd cutoff correctly', () => {
      assert.deepEqual(getCutoffAllocation(10000, '2nd_cutoff'), { cutoff1: 0, cutoff2: 10000 });
    });

    it('splits evenly for split or auto', () => {
      assert.deepEqual(getCutoffAllocation(10000, 'split'), { cutoff1: 5000, cutoff2: 5000 });
      assert.deepEqual(getCutoffAllocation(10000, 'auto'), { cutoff1: 5000, cutoff2: 5000 });
    });

    it('handles odd numbers gracefully when splitting', () => {
      // 3333.33 split -> 1666.67 and 1666.66
      assert.deepEqual(getCutoffAllocation(3333.33, 'split'), { cutoff1: 1666.67, cutoff2: 1666.66 });
    });
  });
});
