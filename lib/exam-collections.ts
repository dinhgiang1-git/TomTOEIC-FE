import type { ExamSummary } from './exam-api';

type ExamCollection = { id: string; number: number | null; items: ExamSummary[] };

const collectionTitle = /^TOEIC LR Collection\s+(\d+)\s+Test\s+(\d+)$/i;
const titleOrder = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

export function groupExamCollections(items: readonly ExamSummary[]): ExamCollection[] {
  const groups = new Map<string, ExamCollection>();
  for (const exam of items) {
    const match = exam.title.trim().match(collectionTitle);
    const number = match ? Number(match[1]) : null;
    const id = number === null ? 'other' : String(number);
    let group = groups.get(id);
    if (!group) {
      group = { id, number, items: [] };
      groups.set(id, group);
    }
    group.items.push(exam);
  }
  return [...groups.values()]
    .sort((a, b) => (a.number ?? Infinity) - (b.number ?? Infinity))
    .map(group => ({
      ...group,
      items: group.items.sort((a, b) => titleOrder.compare(a.title, b.title)),
    }));
}
