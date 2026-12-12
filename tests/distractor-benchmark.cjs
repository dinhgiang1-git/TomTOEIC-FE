// Read-only offline audit of actual imported DTOs; no HTTP, DB, server, or model calls.
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript'),{performance}=require('node:perf_hooks');
const filename=path.resolve(__dirname,'../lib/distractor-engine.ts');const compiled=new Module(filename,module);compiled.filename=filename;compiled.paths=module.paths;compiled._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,filename);const e=compiled.exports;
const dir=path.resolve(__dirname,'../../backend/target');
const names=fs.readdirSync(dir).filter(x=>/^(toeic|ielts)-.+-first-import\.json$/.test(x));
let total=0,safe=0,posMatch=0,lengthMatch=0,edges=0,longest=0,shortest=0,surfaceLeaks=0;const lengthRankHits=[0,0,0,0];const times=[],books=[],indexTimes=[];
const percentile=(a,p)=>[...a].sort((a,b)=>a-b)[Math.min(a.length-1,Math.floor(a.length*p))]??0;
// Warm the module before observations.
for(let i=0;i<3;i++)e.buildDistractorRound([{id:'1',term:'desk',meaning:'bàn',part:'n'}],{seed:'warm'},'choice');
for(const name of names){
 const data=JSON.parse(fs.readFileSync(path.join(dir,name),'utf8')),units=new Map();
 for(const page of data.pages??[]){const words=units.get(page.unitSlug)??[];words.push(...page.page.items);units.set(page.unitSlug,words);}
 const all=[...units.values()].flat();let bookSafe=0,bookTotal=0;
 for(const [slug,words] of units){
  const ids=new Set(words.map(w=>w.id)),buckets=new Map();
  for(const w of all.filter(w=>!ids.has(w.id))){const pos=e.parsePos(w.part)[0];if(!buckets.has(pos))buckets.set(pos,[]);buckets.get(pos).push(w);}
  const pool=[];while(pool.length<120&&[...buckets.values()].some(x=>x.length)){for(const b of buckets.values()){if(b.length&&pool.length<120)pool.push(b.shift());}}
  for(const mode of ['choice','fill']){
   const start=performance.now(),session=e.createDistractorSession(words,{pool,seed:`audit:${name}:${slug}:${mode}`});indexTimes.push(performance.now()-start);
   const questions=[];
   for(let i=0;i<words.length;i++){
    const w=words[i];let before='',after='';
    if(mode==='fill'){
     const escaped=w.term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),m=new RegExp(`(?<![a-z0-9])(${escaped})(?![a-z0-9])`,'i').exec(w.example??'');if(!m)continue;
     before=w.example.slice(0,m.index);after=w.example.slice(m.index+m[0].length);
    }
    const t=performance.now(),q=session.question(i,mode,before,after);times.push(performance.now()-t);total++;bookTotal++;
    if(q.fallback)continue;safe++;bookSafe++;questions.push(q);
    const texts=q.options.map(x=>x.text),correct=texts[q.correctIndex];
    const punctuation=s=>(s.match(/[,;:()]/g)??[]).join('');if(mode==='choice'&&texts.some(t=>punctuation(t)!==punctuation(correct)))surfaceLeaks++;
    for(const o of q.options){if(o.word.id===w.id)continue;edges++;if(e.parsePos(o.word.part)[0]===e.parsePos(w.part)[0])posMatch++;const ratio=o.text.length/correct.length;if(ratio>=.7&&ratio<=1.4)lengthMatch++;}
    const tie=(a,b)=>e.hashSeed(`${w.id}:${mode}:${a}`)-e.hashSeed(`${w.id}:${mode}:${b}`);
    const order=[0,1,2,3];order.sort((a,b)=>texts[b].length-texts[a].length||tie(a,b));if(order[0]===q.correctIndex)longest++; lengthRankHits[order.indexOf(q.correctIndex)]++;
    order.sort((a,b)=>texts[a].length-texts[b].length||tie(a,b));if(order[0]===q.correctIndex)shortest++;
    if(mode==='fill'){
     if(!before.trim()&&texts.some(x=>!/^\p{Lu}/u.test(x)))surfaceLeaks++;
     if(/(?:^|\s)(a|an)\s+$/i.test(before)&&!q.neutralizeArticle){const want=/\ban\s+$/i.test(before);if(q.options.some(o=>e.vowelOnset(o.word)!==want))surfaceLeaks++;}
    }
   }
  }
 }
 books.push({book:data.book,words:all.length,attempted:bookTotal,mcq:bookSafe,abstentionPercent:+(100*(bookTotal-bookSafe)/bookTotal).toFixed(2)});
}
console.log(JSON.stringify({method:'Actual import DTOs, same-book POS round-robin pool capped120; one seed per unit/mode; no adjacent-book fallback or confusion history; native Node warm run; per-question excludes index preparation, includes ranking/guards; fallback excluded from MCQ metrics. Surface audit covers a/an, initial case and choice punctuation; no linguistic semantic oracle. Blind solvers use only option length, hash breaks ties. Not a linguistic uniqueness proof or browser latency measurement.',books,total,mcq:safe,abstentionPercent:100*(total-safe)/total,posMatchPercent:100*posMatch/edges,lengthBandPercent:100*lengthMatch/edges,surfaceLeaks,longestSolverPercent:100*longest/safe,shortestSolverPercent:100*shortest/safe,lengthRankSolverPercents:lengthRankHits.map(n=>100*n/safe),questionMs:{mean:times.reduce((a,b)=>a+b,0)/times.length,p95:percentile(times,.95),max:Math.max(...times)},indexMs:{mean:indexTimes.reduce((a,b)=>a+b,0)/indexTimes.length,p95:percentile(indexTimes,.95)}},null,2));
