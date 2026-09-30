export function getNextPayday(currentDateStr = new Date(), schedule = '15/30') {
  const currentDate = new Date(currentDateStr);
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const day = currentDate.getDate();

  if (schedule === '15/30' || schedule === '15/last') {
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
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function calculateUtangRepayment(principal, interestRate = 0, months = 1) {
  if (months <= 0) return 0;
  
  if (interestRate > 0) {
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

export function getPaydayBadgeInfo(currentDate = new Date(), schedule = '15/30', isTL = false) {
  const nextPayday = getNextPayday(currentDate, schedule);
  const now = new Date(currentDate);
  
  // Calculate difference in whole calendar days
  const diffTime = nextPayday.setHours(0, 0, 0, 0) - now.setHours(0, 0, 0, 0);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

  const monthNamesEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthNamesTl = ['Ene', 'Peb', 'Mar', 'Abr', 'May', 'Hun', 'Hul', 'Ago', 'Set', 'Okt', 'Nob', 'Dis'];
  
  const monthStr = isTL ? monthNamesTl[nextPayday.getMonth()] : monthNamesEn[nextPayday.getMonth()];
  const dateStr = `${monthStr} ${nextPayday.getDate()}`;

  let daysLabel = '';
  if (diffDays <= 0) {
    daysLabel = isTL ? 'Sahod Day Ngayon! 🎉' : 'Payday Today! 🎉';
  } else if (diffDays === 1) {
    daysLabel = isTL ? 'Bukas na ang Sahod! ⏳' : 'Payday Tomorrow! ⏳';
  } else {
    daysLabel = isTL ? `${diffDays} araw bago sumahod` : `${diffDays} days to payday`;
  }

  return {
    nextDate: nextPayday,
    formattedDate: dateStr,
    daysRemaining: Math.max(0, diffDays),
    label: daysLabel,
    isPaydaySoon: diffDays <= 3,
  };
}
