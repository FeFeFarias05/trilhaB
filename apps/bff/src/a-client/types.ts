export interface FiltersA {
  contractCode?: string;
  regionCode?: string;
}

export interface ExceptionA {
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

export interface PendingItemA {
  id: number;
  contractCode: string;
  movementId: number;
  miroDocNumber: string;
  line: number;
  measurementRefId: string | null;
  reason: string;
  regionCode: string;
}

export interface DecisionA {
  action: string;
  reason: string | null;
  comment: string | null;
  decider: string;
  decidedAt: string;
}

export interface DecisionResultA {
  id: number;
  regionCode: string;
  status: string;
  decision: DecisionA;
}

export interface HistoryA {
  id: number;
  regionCode: string;
  status: string;
  decisions: DecisionA[];
}

export interface ClauseA {
  type: string;
  text: string;
  fileName: string | null;
}

export interface WorkspaceA {
  exception: ExceptionA;
  serviceDate: string | null;
  timeline: Record<string, unknown>;
  clause: ClauseA | null;
  noClauseReason: string | null;
}

export interface SuggestionA {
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

export interface ExtractionFailureA {
  attachmentId: string;
  contractCode: string;
  regionCode: string;
  fileName: string;
  attempts: number;
}

export interface ContextA {
  contract: {
    contractCode: string;
    categoryCode: string;
    regionCode: string;
    startDate: string;
    originalEndDate: string;
    effectiveEndDate: string;
    initialCeiling: string;
    balance: {
      totalCeiling: string;
      consumed: string;
      available: string;
    } | null;
  };
  events: Record<string, unknown>[];
  prices: Record<string, unknown>[];
  clauses: Record<string, unknown>[];
  exceptions: Record<string, unknown>[];
  truncated: string[];
}
