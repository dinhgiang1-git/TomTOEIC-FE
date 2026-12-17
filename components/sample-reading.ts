// These imports lack a dividing line between two documents.
const boundaries: Record<string, string> = {
  '1/181': 'Prince Theater\n',
  '6/196': 'To: Leroy Jenkins',
  '8/176': 'To: Patricia Flores',
  '8/181': 'Package  Total Fee',
  '9/176': 'To: [email',
  '9/181': 'To: David Smith',
  '10/176': 'Village of Cranton Wins',
  '10/181': 'Fresh Farms Grocery\n\nMembership Card Form',
};

export function readingDocuments(paper: number | undefined, first: number, passage: string) {
  const marker = paper && boundaries[paper + '/' + first];
  const offset = marker ? passage.indexOf('\n' + marker) : -1;
  const text = offset < 0 ? passage : passage.slice(0, offset) + '\n-----' + passage.slice(offset);
  return text
    .split(/\r?\n\s*[-–—_]{4,}\s*\r?\n/)
    .map(doc => doc.trim())
    .filter(Boolean);
}
