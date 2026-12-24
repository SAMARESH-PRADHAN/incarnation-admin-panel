import { format, parseISO } from "date-fns";

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const inrPrecise = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });
const num = new Intl.NumberFormat("en-IN");

export function formatINR(value: number, precise = false): string {
  return (precise ? inrPrecise : inr).format(Number.isFinite(value) ? value : 0);
}

export function formatINRCompact(value: number): string {
  return `₹${compact.format(value)}`;
}

export function formatNumber(value: number): string {
  return num.format(value);
}

function toDate(value: string | Date): Date {
  return typeof value === "string" ? parseISO(value) : value;
}

/** DD MMM YYYY */
export function formatDate(value: string | Date | undefined | null): string {
  if (!value) return "—";
  return format(toDate(value), "dd MMM yyyy");
}

/** DD MMM YYYY, hh:mm A */
export function formatDateTime(value: string | Date | undefined | null): string {
  if (!value) return "—";
  return format(toDate(value), "dd MMM yyyy, hh:mm a");
}

export function formatTime(value: string | Date): string {
  return format(toDate(value), "hh:mm a");
}

export function formatPercent(value: number, digits = 1): string {
  return `${value.toFixed(digits)}%`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
