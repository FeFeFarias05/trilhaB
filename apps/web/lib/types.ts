export interface CalculationMemo {
  rule: string;
  inputs: Record<string, string>;
  steps: string[];
  result: string;
}

export interface Exception {
  id: number;
  contractCode: string;
  movementId: number;
  code: string;
  severity: string;
  direction: string | null;
  chargedAmount: string | null;
  dueAmount: string | null;
  difference: string | null;
  status: string;
  obsolete: boolean;
  calculationMemo: unknown;
  regionCode: string;
}

export interface PendingItem {
  id: number;
  contractCode: string;
  movementId: number;
  miroDocNumber: string;
  line: number;
  measurementRefId: string | null;
  reason: string;
  regionCode: string;
}

export type Result<T> = { ok: true; data: T[] } | { ok: false };

export interface Decision {
  action: string;
  reason: string | null;
  comment: string | null;
  decider: string | null;
  decidedAt: string;
}

export interface TimelineEvent {
  id: number;
  type: string;
  source: string;
  status: string;
  startDate: string | null;
  endDate: string | null;
  amount: string | null;
  literalExcerpt: string | null;
}

export interface TimelinePrice {
  seqId: number;
  unitPrice: string | null;
  termStartDate: string | null;
  termEndDate: string | null;
  sourceAddendumNumber: string | null;
}

export interface Timeline {
  startDate: string;
  originalEndDate: string;
  events: TimelineEvent[];
  prices: TimelinePrice[];
  termAtServiceDate: {
    effectiveEnd: string | null;
    cutoffDate: string | null;
    suspended: boolean;
    appliedEventIds: number[];
    currentPrice: TimelinePrice | null;
  } | null;
}

export interface Workspace {
  exception: Exception;
  serviceDate: string | null;
  timeline: Timeline;
  clause: { type: string; text: string; fileName: string | null } | null;
  noClauseReason: string | null;
}

export interface Suggestion {
  id: number;
  contractCode: string;
  regionCode: string;
  type: string;
  startDate: string | null;
  endDate: string | null;
  amount: string | null;
  literalExcerpt: string | null;
  fileName: string | null;
  extractionSource: string | null;
  status: string;
  decidedBy: string | null;
  decidedAt: string | null;
  rejectionReason: string | null;
  decisionComment: string | null;
}

export interface ExtractionFailure {
  attachmentId: string;
  contractCode: string;
  regionCode: string;
  fileName: string;
  attempts: number;
}
