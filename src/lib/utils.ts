import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { Currency } from "../api/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const AVAILABLE_CURRENCIES: Currency[] = ['RUB', 'USD', 'EUR', 'BYN', 'KZT', 'CNY', 'UZS'];

export const CURRENCY_SYMBOLS: Record<Currency, string> = {
  RUB: '₽',
  USD: '$',
  EUR: '€',
  BYN: 'Br',
  KZT: '₸',
  CNY: '¥',
  UZS: 'сум',
};

export const CURRENCY_LABELS: Record<Currency, string> = {
  RUB: 'Российский рубль (₽)',
  USD: 'Доллар США ($)',
  EUR: 'Евро (€)',
  BYN: 'Белорусский рубль (Br)',
  KZT: 'Казахстанский тенге (₸)',
  CNY: 'Китайский юань (¥)',
  UZS: 'Узбекский сум (сум)',
};

export function getDefaultCurrency(): Currency {
  const saved = localStorage.getItem('finflow_currency') as Currency | null;
  return saved && AVAILABLE_CURRENCIES.includes(saved) ? saved : 'RUB';
}

export function formatCurrency(amount: number | string, currency: Currency = 'RUB'): string {
  const num = typeof amount === 'string' ? parseFloat(amount) || 0 : amount;
  const symbol = CURRENCY_SYMBOLS[currency] || currency;
  return `${num.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${symbol}`;
}

export function formatISODate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseISODate(dateString: string): Date | null {
  if (!dateString) return null;
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString.trim());
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]);
    const day = Number(ymdMatch[3]);
    const date = new Date(year, month - 1, day);
    if (
      date.getFullYear() === year &&
      date.getMonth() === month - 1 &&
      date.getDate() === day
    ) {
      return date;
    }
    return null;
  }

  const date = new Date(dateString);
  return isNaN(date.getTime()) ? null : date;
}

export function parseDisplayDateToISO(input: string): string | null {
  const trimmed = input.trim();
  const match = /^(\d{2})\.(\d{2})\.(\d{2}|\d{4})$/.exec(trimmed);
  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);
  const yearRaw = match[3];
  const year = yearRaw.length === 2 ? 2000 + Number(yearRaw) : Number(yearRaw);

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return formatISODate(date);
}

export function formatDate(dateString: string): string {
  if (!dateString) return '';
  const date = parseISODate(dateString);
  if (!date) return dateString;
  const pad = (n: number) => String(n).padStart(2, '0');
  const dd = pad(date.getDate());
  const mm = pad(date.getMonth() + 1);
  const yy = String(date.getFullYear()).slice(-2);
  return `${dd}.${mm}.${yy}`;
}

export function formatDateTime(dateString: string): string {
  if (!dateString) return '';
  const date = parseISODate(dateString);
  if (!date) return dateString;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${formatDate(dateString)}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
