// Rebuild from the local audio export and MIT-licensed ipa-dict, without shipping lesson text.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../../backend/target');
const dict = path.join(root, 'video-subtitles/ipa-dict');
const { segments } = JSON.parse(
  fs.readFileSync(path.join(root, 'listening-studio/audio.source.json'), 'utf8')
);
const normalize = word =>
  word
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/^[^a-z]+|[^a-z]+$/g, '');
const tokens = segments.flatMap(s => s.textEn.split(/\s+/).map(normalize)).filter(Boolean);
const vocabulary = new Set(tokens);
const entries = Object.create(null);
const ambiguous = new Set(['read', 'live', 'lead', 'record', 'present']);
for (const row of fs.readFileSync(path.join(dict, 'en_US.txt'), 'utf8').split(/\r?\n/)) {
  const [term, raw] = row.split('\t');
  if (!vocabulary.has(term) || ambiguous.has(term) || !raw) continue;
  const variants = [...raw.matchAll(/\/([^/]+)\//g)].map(match => match[1]);
  if (variants.length) entries[term] = variants.join(' · ');
}
const data = {
  source: 'https://github.com/open-dict-data/ipa-dict/blob/master/data/en_US.txt',
  license: fs.readFileSync(path.join(dict, 'LICENSE'), 'utf8'),
  entries,
};
fs.writeFileSync(
  path.join(__dirname, '../lib/listening-ipa-us.json'),
  JSON.stringify(data, null, 2) + '\n'
);
console.log(
  Object.keys(entries).length,
  'entries;',
  tokens.filter(t => entries[t]).length,
  'of',
  tokens.length,
  'word occurrences'
);
