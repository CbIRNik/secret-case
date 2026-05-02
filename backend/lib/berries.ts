const DEFAULT_RUBLES_PER_BERRY = 10;
const BERRIES_SCALE = 100;
const BERRIES_EPSILON = 1e-8;

export const MAX_BERRIES = 1_000_000_000_000;

function roundScaled(value: number) {
  return Math.round((value + Math.sign(value) * BERRIES_EPSILON) * BERRIES_SCALE);
}

function floorScaled(value: number) {
  return Math.floor((value + BERRIES_EPSILON) * BERRIES_SCALE);
}

function ceilScaled(value: number) {
  return Math.ceil((value - BERRIES_EPSILON) * BERRIES_SCALE);
}

export function coerceNumericValue(value: unknown) {
  if (typeof value === 'number') {
    return value;
  }
  if (typeof value === 'string') {
    return Number(value);
  }
  if (value && typeof value === 'object' && typeof value.toString === 'function') {
    return Number(value.toString());
  }
  return Number.NaN;
}

export function normalizeRublesPerBerry(rate: number) {
  return Number.isFinite(rate) && rate > 0 ? rate : DEFAULT_RUBLES_PER_BERRY;
}

export function toBerryMinor(value: number) {
  if (!Number.isFinite(value)) {
    return Number.NaN;
  }
  return roundScaled(value);
}

export function fromBerryMinor(value: number) {
  return value / BERRIES_SCALE;
}

export function normalizeBerries(value: number) {
  if (!Number.isFinite(value)) {
    return Number.NaN;
  }
  return fromBerryMinor(toBerryMinor(value));
}

export function floorBerries(value: number) {
  if (!Number.isFinite(value)) {
    return Number.NaN;
  }
  return fromBerryMinor(floorScaled(value));
}

export function ceilBerries(value: number) {
  if (!Number.isFinite(value)) {
    return Number.NaN;
  }
  return fromBerryMinor(ceilScaled(value));
}

export function isValidBerriesAmount(value: number) {
  return Number.isFinite(value)
    && Math.abs(value) <= MAX_BERRIES
    && Math.abs(value - normalizeBerries(value)) < BERRIES_EPSILON;
}

export function compareBerries(left: number, right: number) {
  return toBerryMinor(left) - toBerryMinor(right);
}

export function addBerries(...values: number[]) {
  return fromBerryMinor(values.reduce((sum, value) => sum + toBerryMinor(value), 0));
}

export function subtractBerries(base: number, ...values: number[]) {
  return fromBerryMinor(values.reduce((sum, value) => sum - toBerryMinor(value), toBerryMinor(base)));
}

export function maxBerries(...values: number[]) {
  if (values.length === 0) {
    return 0;
  }
  return fromBerryMinor(Math.max(...values.map((value) => toBerryMinor(value))));
}

export function minBerries(...values: number[]) {
  if (values.length === 0) {
    return 0;
  }
  return fromBerryMinor(Math.min(...values.map((value) => toBerryMinor(value))));
}

export function convertMoneyMinorToBerries(amountMoneyMinor: number, rublesPerBerry: number) {
  return normalizeBerries(amountMoneyMinor / 100 / normalizeRublesPerBerry(rublesPerBerry));
}

export function roundMoneyMinorToBerries(amountMoneyMinor: number, rublesPerBerry: number) {
  return convertMoneyMinorToBerries(amountMoneyMinor, rublesPerBerry);
}

export function floorMoneyMinorToBerries(amountMoneyMinor: number, rublesPerBerry: number) {
  return floorBerries(amountMoneyMinor / 100 / normalizeRublesPerBerry(rublesPerBerry));
}

export function ceilMoneyMinorToBerries(amountMoneyMinor: number, rublesPerBerry: number) {
  return ceilBerries(amountMoneyMinor / 100 / normalizeRublesPerBerry(rublesPerBerry));
}
