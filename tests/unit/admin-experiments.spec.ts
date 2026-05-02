import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  setActor: vi.fn(),
  createExperiment: vi.fn(),
  listExperiments: vi.fn(),
  bindMetricToExperiment: vi.fn(),
  startExperiment: vi.fn(),
  pauseExperiment: vi.fn(),
  resumeExperiment: vi.fn(),
  closeExperiment: vi.fn(),
  recomputeMetrics: vi.fn(),
  buildReport: vi.fn(),
  getEventsMetrics: vi.fn(),
  appendAuditLog: vi.fn(),
}));

vi.mock('~~/integrations/ab-platform', () => ({
  ABPlatformApi: class {
    constructor(_basePath: string) {}
  },
}));

vi.mock('~~/core/services/ABTestService', () => ({
  ABTestService: class {
    constructor(_api: unknown) {}

    setActor(userId: string, roles: string[]) {
      mocks.setActor(userId, roles);
    }

    createExperiment = mocks.createExperiment;
    listExperiments = mocks.listExperiments;
    bindMetricToExperiment = mocks.bindMetricToExperiment;
    startExperiment = mocks.startExperiment;
    pauseExperiment = mocks.pauseExperiment;
    resumeExperiment = mocks.resumeExperiment;
    closeExperiment = mocks.closeExperiment;
    recomputeMetrics = mocks.recomputeMetrics;
    buildReport = mocks.buildReport;
    getEventsMetrics = mocks.getEventsMetrics;
  },
}));

vi.mock('~~/backend/lib/admin/store', async () => {
  const actual = await vi.importActual<typeof import('../../backend/lib/admin/store')>(
    '~~/backend/lib/admin/store',
  );

  return {
    ...actual,
    appendAuditLog: mocks.appendAuditLog,
  };
});

const actor = {
  id: 'admin-1',
  email: 'admin@example.com',
  name: 'Admin',
  roles: ['ADMIN'],
  status: 'ACTIVE',
  blockedAt: null,
  createdAt: '2026-03-27T00:00:00.000Z',
} as const;

describe('platform admin experiments', () => {
  beforeEach(() => {
    process.env.AB_PLATFORM_ENABLED = 'true';
    mocks.setActor.mockReset();
    mocks.createExperiment.mockReset();
    mocks.listExperiments.mockReset();
    mocks.bindMetricToExperiment.mockReset();
    mocks.startExperiment.mockReset();
    mocks.pauseExperiment.mockReset();
    mocks.resumeExperiment.mockReset();
    mocks.closeExperiment.mockReset();
    mocks.recomputeMetrics.mockReset();
    mocks.buildReport.mockReset();
    mocks.getEventsMetrics.mockReset();
    mocks.appendAuditLog.mockReset();
  });

  afterEach(() => {
    delete process.env.AB_PLATFORM_ENABLED;
  });

  it('binds primary metric when creating supported experiment', async () => {
    const { createAdminExperiment } = await import('../../backend/lib/admin/experiments');

    mocks.createExperiment.mockResolvedValue(undefined);
    mocks.bindMetricToExperiment.mockResolvedValue(undefined);
    mocks.listExperiments.mockResolvedValue([
      {
        id: 'exp-1',
        experiment_key: 'spin-animation-v2',
        name: 'Spin animation v2',
        description: 'Animation test',
        flag_key: 'spin_animation_variant',
        traffic_bp: 10000,
        status: 'EXPERIMENT_STATUS_DRAFT',
        created_at: '2026-03-27T10:00:00.000Z',
        updated_at: '2026-03-27T10:00:00.000Z',
        variants: [
          {
            id: 'variant-a',
            name: 'control',
            value: { s: 'default' },
            weight_bp: 5000,
            is_control: true,
          },
          {
            id: 'variant-b',
            name: 'treatment',
            value: { s: 'flash' },
            weight_bp: 5000,
            is_control: false,
          },
        ],
      },
    ]);

    const experiment = await createAdminExperiment({} as never, actor as never, {
      key: 'spin-animation-v2',
      name: 'Spin animation v2',
      description: 'Animation test',
      flagKey: 'spin_animation_variant',
      trafficBp: 10000,
      variants: [
        { name: 'control', value: 'default', weightBp: 5000, isControl: true },
        { name: 'treatment', value: 'flash', weightBp: 5000, isControl: false },
      ],
    });

    expect(mocks.setActor).toHaveBeenCalledWith('admin-1', ['ADMIN']);
    expect(mocks.createExperiment).toHaveBeenCalledTimes(1);
    expect(mocks.bindMetricToExperiment).toHaveBeenCalledWith({
      experimentKey: 'spin-animation-v2',
      metricKey: 'spin_completed_count',
      role: 'EXPERIMENT_METRIC_ROLE_PRIMARY',
    });
    expect(mocks.appendAuditLog).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        actorUserId: 'admin-1',
        action: 'EXPERIMENT_CREATED',
        entityId: 'exp-1',
      }),
    );
    expect(experiment).toMatchObject({
      id: 'exp-1',
      key: 'spin-animation-v2',
      flagKey: 'spin_animation_variant',
      status: 'DRAFT',
    });
  });

  it('prefers metric report values over event fallback when report is available', async () => {
    const { buildPlatformAdminExperimentReport } = await import('../../backend/lib/ab/admin-experiments');

    mocks.listExperiments.mockResolvedValue([
      {
        id: 'exp-1',
        experiment_key: 'spin-animation-v2',
        name: 'Spin animation v2',
        description: 'Animation test',
        flag_key: 'spin_animation_variant',
        traffic_bp: 10000,
        status: 'EXPERIMENT_STATUS_RUNNING',
        created_at: '2026-03-20T10:00:00.000Z',
        updated_at: '2026-03-27T10:00:00.000Z',
        variants: [
          {
            id: 'variant-a',
            name: 'control',
            value: { s: 'default' },
            weight_bp: 5000,
            is_control: true,
          },
          {
            id: 'variant-b',
            name: 'treatment',
            value: { s: 'flash' },
            weight_bp: 5000,
            is_control: false,
          },
        ],
      },
    ]);
    mocks.recomputeMetrics.mockResolvedValue(2);
    mocks.buildReport.mockResolvedValue({
      experiment_key: 'spin-animation-v2',
      values: [
        {
          metric_key: 'spin_completed_count',
          role: 'EXPERIMENT_METRIC_ROLE_PRIMARY',
          variant_key: 'variant-a',
          value: 0.12,
          numerator: 12,
          denominator: 100,
        },
        {
          metric_key: 'spin_completed_count',
          role: 'EXPERIMENT_METRIC_ROLE_PRIMARY',
          variant_key: 'variant-b',
          value: 0.18,
          numerator: 18,
          denominator: 100,
        },
      ],
      trend: [],
    });
    mocks.getEventsMetrics
      .mockResolvedValueOnce({ items: [{ unique_users: 100 }], pending_events: 0 })
      .mockResolvedValueOnce({ items: [{ unique_users: 999 }], pending_events: 0 })
      .mockResolvedValueOnce({ items: [{ unique_users: 120 }], pending_events: 0 })
      .mockResolvedValueOnce({ items: [{ unique_users: 999 }], pending_events: 0 });

    const report = await buildPlatformAdminExperimentReport(actor, 'exp-1');

    expect(mocks.recomputeMetrics).toHaveBeenCalledTimes(1);
    expect(mocks.buildReport).toHaveBeenCalledTimes(1);
    expect(report).toMatchObject({
      experimentId: 'exp-1',
      status: 'RUNNING',
      variants: [
        {
          name: 'control',
          isControl: true,
          users: 100,
          conversionRate: 0.12,
        },
        {
          name: 'treatment',
          isControl: false,
          users: 120,
          conversionRate: 0.18,
        },
      ],
    });
  });

  it('falls back to event metrics when metric report is unavailable', async () => {
    const { buildPlatformAdminExperimentReport } = await import('../../backend/lib/ab/admin-experiments');

    mocks.listExperiments.mockResolvedValue([
      {
        id: 'exp-2',
        experiment_key: 'promo-badge-v2',
        name: 'Promo badge v2',
        description: 'Promo test',
        flag_key: 'promo_badge_variant',
        traffic_bp: 10000,
        status: 'EXPERIMENT_STATUS_RUNNING',
        created_at: '2026-03-20T10:00:00.000Z',
        updated_at: '2026-03-27T10:00:00.000Z',
        variants: [
          {
            id: 'variant-a',
            name: 'control',
            value: { s: 'default' },
            weight_bp: 5000,
            is_control: true,
          },
        ],
      },
    ]);
    mocks.recomputeMetrics.mockRejectedValue(new Error('metrics unavailable'));
    mocks.buildReport.mockReset();
    mocks.getEventsMetrics
      .mockResolvedValueOnce({ items: [{ unique_users: 40 }], pending_events: 0 })
      .mockResolvedValueOnce({ items: [{ unique_users: 10 }], pending_events: 0 });

    const report = await buildPlatformAdminExperimentReport(actor, 'exp-2');

    expect(mocks.buildReport).not.toHaveBeenCalled();
    expect(report?.variants[0]).toMatchObject({
      name: 'control',
      users: 40,
      conversionRate: 0.25,
    });
  });

  it('audits experiment status updates and throws when experiment is missing', async () => {
    const { updateAdminExperiment } = await import('../../backend/lib/admin/experiments');

    mocks.listExperiments
      .mockResolvedValueOnce([
        {
          id: 'exp-3',
          experiment_key: 'promo-copy-v2',
          name: 'Promo copy v2',
          description: 'Copy test',
          flag_key: 'promo_copy_variant',
          traffic_bp: 10000,
          status: 'EXPERIMENT_STATUS_RUNNING',
          created_at: '2026-03-20T10:00:00.000Z',
          updated_at: '2026-03-27T10:00:00.000Z',
          variants: [
            {
              id: 'variant-a',
              name: 'control',
              value: { s: 'default' },
              weight_bp: 5000,
              is_control: true,
            },
            {
              id: 'variant-b',
              name: 'treatment',
              value: { s: 'flash' },
              weight_bp: 5000,
              is_control: false,
            },
          ],
        },
      ])
      .mockResolvedValueOnce([]);

    const updated = await updateAdminExperiment({} as never, actor as never, {
      id: 'exp-3',
      action: 'start',
    });

    expect(updated).toMatchObject({
      id: 'exp-3',
      status: 'RUNNING',
    });
    expect(mocks.appendAuditLog).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        actorUserId: 'admin-1',
        action: 'EXPERIMENT_START',
        entityId: 'exp-3',
      }),
    );

    mocks.listExperiments.mockResolvedValue([]);
    await expect(
      updateAdminExperiment({} as never, actor as never, {
        id: 'missing',
        action: 'close',
      }),
    ).rejects.toMatchObject({
      statusCode: 404,
      statusMessage: 'Experiment not found',
    });
  });
});
