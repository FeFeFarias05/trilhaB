import type { ContextA } from '../a-client/types';

const textOrNull = (v: unknown): string | null =>
  typeof v === 'string' ? v : null;
const numberOrNull = (v: unknown): number | null =>
  typeof v === 'number' ? v : null;

export interface TimelineEvent {
  type: string | null;
  source: string | null;
  startDate: string | null;
  endDate: string | null;
  amount: string | null;
  literalExcerpt: string | null;
}

export interface PriceVersion {
  unitPrice: string | null;
  termStartDate: string | null;
  termEndDate: string | null;
  sourceAddendumNumber: number | null;
}

export interface Timeline {
  contract: Pick<
    ContextA['contract'],
    | 'contractCode'
    | 'categoryCode'
    | 'regionCode'
    | 'startDate'
    | 'originalEndDate'
    | 'effectiveEndDate'
  >;
  events: TimelineEvent[];
  prices: { serviceItemCode: string; versions: PriceVersion[] }[];
  truncated: string[];
}

export function timelineOf({
  contract,
  events,
  prices,
  truncated,
}: ContextA): Timeline {
  const byItem = new Map<string, PriceVersion[]>();
  for (const p of prices) {
    const item = textOrNull(p.serviceItemCode) ?? '';
    byItem.set(item, [
      ...(byItem.get(item) ?? []),
      {
        unitPrice: textOrNull(p.unitPrice),
        termStartDate: textOrNull(p.termStartDate),
        termEndDate: textOrNull(p.termEndDate),
        sourceAddendumNumber: numberOrNull(p.sourceAddendumNumber),
      },
    ]);
  }
  return {
    contract: {
      contractCode: contract.contractCode,
      categoryCode: contract.categoryCode,
      regionCode: contract.regionCode,
      startDate: contract.startDate,
      originalEndDate: contract.originalEndDate,
      effectiveEndDate: contract.effectiveEndDate,
    },
    events: events.map((e) => ({
      type: textOrNull(e.type),
      source: textOrNull(e.source),
      startDate: textOrNull(e.startDate),
      endDate: textOrNull(e.endDate),
      amount: textOrNull(e.amount),
      literalExcerpt: textOrNull(e.literalExcerpt),
    })),
    prices: [...byItem].map(([serviceItemCode, versions]) => ({
      serviceItemCode,
      versions,
    })),
    truncated,
  };
}
