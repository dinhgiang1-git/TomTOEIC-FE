// Starting document for each question, in groups 176, 181, 186, 191 and 196.
// All documents remain available for questions requiring cross-references.
const starts: Record<number, string[]> = {
  1:  ['11112', '11222', '11133', '11233', '11233'],
  2:  ['11122', '11122', '11233', '11132', '11233'],
  3:  ['11221', '11222', '33132', '11323', '12133'],
  4:  ['11222', '11222', '11233', '21233', '22331'],
  5:  ['11122', '11222', '12232', '11123', '12333'],
  6:  ['11222', '12222', '13312', '12322', '11221'],
  7:  ['11122', '11222', '22213', '23211', '12233'],
  8:  ['11122', '11212', '12233', '11133', '11223'],
  9:  ['12212', '12122', '11233', '11233', '12133'],
  10: ['11222', '11222', '12233', '11133', '11333'],
};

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

export function readingSet(paper: number, first: number, passage: string) {
  const start = starts[paper]?.[(first - 176) / 5];
  if (!start) return null;
  const marker = boundaries[paper + '/' + first];
  const offset = marker ? passage.indexOf('\n' + marker) : -1;
  const text = offset < 0 ? passage : passage.slice(0, offset) + '\n-----' + passage.slice(offset);
  const documents = text.split(/\n\s*[-–—_]{4,}\s*\n/).map(doc => doc.trim());
  if (documents.length !== (first < 186 ? 2 : 3)) return null;
  return { documents, start };
}
