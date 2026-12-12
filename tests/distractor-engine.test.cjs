const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const exportsObject={};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname,'../lib/distractor-engine.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:exportsObject});
const e=exportsObject;
const nouns=[['airport','sân bay'],['window','cửa sổ'],['teacher','giáo viên'],['forest','rừng cây'],['kitchen','nhà bếp'],['ocean','đại dương'],['bicycle','xe đạp'],['pencil','bút chì'],['garden','khu vườn'],['library','thư viện'],['village','làng quê'],['camera','máy ảnh']].map(([term,meaning],i)=>({id:`w${i}`,term,meaning,part:'n.',ipa:'/k/'}));
const json=x=>JSON.parse(JSON.stringify(x));
test('POS aliases preserve primary order and consume long phrases before verb aliases',()=>{
 for(const [raw,expected] of [['n, v',['NOUN','VERB']],['cụm động từ',['PHRASAL_VERB']],['phr.v',['PHRASAL_VERB']],['trạng từ',['ADV']],['đại từ',['PRON']],['tính từ',['ADJ']],['danh từ',['NOUN']],['verb / noun',['VERB','NOUN']]])assert.deepEqual(json(e.parsePos(raw)),expected);
});
test('balanced quotas and at most two equal slots for every length and seed',()=>{
 for(let n=0;n<=400;n++)for(let seed=0;seed<8;seed++){
 const positions=e.balancedPositions(n,String(seed)),counts=[0,0,0,0];positions.forEach((v,i)=>{counts[v]++;if(i>1)assert.ok(!(v===positions[i-1]&&v===positions[i-2]));});
 assert.equal(positions.length,n);assert.ok(Math.max(...counts)-Math.min(...counts)<=1);
 }
});
test('same seed keeps choices stable, changed seed refreshes and source identities survive',()=>{
 const a=e.buildDistractorRound(nouns,{seed:'a'},'choice'),b=e.buildDistractorRound(nouns,{seed:'a'},'choice'),c=e.buildDistractorRound(nouns,{seed:'b'},'choice');
 assert.deepEqual(json(a),json(b));assert.notDeepEqual(json(a),json(c));
 for(let i=0;i<a.length;i++){assert.equal(a[i].options.length,4);assert.equal(a[i].options[a[i].correctIndex].word.id,nouns[i].id);assert.equal(new Set(a[i].options.map(x=>x.text.toLowerCase())).size,4);}
});
test('unknown POS and fewer than three safe choices fall back instead of widening POS',()=>{
 const target=nouns[0],wrong=[{id:'v',term:'sleep',meaning:'ngủ',part:'v'}];
 assert.equal(e.buildDistractorRound([target],{seed:'a',pool:[...nouns.slice(1,3),...wrong]},'choice')[0].fallback,true);
 assert.equal(e.buildDistractorRound([{...target,part:'?'}],{seed:'a',pool:nouns.slice(1)},'choice')[0].fallback,true);
});
test('synonyms and additional meanings cannot appear as distractors; compatible POS only',()=>{
 const target={id:'t',term:'meeting',part:'noun',meaning:'cuộc họp'};
 const excluded=[{id:'alias',term:'conference',part:'n',meaning:'buổi họp'},{id:'extra',term:'assembly',part:'n',meaning:'tập hợp',additionalMeanings:[{meaning:'cuộc họp'}]},{id:'verb',term:'run',part:'v',meaning:'chạy'}];
 for(let seed=0;seed<30;seed++){const q=e.buildDistractorRound([target],{seed:String(seed),pool:[...nouns,...excluded]},'choice')[0];
 assert.equal(q.fallback,false);assert.ok(q.options.every(x=>!excluded.some(w=>w.id===x.word.id)),'synonym/POS must be filtered for every seed');}
});
test('IPA beats spelling; article mismatch is removed or neutralized, never a clue',()=>{
 assert.equal(e.vowelOnset({term:'hour',meaning:'',ipa:'/ˈaʊə/'}),true);assert.equal(e.vowelOnset({term:'university',meaning:'',ipa:'/ˌjuːnɪˈvɜːsəti/'}),false);
 const target={id:'t',term:'hour',meaning:'giờ',part:'n',ipa:'/aʊə/'};
 const q=e.buildDistractorRound([target],{seed:'a',pool:nouns},'fill',[{before:'Wait an ',after:'.'}])[0];assert.equal(q.fallback,false);assert.equal(q.neutralizeArticle,true);
});
test('fill preserves token count and morphology and excludes visible candidate terms',()=>{
 const target={id:'t',term:'walked',meaning:'đi bộ',part:'v'};
 const pool=[['jumped','nhảy'],['cooked','nấu'],['played','chơi'],['painted','sơn'],['work','làm'],['washing','rửa']].map(([term,meaning])=>({id:term,term,meaning,part:'verb'}));
 const q=e.buildDistractorRound([target],{seed:'a',pool},'fill',[{before:'She ',after:' and played.'}])[0];
 assert.equal(q.fallback,false);assert.ok(q.options.every(x=>x.word.term.endsWith('ed')&&x.word.term!=='played'));
});
test('sentence-initial options share capitalization; cache lookup does not add exposure',()=>{
 const session=e.createDistractorSession(nouns,{seed:'a'}),q=session.question(0,'fill','',' is here.');
 assert.equal(q.fallback,false);assert.ok(q.options.every(x=>/^[A-Z]/.test(x.text)));assert.strictEqual(q,session.question(0,'fill','',' is here.'));
});
test('quotas count only rendered MCQs, excluding input fallbacks',()=>{
 const words=[...nouns,{id:'unknown',term:'something',meaning:'gì đó',part:'?'}];
 const round=e.buildDistractorRound(words,{seed:'a'},'choice'),counts=[0,0,0,0];round.filter(q=>!q.fallback).forEach(q=>counts[q.correctIndex]++);assert.ok(Math.max(...counts)-Math.min(...counts)<=1);
});
test('confusion/exposure remains personal input, never bypassing synonym or POS exclusion',()=>{
 const target=nouns[0],synonym={id:'alias',term:'airfield',meaning:'sân bay',part:'noun'};
 const q=e.buildDistractorRound([target],{seed:'a',pool:[...nouns.slice(1),synonym],confusions:[{wordId:target.id,confusedWordId:synonym.id,count:1000}]},'choice')[0];
 assert.ok(q.options.every(x=>x.word.id!=='alias'));
});

test('target analysis retains all senses and explicit neighbouring tokens',()=>{
 const a=e.analyzeTarget({term:'record',meaning:'bản ghi',part:'n, v',additionalMeanings:[{part:'adj',meaning:'kỷ lục'}]},'a new ',' appeared.');
 assert.equal(a.primaryPos,'NOUN');assert.deepEqual(json(a.allPos),['NOUN','VERB','ADJ']);assert.equal(a.leftToken,'new');assert.equal(a.rightToken,'appeared.');assert.equal(a.sentenceInitial,false);
});
test('an incompatible or unknown target article is neutralized too, not just distractor articles',()=>{
 const target={term:'university',meaning:'đại học',part:'n',ipa:'/juː/'};
 const pool=nouns.map(w=>({...w,ipa:'/æ/'}));
 const q=e.buildDistractorRound([target],{seed:'a',pool},'fill',[{before:'At an ',after:'.'}])[0];assert.equal(q.neutralizeArticle,true);
});

test('optional pool/history parsers reject malformed enrichment instead of crashing question rendering',()=>{
 assert.deepEqual(json(e.parsePos(null)),['OTHER']);assert.equal(e.parseDistractorPool(nouns).length,nouns.length);assert.throws(()=>e.parseDistractorPool([{id:'x',term:null}]));assert.throws(()=>e.parseConfusions([{wordId:'a',confusedWordId:'b',count:-1}]));assert.equal(e.parseConfusions([]).length,0);
});

test('a parenthetical meaning keeps four safe choices instead of forcing a different study mode',()=>{
 const target={...nouns[0],meaning:'sân bay (quốc tế)'};const q=e.buildDistractorRound([target],{seed:'a',pool:nouns.slice(1)},'choice')[0];assert.equal(q.fallback,false);assert.equal(q.options.length,4);assert.equal(q.options[q.correctIndex].word.meaning,target.meaning);
});
test('length-rank balancing does not sacrifice POS, synonyms, or the preferred length band',()=>{
 const round=e.buildDistractorRound(nouns,{seed:'length-rank'},'choice');for(const q of round.filter(q=>!q.fallback)){assert.equal(q.options.length,4);assert.ok(q.options.every(o=>e.parsePos(o.word.part)[0]==='NOUN'));assert.equal(new Set(q.options.map(o=>o.text)).size,4);}
});

test('historical quiz answers retain correctness when predictable indices are replaced',()=>{
 const output={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname,'../lib/content.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:output,require:name=>name==='./distractor-engine'?e:{default:[]}});
 const topic={slug:'history',words:nouns},questions=output.getQuestions(topic),old={airport:1,window:0};
 const mapped=output.migrateLegacyAnswers(topic,old,questions);assert.equal(mapped.airport,questions[0].correctIndex);assert.equal(mapped.window,-1);assert.equal(mapped.teacher,undefined);assert.equal(output.getScore(topic,mapped),1);
});

test('partner long parenthetical meaning uses the full safe pool without trimming the canonical answer',()=>{
 const target={id:'partner',term:'partner',part:'n.',meaning:'bạn cùng cặp (trong một hoạt động)'};
 for(let seed=0;seed<40;seed++){const q=e.buildDistractorRound([target],{seed:String(seed),pool:nouns},'choice')[0];assert.equal(q.fallback,false);assert.equal(q.options.length,4);assert.equal(q.options[q.correctIndex].word.meaning,target.meaning);assert.ok(q.options.every(o=>e.parsePos(o.word.part)[0]==='NOUN'));}
});
test('a compatible safe triple outside a greedy selection is found before declaring choices unavailable',()=>{
 const target={id:'target',term:'universe',part:'n',meaning:'yellow'};
 const pool=[['alpha','red green'],['beta','red'],['gamma','green'],['delta','blue']].map(([term,meaning])=>({id:term,term,meaning,part:'n'}));
 for(let seed=0;seed<40;seed++){const q=e.buildDistractorRound([target],{seed:String(seed),pool,confusions:[{wordId:'target',confusedWordId:'alpha',count:10}]},'choice')[0];assert.equal(q.fallback,false);assert.equal(q.options.length,4);assert.ok(q.options.every(o=>o.word.id!=='alpha'));}
});
