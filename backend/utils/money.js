/**
 * Decimal-safe financial arithmetic using integer minor units (paisas: 1 PKR = 100 paisas).
 * Prevents floating-point rounding drift in subtotals, discounts, taxes, and totals.
 */

const toPaisa = (amount) => {
  const num = Number(amount);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
};

const fromPaisa = (paisa) => {
  const num = Number(paisa);
  if (!Number.isFinite(num)) return 0;
  return Number((Math.round(num) / 100).toFixed(2));
};

const calcPercentPaisa = (basePaisa, percentage) => {
  const pct = Number(percentage);
  if (!Number.isFinite(pct) || basePaisa <= 0) return 0;
  return Math.round((basePaisa * pct) / 100);
};

const sumPaisa = (...values) =>
  values.reduce((acc, val) => acc + Math.round(Number(val) || 0), 0);

const formatPKR = (amount) => {
  const val = Math.round(Number(amount) || 0);
  return `Rs. ${val.toLocaleString('en-PK')}`;
};

module.exports = {
  toPaisa,
  fromPaisa,
  calcPercentPaisa,
  sumPaisa,
  formatPKR
};
