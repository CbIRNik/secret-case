import { defineEventHandler, setHeader } from 'h3';
import { getMetricsText } from '../lib/metrics';

export default defineEventHandler((event) => {
  setHeader(event, 'content-type', 'text/plain; charset=utf-8');
  return getMetricsText();
});
