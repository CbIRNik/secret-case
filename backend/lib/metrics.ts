const counters: Record<string, number> = {};
const histograms: Record<string, number[]> = {};

export function incCounter(name: string, v = 1) {
  counters[name] = (counters[name] || 0) + v;
}

export function observeHistogram(name: string, value: number) {
  histograms[name] = histograms[name] || [];
  histograms[name].push(value);
}

function fmtPromCounter(name: string, value: number) {
  return `${name} ${value}\n`;
}

function fmtPromSummary(name: string, values: number[]) {
  if (!values || values.length === 0) return `${name}_count 0\n`;
  const count = values.length;
  const sum = values.reduce((a, b) => a + b, 0);
  const avg = sum / count;
  return `${name}_count ${count}\n${name}_sum ${sum}\n${name}_avg ${avg}\n`;
}

export function getMetricsText() {
  let out = '';
  for (const k of Object.keys(counters)) {
    out += fmtPromCounter(k, counters[k] ?? 0);
  }
  for (const k of Object.keys(histograms)) {
    out += fmtPromSummary(k, histograms[k] ?? []);
  }
  return out;
}

export function resetMetrics() {
  for (const k of Object.keys(counters)) delete counters[k];
  for (const k of Object.keys(histograms)) delete histograms[k];
}
