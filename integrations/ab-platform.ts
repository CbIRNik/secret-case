export type AuthRole = 'ADMIN' | 'EXPERIMENTER' | 'APPROVER' | 'VIEWER' | 'REVIEW_SERVICE';
export type ActorRole = 'admin' | 'experimenter' | 'approver' | 'viewer' | 'review_service';

export interface ActorContext {
  userId: string;
  roles: ActorRole[];
}

export interface FlagValue {
  b?: boolean;
  n?: number;
  s?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  roles: AuthRole[];
}

export interface AuthCreateUserRequest {
  email: string;
  password: string;
  name: string;
  roles: AuthRole[];
  created_by: string;
}

export interface AuthUpdateUserRolesRequest {
  user_id: string;
  roles: AuthRole[];
  updated_by: string;
}

export interface CreateFlagRequest {
  key: string;
  value_type: 'FLAG_VALUE_TYPE_BOOL' | 'FLAG_VALUE_TYPE_NUMBER' | 'FLAG_VALUE_TYPE_STRING';
  default_value: FlagValue;
  description?: string;
}

export interface ListFlagsResponse {
  items: Array<{
    id: string;
    key: string;
    value_type: string;
    description?: string;
    created_at?: string;
    updated_at?: string;
  }>;
  total: number | string;
}

export interface CreateExperimentRequest {
  experiment_key: string;
  flag_key: string;
  name: string;
  description?: string;
  traffic_bp: number;
  salt: string;
  targeting_rule?: Record<string, unknown>;
  conflict_domain_key?: string;
  priority?: number;
  variants: Array<{
    name: string;
    value: FlagValue;
    weight_bp: number;
    is_control: boolean;
  }>;
}

export interface ListExperimentsResponse {
  items: Array<{
    id: string;
    experiment_key: string;
    flag_key: string;
    name: string;
    description?: string;
    status: string;
    traffic_bp?: number;
    salt?: string;
    priority?: number;
    owner_user_id: string;
    created_at?: string;
    updated_at?: string;
    variants?: Array<{
      id: string;
      name: string;
      value?: FlagValue;
      weight_bp: number;
      is_control: boolean;
      created_at?: string;
      updated_at?: string;
    }>;
  }>;
  total: number | string;
}

export interface DecisionRequest {
  flag_key: string;
  user_id: string;
  dsl_params?: Record<string, unknown>;
}

export interface DecisionResponse {
  token: string;
  value?: FlagValue;
}

export interface EventTypeRequest {
  key: string;
  flag_key: string;
  name: string;
  description?: string;
  requires_exposure?: boolean;
  is_exposure?: boolean;
  required_props?: string[];
}

export interface EventPayload {
  event_id: string;
  event_type_key: string;
  decision_id: string;
  person_id: string;
  event_time: string;
  assignment_token: string;
  props?: Record<string, unknown>;
}

export interface IngestEventsResponse {
  accepted: number;
  pending_attribution: number;
  duplicates: number;
  rejected: number;
  errors?: Array<{
    index: number;
    event_id?: string;
    code: string;
    message: string;
  }>;
}

export interface EventsMetricsResponse {
  items: Array<{
    event_type_key: string;
    events: number | string;
    unique_users: number | string;
  }>;
  pending_events: number | string;
}

export interface UpsertMetricDefinitionRequest {
  key: string;
  name: string;
  description?: string;
  formula_type:
    | 'METRIC_FORMULA_TYPE_COUNT'
    | 'METRIC_FORMULA_TYPE_UNIQUE_USERS'
    | 'METRIC_FORMULA_TYPE_RATE'
    | 'METRIC_FORMULA_TYPE_AVG_PROP'
    | 'METRIC_FORMULA_TYPE_P95_PROP';
  aggregation_unit:
    | 'METRIC_AGGREGATION_UNIT_EVENTS'
    | 'METRIC_AGGREGATION_UNIT_USERS';
  numerator_event_type_key?: string;
  denominator_event_type_key?: string;
  value_prop_key?: string;
  requires_exposure?: boolean;
}

export interface BuildExperimentReportResponse {
  experiment_key?: string;
  values: Array<{
    metric_key?: string;
    metric_name?: string;
    role?: string;
    variant_key?: string;
    value: number;
    numerator: number;
    denominator: number;
  }>;
  trend: Array<{
    metric_key?: string;
    variant_key?: string;
    value: number;
  }>;
}

type PostFetch = <TResponse>(
  request: string,
  options: {
    method: 'POST';
    headers: Record<string, string>;
    body?: BodyInit | Record<string, unknown> | null;
  },
) => Promise<TResponse>;

export class ABPlatformApi {
  private readonly basePath: string;
  private actor: ActorContext | null = null;

  constructor(basePath = '/api/ab') {
    this.basePath = basePath.replace(/\/$/, '');
  }

  setActor(actor: ActorContext | null): void {
    this.actor = actor;
  }

  createUser(payload: AuthCreateUserRequest): Promise<AuthUser> {
    return this.post('auth.AuthService/CreateUser', payload);
  }

  getUser(userId: string): Promise<AuthUser> {
    return this.post('auth.AuthService/GetUser', { user_id: userId });
  }

  updateUserRoles(payload: AuthUpdateUserRolesRequest): Promise<AuthUser> {
    return this.post('auth.AuthService/UpdateUserRoles', payload);
  }

  createFlag(payload: CreateFlagRequest): Promise<Record<string, unknown>> {
    return this.post('ab.experiment_registry.v1.FlagsService/CreateFlag', payload);
  }

  listFlags(): Promise<ListFlagsResponse> {
    return this.post('ab.experiment_registry.v1.FlagsService/ListFlags', {
      include_archived: false,
      limit: 100,
      offset: 0,
    });
  }

  createExperiment(payload: CreateExperimentRequest): Promise<Record<string, unknown>> {
    return this.post('ab.experiment_registry.v1.ExperimentsService/CreateExperiment', payload);
  }

  listExperiments(flagKey?: string): Promise<ListExperimentsResponse> {
    return this.post('ab.experiment_registry.v1.ExperimentsService/ListExperiments', {
      flag_key: flagKey || '',
      with_variants: true,
      limit: 100,
      offset: 0,
    });
  }

  startExperiment(id: string): Promise<Record<string, unknown>> {
    return this.post('ab.experiment_registry.v1.ExperimentsService/StartExperiment', { id });
  }

  pauseExperiment(id: string): Promise<Record<string, unknown>> {
    return this.post('ab.experiment_registry.v1.ExperimentsService/PauseExperiment', { id });
  }

  resumeExperiment(id: string): Promise<Record<string, unknown>> {
    return this.post('ab.experiment_registry.v1.ExperimentsService/ResumeExperiment', { id });
  }

  closeExperiment(id: string): Promise<Record<string, unknown>> {
    return this.post('ab.experiment_registry.v1.ExperimentsService/CloseExperiment', { id });
  }

  decide(request: DecisionRequest): Promise<DecisionResponse> {
    return this.post('ab.decision.v1.DecisionAdminService/Decide', request);
  }

  upsertEventType(payload: EventTypeRequest): Promise<EventTypeRequest> {
    return this.post('events.v1.EventsService/UpsertEventType', payload);
  }

  ingestEvents(events: EventPayload[]): Promise<IngestEventsResponse> {
    return this.post('events.v1.EventsService/IngestEvents', { events });
  }

  getEventsMetrics(payload: {
    flag_key?: string;
    experiment_key?: string;
    variant_key?: string;
    event_type_key?: string;
  }): Promise<EventsMetricsResponse> {
    return this.post('events.v1.EventsService/GetMetrics', payload);
  }

  upsertMetricDefinition(payload: UpsertMetricDefinitionRequest): Promise<Record<string, unknown>> {
    return this.post('metrics.v1.MetricsService/UpsertMetricDefinition', payload);
  }

  upsertExperimentMetricBinding(payload: {
    experiment_key: string;
    metric_key: string;
    role: 'EXPERIMENT_METRIC_ROLE_PRIMARY' | 'EXPERIMENT_METRIC_ROLE_GUARDRAIL' | 'EXPERIMENT_METRIC_ROLE_SECONDARY';
  }): Promise<Record<string, unknown>> {
    return this.post('metrics.v1.MetricsService/UpsertExperimentMetricBinding', payload);
  }

  recomputeExperimentMetrics(payload: {
    experiment_key: string;
    from_time: string;
    to_time: string;
  }): Promise<{ rows_upserted: number | string }> {
    return this.post('metrics.v1.MetricsService/RecomputeExperimentMetrics', payload);
  }

  buildExperimentReport(payload: {
    experiment_key: string;
    from_time: string;
    to_time: string;
  }): Promise<BuildExperimentReportResponse> {
    return this.post('metrics.v1.MetricsService/BuildExperimentReport', payload);
  }

  private post<T>(path: string, body: unknown): Promise<T> {
    const headers: Record<string, string> = {};
    if (this.actor?.userId) {
      headers['x-ab-actor-user-id'] = this.actor.userId;
    }
    if (this.actor?.roles?.length) {
      headers['x-ab-actor-roles'] = this.actor.roles.join(',');
    }

    const postFetch = fetch as PostFetch;
    return postFetch<T>(`${this.basePath}/${path}`, {
      method: 'POST',
      headers,
      body: (body ?? null) as BodyInit | Record<string, unknown> | null,
    });
  }
}
