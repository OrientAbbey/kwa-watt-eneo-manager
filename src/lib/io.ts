import { v4 as uuidv4 } from 'uuid';
import { Consumption, Recharge } from '../types';

export interface ExportData {
  consumptions: Consumption[];
  recharges: Recharge[];
}

export function toCsv(data: ExportData): string {
  const lines = ['type,id,date,kwh,montant'];
  data.consumptions.forEach(c => {
    lines.push(`consommation,${c.id},${c.date},${c.kwh},`);
  });
  data.recharges.forEach(r => {
    lines.push(`recharge,${r.id},${r.date},${r.kwh},${r.montant}`);
  });
  return lines.join('\n');
}

export function toJson(data: ExportData): string {
  return JSON.stringify({ consumptions: data.consumptions, recharges: data.recharges }, null, 2);
}

export function serializeExport(data: ExportData, format: 'csv' | 'json'): string {
  return format === 'csv' ? toCsv(data) : toJson(data);
}

export type ParsedExport = ExportData | null;

const isDateKey = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}(?:-\d{2})?$/.test(value);

const isPositiveNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

const readId = (value: unknown): string =>
  typeof value === 'string' && value.trim() ? value : uuidv4();

/** Un montant absent reste autorisé (0), mais un montant présent doit être un nombre valide. */
const readMontant = (value: unknown): number | null => {
  if (value === undefined || value === null || value === '') return 0;
  const amount = typeof value === 'string' ? Number(value.trim()) : value;
  return isPositiveNumber(amount) ? amount : null;
};

export function parseExport(text: string): ParsedExport {
  const trimmed = text.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('{')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (typeof parsed !== 'object' || parsed === null) return null;
      const data = parsed as Record<string, unknown>;
      if (!('consumptions' in data) && !('recharges' in data)) return null;

      // Un fichier importé est une entrée non fiable : on ignore les lignes invalides plutôt
      // que de stocker des valeurs qui feront échouer `toFixed()` / `toLocaleString()` plus tard.
      const consumptions: Consumption[] = Array.isArray(data.consumptions)
        ? data.consumptions.flatMap((item: unknown): Consumption[] => {
            if (typeof item !== 'object' || item === null) return [];
            const row = item as Record<string, unknown>;
            if (!isDateKey(row.date) || !isPositiveNumber(row.kwh)) return [];
            return [{ id: readId(row.id), date: row.date, kwh: row.kwh }];
          })
        : [];

      const recharges: Recharge[] = Array.isArray(data.recharges)
        ? data.recharges.flatMap((item: unknown): Recharge[] => {
            if (typeof item !== 'object' || item === null) return [];
            const row = item as Record<string, unknown>;
            const montant = readMontant(row.montant);
            if (!isDateKey(row.date) || !isPositiveNumber(row.kwh) || montant === null) return [];
            return [{ id: readId(row.id), date: row.date, kwh: row.kwh, montant }];
          })
        : [];

      return { consumptions, recharges };
    } catch {
      return null;
    }
  }

  const lines = trimmed.split('\n').map(l => l.trim()).filter(Boolean);
  if (lines.length < 2) return null;

  const consumptions: Consumption[] = [];
  const recharges: Recharge[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',');
    if (cols.length < 4) continue;
    const type = cols[0];
    const id = cols[1] || uuidv4();
    const date = cols[2];
    const kwh = cols[3].trim() === '' ? NaN : Number(cols[3]);

    if (!isDateKey(date) || !isPositiveNumber(kwh)) continue;

    if (type === 'consommation') {
      consumptions.push({ id, date, kwh });
    } else if (type === 'recharge') {
      const montant = readMontant(cols[4] === undefined ? undefined : cols[4].trim());
      if (montant === null) continue;
      recharges.push({ id, date, kwh, montant });
    }
  }

  if (consumptions.length === 0 && recharges.length === 0) return null;
  return { consumptions, recharges };
}