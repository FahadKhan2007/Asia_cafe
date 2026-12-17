export const CURRENCY_SYMBOL = 'Rs.';
export const CURRENCY_CODE = 'PKR';

/**
 * Formats a numeric PKR value for clean QSR presentation, e.g. "Rs. 1,450"
 */
export const formatPKR = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return `${CURRENCY_SYMBOL} 0`;
  const hasFraction = Math.abs(num - Math.round(num)) >= 0.01;
  const formatted = num.toLocaleString('en-PK', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2
  });
  return `${CURRENCY_SYMBOL} ${formatted}`;
};

export default formatPKR;
