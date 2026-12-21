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
