export interface EventEnvelope {
  id: string;
  type: string;
  source: string;
  tenantId: string;
  time: string;
  schemaVersion: string;
  traceId?: string;
  data: Record<string, any>;
}
