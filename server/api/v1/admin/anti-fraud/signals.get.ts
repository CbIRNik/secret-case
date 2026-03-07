import { getQuery } from 'h3';
import { requireAnyRole } from '~~/server/lib/m1-auth';
import { listManualReviewSignals, listRecentSignals } from '~~/server/lib/anti-fraud/signals-store';

export default defineEventHandler(async (event) => {
  await requireAnyRole(event, ['ADMIN']);

  const query = getQuery(event);
  const limit = Math.min(200, Math.max(10, Number(query.limit ?? 50)));
  const config = useRuntimeConfig(event);
  const usePrisma = (config.mvp.persistenceDriver as string) === 'prisma';
  const manualReviewThreshold = Number(config.mvp.antiFraudManualReviewRiskScore ?? 60);

  const [recent, manualReview] = await Promise.all([
    listRecentSignals({
      limit,
      usePrisma,
      manualReviewThreshold,
    }),
    listManualReviewSignals({
      limit: Math.min(50, limit),
      usePrisma,
      manualReviewThreshold,
    }),
  ]);

  return {
    recent,
    manualReview,
    thresholds: {
      manualReview: manualReviewThreshold,
      reject: Number(config.mvp.antiFraudRejectRiskScore ?? 80),
      autoBlock: Number(config.mvp.antiFraudAutoBlockRiskScore ?? 90),
    },
  };
});
