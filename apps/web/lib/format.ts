const DECIMAL = /^(-)?(\d+)(?:\.(\d+))?$/;

export function formatMoney(value: string | null): string {
  if (value === null) return "—";
  const parts = DECIMAL.exec(value);
  if (!parts) return value;
  const [, sign = "", integer, fraction = ""] = parts;
  const thousands = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sign}R$ ${thousands},${fraction.padEnd(2, "0")}`;
}

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function formatDate(value: string | null): string {
  if (value === null) return "—";
  const parts = DATE_PATTERN.exec(value);
  return parts ? `${parts[3]}/${parts[2]}/${parts[1]}` : value;
}

const SAO_PAULO_OFFSET_MS = 3 * 60 * 60 * 1000;

export function formatDateTime(iso: string): string {
  const data = new Date(Date.parse(iso) - SAO_PAULO_OFFSET_MS);
  if (Number.isNaN(data.getTime())) return iso;
  const twoDigits = (n: number) => String(n).padStart(2, "0");
  return `${twoDigits(data.getUTCDate())}/${twoDigits(data.getUTCMonth() + 1)}/${data.getUTCFullYear()}, ${twoDigits(data.getUTCHours())}:${twoDigits(data.getUTCMinutes())}:${twoDigits(data.getUTCSeconds())}`;
}

const MONEY_KEYS = new Set([
  "totalCeiling",
  "balanceAfter",
  "movementTotal",
  "invoicesTotal",
  "reversalsTotal",
  "chargedUnitPrice",
  "currentPrice",
  "exactDueAmount",
  "roundedDueAmount",
]);

const DATE_KEYS = new Set([
  "invoiceIssueDate",
  "serviceDate",
  "cutoff",
  "residualLimit",
]);

const PERCENT_KEYS = new Set(["slaAchievedPct", "slaTargetPct"]);

function formatPercent(value: string): string {
  if (!DECIMAL.test(value)) return value;
  const trimmed = value.includes(".")
    ? value.replace(/0+$/, "").replace(/\.$/, "")
    : value;
  return `${trimmed.replace(".", ",")}%`;
}

const MAX_MEMO_DECIMALS = 4;

function limitDecimals(value: string): string {
  const dot = value.indexOf(".");
  if (dot === -1 || !DECIMAL.test(value)) return value;
  return value.slice(0, dot + 1 + MAX_MEMO_DECIMALS);
}

export function formatMemoInput(key: string, value: string): string {
  if (MONEY_KEYS.has(key)) return formatMoney(limitDecimals(value));
  if (DATE_KEYS.has(key)) return formatDate(value);
  if (PERCENT_KEYS.has(key)) return formatPercent(value);
  return value;
}

const MEMO_TEXT_PATTERN =
  /(?<![\d-])(\d{4})-(\d{2})-(\d{2})(?![\d-])|(?<![\w.,])(?<!(?:SLA|meta) )(\d+\.\d{2})(?!\d|%|\.\d)/g;

export function formatMemoText(text: string): string {
  return text.replace(
    MEMO_TEXT_PATTERN,
    (match, year?: string, month?: string, day?: string, amount?: string) =>
      amount ? formatMoney(amount) : `${day}/${month}/${year}`,
  );
}
