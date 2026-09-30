export function getNextPayday(currentDateStr, schedule = '15/30') {
  const currentDate = new Date(currentDateStr);
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const day = currentDate.getDate();

  if (schedule === '15/30' || schedule === '15/last') {
    const isFeb = month === 1;
    const lastDayOfMonth = new Date(year, month + 1, 0).getDate();

    if (day < 15) {
      return new Date(year, month, 15);
    } else if (day >= 15 && day < lastDayOfMonth) {
      return new Date(year, month, lastDayOfMonth);
    } else {
      return new Date(year, month + 1, 15);
    }
  }

  // Fallback for monthly
  return new Date(year, month + 1, day);
}

export function roundToCentavo(amount) {
  // Round to nearest 2 decimal places (centavos)
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function calculateUtangRepayment(principal, interestRate = 0, months = 1) {
  if (months <= 0) return 0;
  
  if (interestRate > 0) {
    // Simple interest for utang (common informal setup)
    const totalInterest = principal * (interestRate / 100);
    const totalAmount = principal + totalInterest;
    return roundToCentavo(totalAmount / months);
  }
  
  return roundToCentavo(principal / months);
}

export function getCutoffAllocation(amount, cutoffAssignment = 'auto') {
  if (cutoffAssignment === '1st_cutoff') {
    return { cutoff1: amount, cutoff2: 0 };
  } else if (cutoffAssignment === '2nd_cutoff') {
    return { cutoff1: 0, cutoff2: amount };
  } else if (cutoffAssignment === 'split' || cutoffAssignment === 'auto') {
    const half = roundToCentavo(amount / 2);
    return { cutoff1: half, cutoff2: roundToCentavo(amount - half) };
  }
  return { cutoff1: amount, cutoff2: 0 };
}
