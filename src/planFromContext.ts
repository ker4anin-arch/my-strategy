import type { ContextDocument } from './contextFiles';
import type { StrategyCitation } from './StrategyEvidence';

export const planDays = [30, 60, 90] as const;
export type PlanStep = { days: typeof planDays[number]; title: string; detail: string; source?: string; citations?: StrategyCitation[] };

export function planFields(text: string) {
  const fields = { action: '', work: '', metric: '', basis: '' };
  const labels: Record<string, keyof typeof fields> = { 'Действие': 'action', 'Моя работа': 'work', 'Метрика': 'metric', 'Опора': 'basis' };
  const pattern = /^\s*(Действие|Моя работа|Метрика|Опора)\s*:\s*/gm;
  const matches = [...text.matchAll(pattern)];
  for (let index = 0; index < matches.length; index++) {
    const match = matches[index];
    fields[labels[match[1]]] = text.slice(match.index! + match[0].length, matches[index + 1]?.index ?? text.length).trim();
  }
  return fields;
}

function usableLines(document: ContextDocument) {
  const xlsx = document.name.toLowerCase().endsWith('.xlsx');
  const lines: string[] = [];
  let header: unknown[] | undefined;
  for (const raw of document.content.split(/\n+/)) {
    const line = raw.trim();
    if (!line) continue;
    if (xlsx && line.startsWith('Лист: ')) {
      header = undefined;
      continue;
    }
    if (xlsx) {
      try {
        const row: unknown = JSON.parse(line);
        if (Array.isArray(row)) {
          if (!header && row.length > 1 && row.every(cell => typeof cell === 'string')) {
            header = row;
            continue;
          }
          lines.push(row.map((cell, index) => cell == null ? '' :
            header?.[index] ? String(header[index]) + ': ' + String(cell) : String(cell)).filter(Boolean).join(' · '));
          continue;
        }
      } catch {
        // Keep a readable excerpt if a saved row is unavailable as structured data.
      }
    }
    lines.push(line);
  }
  return lines.length ? lines : document.content.split(/\n+/).filter(line => !line.startsWith('Лист: '));
}

export function draftFromContext(documents: ContextDocument[]): PlanStep[] {
  const items = documents.map(document => ({ name: document.name, lines: usableLines(document) }));
  if (!items.length) return [];
  const actions = [
    { title: 'Выбрать первый приоритет', description: 'Уточни цель и зафиксируй исходный результат по этому пункту.' },
    { title: 'Проверить изменение на пилоте', description: 'Попробуй изменение в небольшом масштабе и сравни результат с исходным.' },
    { title: 'Подвести итоги и согласовать следующий шаг', description: 'Обсуди результаты, реши, что сохранить, и зафиксируй следующий шаг.' },
  ];
  return planDays.map((days, index) => {
    const item = items[index % items.length];
    const line = item.lines[Math.floor(index / items.length) % item.lines.length] || item.name;
    const excerpt = line.length > 230 ? line.slice(0, 229) + '…' : line;
    return {
      days, title: actions[index].title + ' · ' + excerpt,
      detail: actions[index].description + '\nМатериал: ' + excerpt,
      source: item.name,
    };
  });
}
