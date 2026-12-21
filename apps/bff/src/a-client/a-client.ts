import {
  BadGatewayException,
  HttpException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EnvVars } from '../config/env.validation';
import { DecideDto } from '../decisions/decide.dto';
import {
  ContextA,
  DecisionA,
  ExceptionA,
  ExtractionFailureA,
  FiltersA,
  HistoryA,
  PendingItemA,
  DecisionResultA,
  SuggestionA,
  WorkspaceA,
} from './types';
import { DecideSuggestionDto } from '../suggestions/decide-suggestion.dto';

const TIMEOUT_MS = 5000;

type Fields = Record<string, 'string' | 'number' | 'boolean'>;

const FORWARDED_STATUSES = [400, 404, 409];

const EXCEPTION_FIELDS: Fields = {
  id: 'number',
  contractCode: 'string',
  movementId: 'number',
  code: 'string',
  regionCode: 'string',
  obsolete: 'boolean',
};

const text = (v: unknown): v is string => typeof v === 'string';
const textOrNull = (v: unknown): v is string | null => v === null || text(v);

function decisionOf(value: unknown): DecisionA | null {
  if (typeof value !== 'object' || value === null) return null;
  const { action, reason, comment, decider, decidedAt } = value as Record<
    string,
    unknown
  >;
  if (
    !text(action) ||
    !textOrNull(reason) ||
    !textOrNull(comment) ||
    !text(decider) ||
    !text(decidedAt)
  ) {
    return null;
  }
  return { action, reason, comment, decider, decidedAt };
}

function headerOf(
  value: unknown,
): { id: number; regionCode: string; status: string } | null {
  if (typeof value !== 'object' || value === null) return null;
  const { id, regionCode, status } = value as Record<string, unknown>;
  if (typeof id !== 'number' || !text(regionCode) || !text(status)) return null;
  return { id, regionCode, status };
}

function decisionResultOf(value: unknown): DecisionResultA | null {
  const header = headerOf(value);
  const decision = decisionOf(
    (value as { decision?: unknown } | null)?.decision,
  );
  return header && decision ? { ...header, decision } : null;
}

function historyOf(value: unknown): HistoryA | null {
  const header = headerOf(value);
  const list = (value as { decisions?: unknown } | null)?.decisions;
  if (!header || !Array.isArray(list)) return null;
  const decisions = list.map(decisionOf);
  return decisions.every((d): d is DecisionA => d !== null)
    ? { ...header, decisions }
    : null;
}

const isObjectList = (v: unknown): v is Record<string, unknown>[] =>
  Array.isArray(v) && v.every((i) => typeof i === 'object' && i !== null);

function contextOf(value: unknown): ContextA | null {
  if (typeof value !== 'object' || value === null) return null;
  const { contract, events, prices, clauses, exceptions, truncated } =
    value as Record<string, unknown>;
  const c = contract as Record<string, unknown> | null;
  if (
    typeof c !== 'object' ||
    c === null ||
    !text(c.contractCode) ||
    !text(c.regionCode) ||
    !isObjectList(events) ||
    !isObjectList(prices) ||
    !isObjectList(clauses) ||
    !isObjectList(exceptions) ||
    !Array.isArray(truncated) ||
    !truncated.every(text)
  ) {
    return null;
  }
  return value as ContextA;
}

function workspaceOf(value: unknown): WorkspaceA | null {
  if (typeof value !== 'object' || value === null) return null;
  const { exception, serviceDate, timeline, clause, noClauseReason } =
    value as Record<string, unknown>;
  const validClause =
    clause === null ||
    (typeof clause === 'object' &&
      text((clause as Record<string, unknown>).type) &&
      text((clause as Record<string, unknown>).text) &&
      textOrNull((clause as Record<string, unknown>).fileName));
  if (
    !hasShape(exception, EXCEPTION_FIELDS) ||
    !textOrNull(serviceDate) ||
    !validTimeline(timeline) ||
    !validClause ||
    !textOrNull(noClauseReason)
  ) {
    return null;
  }
  const line = timeline as { events: Record<string, unknown>[] };
  return {
    ...(value as WorkspaceA),
    timeline: {
      ...line,
      events: line.events.map((e) =>
        Object.fromEntries(
          Object.entries(e).filter(([field]) => field !== 'literalExcerpt'),
        ),
      ),
    },
  };
}

function validTimeline(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false;
  const { startDate, originalEndDate, events, prices } = value as Record<
    string,
    unknown
  >;
  return (
    text(startDate) &&
    text(originalEndDate) &&
    Array.isArray(events) &&
    events.every((e) => typeof e === 'object' && e !== null) &&
    Array.isArray(prices)
  );
}

function suggestionOf(value: unknown): SuggestionA | null {
  if (typeof value !== 'object' || value === null) return null;
  const s = value as Record<string, unknown>;
  const valid =
    typeof s.id === 'number' &&
    text(s.contractCode) &&
    text(s.regionCode) &&
    text(s.type) &&
    text(s.status) &&
    textOrNull(s.startDate) &&
    textOrNull(s.endDate) &&
    textOrNull(s.amount) &&
    textOrNull(s.literalExcerpt) &&
    textOrNull(s.fileName) &&
    textOrNull(s.extractionSource) &&
    textOrNull(s.decidedBy) &&
    textOrNull(s.decidedAt) &&
    textOrNull(s.rejectionReason) &&
    textOrNull(s.decisionComment);
  return valid
    ? {
        id: s.id as number,
        contractCode: s.contractCode as string,
        regionCode: s.regionCode as string,
        type: s.type as string,
        startDate: s.startDate as string | null,
        endDate: s.endDate as string | null,
        amount: s.amount as string | null,
        literalExcerpt: s.literalExcerpt as string | null,
        fileName: s.fileName as string | null,
        extractionSource: s.extractionSource as string | null,
        status: s.status as string,
        decidedBy: s.decidedBy as string | null,
        decidedAt: s.decidedAt as string | null,
        rejectionReason: s.rejectionReason as string | null,
        decisionComment: s.decisionComment as string | null,
      }
    : null;
}

function failureOf(value: unknown): ExtractionFailureA | null {
  if (typeof value !== 'object' || value === null) return null;
  const f = value as Record<string, unknown>;
  return text(f.attachmentId) &&
    text(f.contractCode) &&
    text(f.regionCode) &&
    text(f.fileName) &&
    typeof f.attempts === 'number'
    ? {
        attachmentId: f.attachmentId,
        contractCode: f.contractCode,
        regionCode: f.regionCode,
        fileName: f.fileName,
        attempts: f.attempts,
      }
    : null;
}

const listOf =
  <T>(converter: (v: unknown) => T | null) =>
  (value: unknown): T[] | null => {
    if (!Array.isArray(value)) return null;
    const items = value.map(converter);
    return items.every((i): i is T => i !== null) ? items : null;
  };

const PENDING_ITEM_FIELDS: Fields = {
  id: 'number',
  contractCode: 'string',
  movementId: 'number',
  miroDocNumber: 'string',
  reason: 'string',
  regionCode: 'string',
};

const hasShape = (item: unknown, fields: Fields): boolean =>
  typeof item === 'object' &&
  item !== null &&
  Object.entries(fields).every(([field, type]) => {
    const value = (item as Record<string, unknown>)[field];
    return typeof value === type && value !== null;
  });

const messageOf = (body: unknown): string | string[] | null => {
  const message =
    typeof body === 'object' && body !== null
      ? (body as Record<string, unknown>).message
      : undefined;
  if (typeof message === 'string') return message;
  if (Array.isArray(message) && message.every((m) => typeof m === 'string')) {
    return message;
  }
  return null;
};

export const UNAVAILABLE_MESSAGE = 'serviço de auditoria indisponível';

@Injectable()
export class AClient {
  private readonly logger = new Logger(AClient.name);

  constructor(private readonly config: ConfigService<EnvVars, true>) {}

  listExceptions(token: string, filters: FiltersA): Promise<ExceptionA[]> {
    return this.fetchList<ExceptionA>(
      'exceptions',
      token,
      filters,
      EXCEPTION_FIELDS,
    );
  }

  listPendingItems(token: string, filters: FiltersA): Promise<PendingItemA[]> {
    return this.fetchList<PendingItemA>(
      'pending-items',
      token,
      filters,
      PENDING_ITEM_FIELDS,
    );
  }

  decide(
    token: string,
    id: number,
    request: DecideDto,
  ): Promise<DecisionResultA> {
    return this.send<DecisionResultA>(
      `exceptions/${id}/decisions`,
      token,
      { method: 'POST', body: JSON.stringify(request) },
      decisionResultOf,
    );
  }

  workspace(token: string, id: number): Promise<WorkspaceA> {
    return this.send<WorkspaceA>(
      `exceptions/${id}/workspace`,
      token,
      { method: 'GET' },
      workspaceOf,
    );
  }

  contractContext(token: string, contractCode: string): Promise<ContextA> {
    return this.send(
      `contracts/${encodeURIComponent(contractCode)}/context`,
      token,
      { method: 'GET' },
      contextOf,
    );
  }

  listSuggestions(
    token: string,
    state: 'PENDING' | 'DECIDED' = 'PENDING',
  ): Promise<SuggestionA[]> {
    return this.send(
      `suggestions?state=${state}`,
      token,
      { method: 'GET' },
      listOf(suggestionOf),
    );
  }

  decideSuggestion(
    token: string,
    id: number,
    request: DecideSuggestionDto,
  ): Promise<SuggestionA> {
    return this.send(
      `suggestions/${id}/decision`,
      token,
      { method: 'POST', body: JSON.stringify(request) },
      suggestionOf,
    );
  }

  suggestionHistory(token: string, id: number): Promise<HistoryA> {
    return this.send(
      `suggestions/${id}/decisions`,
      token,
      { method: 'GET' },
      historyOf,
    );
  }

  listExtractionFailures(token: string): Promise<ExtractionFailureA[]> {
    return this.send(
      'extraction/failures',
      token,
      { method: 'GET' },
      listOf(failureOf),
    );
  }

  retryExtraction(
    token: string,
    attachmentId: string,
  ): Promise<{ attachmentId: string; status: string }> {
    return this.send(
      `extraction/documents/${encodeURIComponent(attachmentId)}/retry`,
      token,
      { method: 'POST', body: '{}' },
      (v) => {
        const r = v as { attachmentId?: unknown; status?: unknown } | null;
        return text(r?.attachmentId) && text(r?.status)
          ? { attachmentId: r.attachmentId, status: r.status }
          : null;
      },
    );
  }

  history(token: string, id: number): Promise<HistoryA> {
    return this.send<HistoryA>(
      `exceptions/${id}/decisions`,
      token,
      { method: 'GET' },
      historyOf,
    );
  }

  private async send<T>(
    path: string,
    token: string,
    init: { method: 'GET' | 'POST'; body?: string },
    converter: (body: unknown) => T | null,
  ): Promise<T> {
    const url = `${this.config.get('A_API_URL', { infer: true }).replace(/\/+$/, '')}/${path}`;
    let response: Response;
    try {
      response = await fetch(url, {
        ...init,
        headers: {
          authorization: `Bearer ${token}`,
          accept: 'application/json',
          ...(init.body !== undefined && {
            'content-type': 'application/json',
          }),
        },
        redirect: 'error',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new BadGatewayException(UNAVAILABLE_MESSAGE);
    }
    if (FORWARDED_STATUSES.includes(response.status)) {
      const message = messageOf(await response.json().catch(() => null));
      throw new HttpException(
        {
          statusCode: response.status,
          message: message ?? 'requisição recusada',
        },
        response.status,
      );
    }
    try {
      if (!response.ok) {
        this.logger.warn(`${init.method} ${path} responded ${response.status}`);
        await response.body?.cancel();
        throw new Error();
      }
      const converted = converter(await response.json());
      if (converted === null) {
        throw new Error();
      }
      return converted;
    } catch {
      throw new BadGatewayException(UNAVAILABLE_MESSAGE);
    }
  }

  private async fetchList<T>(
    path: string,
    token: string,
    filters: FiltersA,
    fields: Fields,
  ): Promise<T[]> {
    const url = new URL(
      `${this.config.get('A_API_URL', { infer: true }).replace(/\/+$/, '')}/${path}`,
    );
    for (const [key, value] of Object.entries<string | undefined>({
      ...filters,
    })) {
      if (value !== undefined) {
        url.searchParams.set(key, value);
      }
    }
    try {
      const response = await fetch(url, {
        headers: {
          authorization: `Bearer ${token}`,
          accept: 'application/json',
        },
        redirect: 'error',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) {
        this.logger.warn(`${path} responded ${response.status}`);
        await response.body?.cancel();
        throw new Error();
      }
      const body = (await response.json()) as unknown;
      if (
        !Array.isArray(body) ||
        !body.every((item) => hasShape(item, fields))
      ) {
        throw new Error();
      }
      return body as T[];
    } catch {
      throw new BadGatewayException(UNAVAILABLE_MESSAGE);
    }
  }
}
