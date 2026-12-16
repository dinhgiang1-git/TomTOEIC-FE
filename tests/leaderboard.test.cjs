const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(require.resolve('../lib/leaderboard-race.ts'), 'utf8');
const api = {};
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports: api });
const { nextRival, targetValue, rankChanges } = api;
const entries = Array.from({length:15}, (_, i) => ({userId: String(i), rank:i+1, totalScore:100-i, currentStreak:3}));

test('compare with runner-up, next rank or top fifteen cutoff when outside the board', () => {
  assert.equal(nextRival({entries, self:entries[0]}),entries[1]);
  assert.equal(nextRival({entries, self:entries[3]}),entries[2]);
  assert.equal(nextRival({entries, self:{rank:52}}),entries[14]);
  assert.equal(nextRival({entries:entries.slice(0,3), self:{rank:null}}),undefined);
  assert.equal(nextRival({entries:[], self:undefined}),undefined);
});
test('targets respect points, streak and tie breakers', () => {
  const rival = entries[0];
  assert.equal(targetValue(rival, entries[1], 'score'),101);
  assert.equal(targetValue(rival, {...entries[1],currentStreak:5}, 'score'),100);
  assert.equal(targetValue(rival, entries[1], 'streak'),4);
  assert.equal(targetValue(rival, {...entries[1],totalScore:110}, 'streak'),3);
  assert.equal(targetValue({...rival,currentStreak:0},entries[1],'streak'),1);
});
test('changes compare learner IDs across refreshes and do not guess unseen ranks', () => {
  const next = {entries:[{...entries[1],rank:1},{userId:'new',rank:2}], self:{userId:'21',rank:19}};
  assert.equal(rankChanges(undefined,next).size,0);
  const delta = rankChanges({entries,self:{userId:'21',rank:17}},next);
  assert.equal(delta.get('1'),1);
  assert.equal(delta.get('21'),-2);
  assert.equal(delta.has('new'),false);
});
