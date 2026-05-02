import {
  type ABPlatformApi,
  type ActorContext,
  type ActorRole,
  type AuthRole,
  type BuildExperimentReportResponse,
  type CreateExperimentRequest,
  type CreateFlagRequest,
  type DecisionRequest,
  type EventsMetricsResponse,
  type FlagValue,
  type IngestEventsResponse,
  type UpsertMetricDefinitionRequest,
} from "~~/integrations/ab-platform"

export interface AssignmentContext {
  token: string
  value: string | number | boolean | null
  decisionId: string
  experimentKey: string
  variantKey: string
}

export interface IABTestService {
  setActor(userId: string, roles: AuthRole[]): void
  clearActor(): void
  getActor(): ActorContext | null
  registerUser(input: {
    email: string
    password: string
    name: string
  }): Promise<{ id: string }>
  updateUserRoles(input: { userId: string; roles: AuthRole[] }): Promise<void>
  getUser(
    userId: string,
  ): Promise<{ id: string; email: string; name: string; roles: AuthRole[] }>
  createFlag(input: CreateFlagRequest): Promise<void>
  listFlags(): Promise<Array<{ id: string; key: string; value_type: string }>>
  createExperiment(input: CreateExperimentRequest): Promise<void>
  listExperiments(flagKey?: string): Promise<Array<{
    id: string
    experiment_key: string
    flag_key: string
    name: string
    description?: string
    status: string
    traffic_bp?: number
    salt?: string
    priority?: number
    owner_user_id: string
    created_at?: string
    updated_at?: string
    variants?: Array<{
      id: string
      name: string
      value?: FlagValue
      weight_bp: number
      is_control: boolean
      created_at?: string
      updated_at?: string
    }>
  }>>
  startExperiment(id: string): Promise<void>
  pauseExperiment(id: string): Promise<void>
  resumeExperiment(id: string): Promise<void>
  closeExperiment(id: string): Promise<void>
  decide(request: DecisionRequest): Promise<AssignmentContext>
  trackEvent(input: {
    eventTypeKey: string
    userId: string
    decisionId: string
    token: string
    props?: Record<string, unknown>
  }): Promise<IngestEventsResponse>
  upsertEventType(input: {
    key: string
    flagKey: string
    name: string
    description?: string
    requiresExposure?: boolean
    isExposure?: boolean
    requiredProps?: string[]
  }): Promise<void>
  getEventsMetrics(input: {
    flagKey?: string
    experimentKey?: string
    variantKey?: string
    eventTypeKey?: string
  }): Promise<EventsMetricsResponse>
  upsertMetricDefinition(input: UpsertMetricDefinitionRequest): Promise<void>
  bindMetricToExperiment(input: {
    experimentKey: string
    metricKey: string
    role:
      | "EXPERIMENT_METRIC_ROLE_PRIMARY"
      | "EXPERIMENT_METRIC_ROLE_GUARDRAIL"
      | "EXPERIMENT_METRIC_ROLE_SECONDARY"
  }): Promise<void>
  recomputeMetrics(input: {
    experimentKey: string
    from: string
    to: string
  }): Promise<number>
  buildReport(input: {
    experimentKey: string
    from: string
    to: string
  }): Promise<BuildExperimentReportResponse>
}

export class ABTestService implements IABTestService {
  private readonly api: ABPlatformApi
  private actor: ActorContext | null = null

  constructor(api: ABPlatformApi) {
    this.api = api
  }

  setActor(userId: string, roles: AuthRole[]): void {
    this.actor = {
      userId: userId.trim(),
      roles: roles.map((role) => this.authRoleToActorRole(role)),
    }
    this.api.setActor(this.actor)
  }

  clearActor(): void {
    this.actor = null
    this.api.setActor(null)
  }

  getActor(): ActorContext | null {
    return this.actor
  }

  async registerUser(input: {
    email: string
    password: string
    name: string
  }): Promise<{ id: string }> {
    const createdBy = this.actor?.userId || "bootstrap-admin"
    const user = await this.api.createUser({
      email: input.email.trim(),
      password: input.password,
      name: input.name.trim(),
      roles: ["VIEWER"],
      created_by: createdBy,
    })
    return { id: user.id }
  }

  async updateUserRoles(input: {
    userId: string
    roles: AuthRole[]
  }): Promise<void> {
    const updatedBy = this.actor?.userId || "bootstrap-admin"
    await this.api.updateUserRoles({
      user_id: input.userId,
      roles: input.roles,
      updated_by: updatedBy,
    })
  }

  getUser(
    userId: string,
  ): Promise<{ id: string; email: string; name: string; roles: AuthRole[] }> {
    return this.api.getUser(userId)
  }

  async createFlag(input: CreateFlagRequest): Promise<void> {
    await this.api.createFlag(input)
  }

  async listFlags(): Promise<
    Array<{ id: string; key: string; value_type: string }>
  > {
    const response = await this.api.listFlags()
    return response.items || []
  }

  async createExperiment(input: CreateExperimentRequest): Promise<void> {
    await this.api.createExperiment(input)
  }

  async listExperiments(
    flagKey?: string,
  ): Promise<Array<{
    id: string
    experiment_key: string
    flag_key: string
    name: string
    description?: string
    status: string
    traffic_bp?: number
    salt?: string
    priority?: number
    owner_user_id: string
    created_at?: string
    updated_at?: string
    variants?: Array<{
      id: string
      name: string
      value?: FlagValue
      weight_bp: number
      is_control: boolean
      created_at?: string
      updated_at?: string
    }>
  }>> {
    const response = await this.api.listExperiments(flagKey)
    return response.items || []
  }

  async startExperiment(id: string): Promise<void> {
    await this.api.startExperiment(id)
  }

  async pauseExperiment(id: string): Promise<void> {
    await this.api.pauseExperiment(id)
  }

  async resumeExperiment(id: string): Promise<void> {
    await this.api.resumeExperiment(id)
  }

  async closeExperiment(id: string): Promise<void> {
    await this.api.closeExperiment(id)
  }

  async decide(request: DecisionRequest): Promise<AssignmentContext> {
    const response = await this.api.decide(request)
    const claims = this.decodeAssignmentToken(response.token)

    return {
      token: response.token,
      value: this.normalizeValue(response.value),
      decisionId: claims.decision_id || crypto.randomUUID(),
      experimentKey: claims.experiment_key || "",
      variantKey: claims.variant_key || "",
    }
  }

  trackEvent(input: {
    eventTypeKey: string
    userId: string
    decisionId: string
    token: string
    props?: Record<string, unknown>
  }): Promise<IngestEventsResponse> {
    return this.api.ingestEvents([
      {
        event_id: crypto.randomUUID(),
        event_type_key: input.eventTypeKey,
        decision_id: input.decisionId,
        person_id: input.userId,
        event_time: new Date().toISOString(),
        assignment_token: input.token,
        props: input.props || {},
      },
    ])
  }

  async upsertEventType(input: {
    key: string
    flagKey: string
    name: string
    description?: string
    requiresExposure?: boolean
    isExposure?: boolean
    requiredProps?: string[]
  }): Promise<void> {
    await this.api.upsertEventType({
      key: input.key.trim(),
      flag_key: input.flagKey.trim(),
      name: input.name.trim(),
      description: input.description || "",
      requires_exposure: input.requiresExposure || false,
      is_exposure: input.isExposure || false,
      required_props: input.requiredProps || [],
    })
  }

  getEventsMetrics(input: {
    flagKey?: string
    experimentKey?: string
    variantKey?: string
    eventTypeKey?: string
  }): Promise<EventsMetricsResponse> {
    return this.api.getEventsMetrics({
      flag_key: input.flagKey,
      experiment_key: input.experimentKey,
      variant_key: input.variantKey,
      event_type_key: input.eventTypeKey,
    })
  }

  async upsertMetricDefinition(
    input: UpsertMetricDefinitionRequest,
  ): Promise<void> {
    await this.api.upsertMetricDefinition(input)
  }

  async bindMetricToExperiment(input: {
    experimentKey: string
    metricKey: string
    role:
      | "EXPERIMENT_METRIC_ROLE_PRIMARY"
      | "EXPERIMENT_METRIC_ROLE_GUARDRAIL"
      | "EXPERIMENT_METRIC_ROLE_SECONDARY"
  }): Promise<void> {
    await this.api.upsertExperimentMetricBinding({
      experiment_key: input.experimentKey,
      metric_key: input.metricKey,
      role: input.role,
    })
  }

  async recomputeMetrics(input: {
    experimentKey: string
    from: string
    to: string
  }): Promise<number> {
    const response = await this.api.recomputeExperimentMetrics({
      experiment_key: input.experimentKey,
      from_time: input.from,
      to_time: input.to,
    })
    return Number(response.rows_upserted || 0)
  }

  buildReport(input: {
    experimentKey: string
    from: string
    to: string
  }): Promise<BuildExperimentReportResponse> {
    return this.api.buildExperimentReport({
      experiment_key: input.experimentKey,
      from_time: input.from,
      to_time: input.to,
    })
  }

  private authRoleToActorRole(role: AuthRole): ActorRole {
    switch (role) {
      case "ADMIN":
        return "admin"
      case "APPROVER":
        return "approver"
      case "EXPERIMENTER":
        return "experimenter"
      case "REVIEW_SERVICE":
        return "review_service"
      default:
        return "viewer"
    }
  }

  private normalizeValue(value?: FlagValue): string | number | boolean | null {
    if (!value) {
      return null
    }
    if (typeof value.b === "boolean") {
      return value.b
    }
    if (typeof value.n === "number") {
      return value.n
    }
    if (typeof value.s === "string") {
      return value.s
    }
    return null
  }

  private decodeAssignmentToken(token: string): {
    decision_id?: string
    experiment_key?: string
    variant_key?: string
  } {
    try {
      const [, payload] = token.split(".")
      if (!payload) {
        return {}
      }
      const normalized = payload.replace(/-/g, "+").replace(/_/g, "/")
      const padded = normalized.padEnd(
        Math.ceil(normalized.length / 4) * 4,
        "=",
      )
      const decoded = JSON.parse(this.base64Decode(padded)) as Record<
        string,
        string
      >

      return {
        decision_id: decoded.decision_id,
        experiment_key: decoded.experiment_key,
        variant_key: decoded.variant_key,
      }
    } catch {
      return {}
    }
  }

  private base64Decode(input: string): string {
    if (typeof atob === "function") {
      return atob(input)
    }
    return Buffer.from(input, "base64").toString("utf-8")
  }
}
