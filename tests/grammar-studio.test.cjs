const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript'),React=require('react');
const plain=x=>JSON.parse(JSON.stringify(x));
function load(file,req=require,extra={}){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:req,AbortController,AbortSignal,Event,Date,...extra});return exports;}
const core=load('lib/grammar-studio.ts');
function nodes(root){if(!root)return [];if(Array.isArray(root))return root.flatMap(nodes);if(!React.isValidElement(root))return [];return[root,...nodes(root.props.children)];}
const by=(tree,name)=>nodes(tree).filter(n=>n.type?.name===name),text=n=>typeof n==='string'||typeof n==='number'?String(n):Array.isArray(n)?n.map(text).join(''):React.isValidElement(n)?text(n.props.children):'';
const settle=()=>new Promise(done=>setImmediate(done));
function mount(file,props,custom={}){const states=[],pending=[],events=new Map(),reports=[],calls=[];let cursor=0,tree;const react={...React,useState(value){const i=cursor++;if(!(i in states))states[i]=typeof value==='function'?value():value;return[states[i],v=>states[i]=typeof v==='function'?v(states[i]):v];},useRef(value){const i=cursor++;return states[i]??(states[i]={current:value});},useMemo(fn,deps){const i=cursor++,old=states[i];if(!old||deps.some((v,j)=>v!==old.deps[j]))states[i]={deps,value:fn()};return states[i].value;},useEffect(fn,deps){const i=cursor++,old=states[i];if(!old||!deps||deps.some((v,j)=>v!==old.deps?.[j]))pending.push(()=>{old?.cleanup?.();states[i]={deps,cleanup:fn()};});},useId(){cursor++;return'id';}};
 const stubCache={},stub=name=>stubCache[name]??(stubCache[name]={[name]:{[name]:function(){return null;}}[name]}),combo={streak:0,bestStreak:0,record(correct){this.streak=correct?this.streak+1:0;this.bestStreak=Math.max(this.streak,this.bestStreak);return this;},reset(){this.streak=0;this.bestStreak=0;}};
 const api=load('components/'+file+'.tsx',name=>{if(name==='react')return react;if(name==='react/jsx-runtime')return require(name);if(name.endsWith('review-traps'))return {trapLabel:k=>k};if(name.endsWith('grammar-round-plan'))return load('lib/grammar-round-plan.ts');if(name.endsWith('grammar-studio'))return core;if(name.endsWith('preferences-provider'))return{usePreferences:()=>({preferences:{language:'vi',voice:'male'}})};if(name.endsWith('progress-provider'))return{useProgress:()=>({user:null})};if(name.endsWith('grammar-studio-api'))return {reviewId:()=>require('crypto').randomUUID(),...custom.api};if(name.endsWith('grammar-mcq-api'))return{checkGrammarMcq:async(...args)=>{calls.push(args);return custom.check?custom.check(...args):{correct:true,correctIndex:1,explanations:['a','b','c','d']};}};if(name.endsWith('grammar-api'))return{gradeGrammarTranslation:async()=>({verdict:'unavailable',source:'unavailable'})};if(name.endsWith('grammar-progress'))return{recordLessonBoss:(...args)=>{reports.push(args);return true;}};if(name.endsWith('use-grammar-resource'))return{useGrammarResource:key=>{custom.key=JSON.parse(key);return custom.resource}};if(name.endsWith('use-study-combo'))return{useStudyCombo:()=>combo};if(name.endsWith('use-answer-feedback'))return{useAnswerFeedback:()=>({play(){},stop(){}})};if(name.endsWith('distractor-engine'))return{shuffledWithSeed:a=>a.slice().reverse()};if(name.endsWith('study-keyboard'))return{ignoreStudyShortcut:()=>false,isStudyTextInput:()=>false,isStudyControl:()=>false};if(name.endsWith('speak-button'))return{...stub('SpeakButton'),stopPronunciation(){}};if(name.endsWith('grammar-mixed-round'))return{...stub('GrammarQuestionInput'),emptyQuestionDraft:()=>({answer:'',bounds:[0,0],tileIds:[]})};const component=name.split('/').at(-1).split('-').map(s=>s[0].toUpperCase()+s.slice(1)).join('');return stub(component);},{window:{confirm:custom.confirm,addEventListener:(k,f)=>{events.set(k,f);if(k==="keydown")custom.keydown=f},removeEventListener:k=>events.delete(k)}});
 const name=Object.keys(api)[0];const render=()=>{cursor=0;tree=api[custom.exportName??name](props);while(pending.length)pending.shift()();return tree;};render();return{props,render,tree:()=>tree,reports,calls,dispose(){for(const s of states)s?.cleanup?.();}};
}

test('pattern fallback highlights lexical evidence, not every am/is/are in unrelated structures',()=>{
 const text='Which room do you use? It is open.',spans=core.fallbackHighlights(text,'Which + N + do / does / did + S + V?');assert.deepEqual(Array.from(spans,s=>text.slice(s.start,s.end)),['Which','do']);assert.deepEqual(Array.from(spans,s=>s.role),['keyword','aux']);
 assert.ok(core.fallbackHighlights('They were ready.','S + be + Adj').some(s=>s.start===5&&s.role==='aux'));assert.equal(core.fallbackHighlights('They are ready.','S + have + V3').length,0);
 const safe=core.validHighlightSpans('😀 Which',[{start:0,end:1},{start:3,end:8,role:'keyword'},{start:4,end:6},{start:9,end:20}]);assert.deepEqual(plain(safe),[{start:3,end:8,role:'keyword'}]);
});
test('readable point splitter breaks dense rule paragraphs into scannable bullets without splitting inside parentheses',()=>{
 const dense='Which + danh từ dùng khi các lựa chọn đã rõ với cả người nói và người nghe, ví dụ hai phòng họp hay ba mẫu áo đang bày trước mặt. Danh từ đứng ngay sau Which và cả cụm đứng đầu câu. Phần sau xếp như mọi câu hỏi có từ để hỏi: thêm do, does, did với động từ thường; đưa be hoặc động từ khuyết thiếu (can, should...) lên trước chủ ngữ.';
 const points=core.splitReadablePoints(dense);assert.equal(points.length,3);assert.match(points[2],/\(can, should\.\.\.\)/);
 assert.deepEqual(Array.from(core.splitReadablePoints('Câu ngắn một dòng.')),['Câu ngắn một dòng.']);
});
test('tile tokenizer preserves contractions, Unicode and repeated words without deleting punctuation',()=>{
 assert.deepEqual(Array.from(core.sentenceTokens("I don't re-open Lan’s file.")),['I',"don't",'re-open','Lan’s','file','.']);assert.equal(core.matchesTileSequence(['had','had'],['had','had']),true);assert.equal(core.matchesTileSequence(['had'],['had','had']),false);assert.deepEqual(Array.from(core.sentenceDistractors(['Which','do','you','prefer','?'])),['whose','does']);assert.equal(core.sentenceDistractors(['despite','the','delay']).length,0);
});
test('example panel shows the translation and speaker without the removed listening controls',()=>{
 const example={english:'Which room?',vietnamese:'Phòng nào?',audio:[{id:'a',url:'https://test/audio.mp3',kind:'EXAMPLE',gender:'FEMALE',locale:''}]};const played=[];
 const v=mount('grammar-example-panel',{example,formula:'Which + N',en:false,onPlay:()=>played.push(true)});assert.match(text(v.tree()),/Phòng nào/);assert.equal(by(v.tree(),'Button').length,0);assert.equal(nodes(v.tree()).some(n=>n.props.role==='group'),false);
 const speaker=by(v.tree(),'SpeakButton')[0];assert.equal(speaker.props.text,example.english);assert.equal(speaker.props.audio,example.audio);assert.equal(speaker.props.voice,undefined);assert.equal(speaker.props.rate,undefined);speaker.props.onPlay();assert.equal(played.length,1);
 v.props.example={english:'Whose room?',vietnamese:'Phòng của ai?'};v.render();assert.match(text(v.tree()),/Phòng của ai/);v.dispose();
});
test('quick checks exist only in reviewed blueprints and only a correct choice records rule recall',()=>{
 let count=0;const content={title:'Rule',goal:'',examples:[{english:'Which room?',vietnamese:'Phòng nào?'}],exampleKeys:['e'],exercises:[]};const b={formulaTokens:[{text:'Which',role:'keyword'}],anchorExampleId:'e',anchorSpans:[{start:0,end:5,role:'keyword'}],bulletRules:['Use which.'],mistakes:[],exampleHighlights:{},quickCheck:{promptVi:'Chọn từ hỏi',options:['Which','Whose'],correctIndex:0,explanationVi:'Nguồn đã duyệt.'}};
 const absent=mount('grammar-formula-blueprint',{formula:'Which + N',content,en:false});assert.equal(by(absent.tree(),'Button').length,0);absent.dispose();
 const v=mount('grammar-formula-blueprint',{formula:'Which + N',content,blueprint:b,en:false,onQuickCheck:()=>count++});by(v.tree(),'Button')[1].props.onClick();v.render();assert.equal(count,0);by(v.tree(),'Button')[0].props.onClick();v.render();assert.equal(count,1);assert.equal(by(v.tree(),'Button')[0].props.disabled,true);const token=nodes(v.tree()).find(n=>n.type==='button'&&n.props['data-role']==='keyword');token.props.onFocus();v.render();nodes(v.tree()).find(n=>n.type==='button'&&n.props['data-role']==='keyword').props.onClick();v.render();assert.equal(by(v.tree(),'PatternExampleHighlight')[0].props.activeRole,'keyword');v.dispose();
});
function storageEngine(){const data=new Map(),events=[];return {...load('lib/grammar-progress.ts',require,{window:{localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)},dispatchEvent:e=>events.push(e.type)}}),data,events};}
test('completed modes and quick recall merge additively without downgrading migrated mastery',()=>{
 const e=storageEngine();e.data.set(e.grammarProgressKeyV1,JSON.stringify({'a1:l':[0]}));e.updatePatternProgress('a1:l',0,{completedModes:['tiles'],quickCheckDone:true});e.updatePatternProgress('a1:l',0,{completedModes:['vi_en','tiles']});const r=e.readGrammarProgressV2().lessons['a1:l'][0];assert.deepEqual(Array.from(r.completedModes),['tiles','vi_en']);assert.equal(r.quickCheckDone,true);assert.equal(r.mastered,true);assert.equal(r.masterySource,'manual');
});
test('boss crowns require a full passing result, persist separately and keep pattern data unchanged',()=>{
 const e=storageEngine();e.updatePatternProgress('a2:l',0,{ruleRead:true,hasPractice:true,totalExamples:6});const before=plain(e.readGrammarProgressV2().lessons);for(const r of [{version:'v',complete:false,passed:true,correct:8,total:10},{version:'v',complete:true,passed:true,correct:7,total:10}])assert.equal(e.recordLessonBoss('a2:l',r),false);assert.equal(e.recordLessonBoss('a2:l',{version:'v',complete:true,passed:true,correct:8,total:10}),true);const p=e.readGrammarProgressV2();assert.equal(p.boss['a2:l'].version,'v');assert.deepEqual(plain(p.lessons),before);
});
class ApiError extends Error{constructor(status,msg){super(msg);this.status=status;}}
function api(transport){return load('lib/grammar-studio-api.ts',name=>name==='./auth'?{apiUrl:'http://test',auth:{learning:(url,init)=>transport('http://test'+url,init)}}:{ApiError},{fetch:transport});}
const ok=data=>({ok:true,json:async()=>data});
test('studio errors stay errors; an empty ready bank is not fabricated from 503 or malformed data',async()=>{
 for(const status of [404,409,503])await assert.rejects(api(async()=>({ok:false,status})).loadGrammarCloze('p'),e=>e.status===status);
 assert.equal((await api(async()=>ok([])).loadGrammarCloze('p')).length,0);await assert.rejects(api(async()=>ok([{id:'q',patternId:'other',revision:0,before:'',after:''}])).loadGrammarCloze('p'),e=>e.status===502);
 await assert.rejects(api(async()=>ok({patternId:'p',revision:0,availability:'ready'})).loadGrammarStudio('p'),e=>e.status===502);
});
test('cloze and error checks send revision plus learner response, never correctness or score',async()=>{
 const calls=[],a=api(async(url,init)=>{calls.push({url,init,body:JSON.parse(init.body)});return ok(url.includes('check-cloze')?{correct:true,referenceAnswer:'do',explanationVi:'Trợ động từ.'}:{correct:true,correctTokenStart:1,correctTokenEnd:2,correctIndex:2,correctedSentence:'She is ready.',explanationVi:'She is.'});});
 await a.checkGrammarCloze({id:'q',revision:3},'do');assert.deepEqual(calls[0].body,{revision:3,answer:'do'});assert.equal(calls[0].init.cache,'no-store');
 const q={id:'e',revision:7,tokens:['She','are','ready.'],correctionOptions:[{index:0,text:'am'},{index:1,text:'be'},{index:2,text:'is'}]};await a.checkGrammarError(q,[1,2],2);assert.deepEqual(calls[1].body,{revision:7,errorTokenStart:1,errorTokenEnd:2,selectedIndex:2});await assert.rejects(a.checkGrammarError(q,[0,99],2));
 await assert.rejects(api(async()=>ok({correct:'yes',referenceAnswer:'do',explanationVi:''})).checkGrammarCloze({id:'q',revision:3},'do'),e=>e.status===502);
});
const mcq={id:'q',patternId:'p',revision:1,before:'She ',after:' ready.',options:[{index:0,text:'am'},{index:1,text:'is'},{index:2,text:'are'},{index:3,text:'be'}],trap:'SV_AGREEMENT'};
test('mixed rounds grade once, retain the initial corpus while later banks arrive and report honest totals',async()=>{
 const evidence=[],props={items:[{id:'mcq:q',kind:'mcq',question:mcq}],onPracticeProgress:p=>evidence.push(p)},v=mount('grammar-mixed-round',props,{exportName:'GrammarMixedRound'});
 by(v.tree(),'GrammarQuestionInput')[0].props.onChange({answer:'',bounds:[0,0],tileIds:[],selectedIndex:1});v.render();const check=by(v.tree(),'Button').find(b=>text(b)==='Kiểm tra');check.props.onClick();check.props.onClick();await settle();v.render();assert.equal(v.calls.length,1);assert.equal(evidence[0].correct,1);assert.equal(evidence[0].total,1);
 assert.equal(by(v.tree(),'AnswerSuccessBurst').length,1);
 assert.doesNotMatch(text(v.tree()),/Làm tốt lắm|Cùng đối chiếu lại nhé/);
 props.items=[...props.items,{id:'mcq:q2',kind:'mcq',question:{...mcq,id:'q2'}}];v.render();by(v.tree(),'Button').find(b=>text(b)==='Tiếp').props.onClick();v.render();assert.equal(by(v.tree(),'RoundCelebration')[0].props.total,1);v.dispose();
});
test('failed mixed grading preserves the draft and cannot advance mastery evidence',async()=>{
 const evidence=[],v=mount('grammar-mixed-round',{items:[{id:'c',kind:'cloze',question:{id:'c',patternId:'p',revision:2,before:'I ',after:' ready.'}}],onPracticeProgress:p=>evidence.push(p)},{exportName:'GrammarMixedRound',api:{checkGrammarCloze:async()=>{throw Error('offline');}}});by(v.tree(),'GrammarQuestionInput')[0].props.onChange({answer:'am',bounds:[0,0],tileIds:[]});v.render();by(v.tree(),'Button').find(b=>text(b)==='Kiểm tra').props.onClick();await settle();v.render();assert.equal(evidence.length,0);assert.equal(by(v.tree(),'GrammarQuestionInput')[0].props.draft.answer,'am');assert.match(text(v.tree()),/Chưa chấm được/);v.dispose();
});
test('sentence builder retains duplicate-word identities and records only a complete reconstruction',()=>{
 const evidence=[],v=mount('grammar-sentence-builder',{content:{title:'',examples:[],exercises:[],exercisesByDirection:{'vi-en':[{exerciseId:'e',english:'We had had lunch.',vietnamese:'Chúng tôi đã ăn trưa.'}]}},onPracticeProgress:p=>evidence.push(p)});
 for(const word of ['We','had','had','lunch','.']){by(v.tree(),'Button').find(b=>text(b)===word&&b.props.size==='sm').props.onClick();v.render();}by(v.tree(),'Button').find(b=>text(b)==='Kiểm tra').props.onClick();v.render();assert.equal(evidence.length,1);assert.equal(evidence[0].correct,1);assert.equal(evidence[0].total,1);v.dispose();
});
const bossData=()=>({reviewSessionId:'opaque',lessonId:'l',available:true,version:'v',coverage:{patternCount:2,coveredPatternCount:2,itemsPerPattern:2,missingPatternIds:[]},items:Array.from({length:4},(_,i)=>({id:'m'+i,kind:'mcq',question:{...mcq,id:'q'+i}}))});
const bossPatterns=[{apiId:'p1',formula:'Private pattern one'},{apiId:'p2',formula:'Private pattern two'}];
test('boss quiz hides pattern names, checks full coverage on server and stores only a matching passing receipt',async()=>{
 const sent=[],v=mount('grammar-boss-quiz',{lessonId:'l',storageId:'a2:l',patterns:bossPatterns,onClose(){},onReview(){}},{resource:{data:bossData(),retry(){}},api:{checkBossQuiz:async(...args)=>{sent.push(args);return resultFor();}}});
 assert.doesNotMatch(text(v.tree()),/Private pattern/);for(let i=0;i<4;i++){by(v.tree(),'GrammarQuestionInput')[0].props.onChange({answer:'',bounds:[0,0],tileIds:[],selectedIndex:1});v.render();by(v.tree(),'Button').find(b=>text(b)===(i<3?'Câu tiếp':'Nộp bài')).props.onClick();if(i<3)v.render();}await settle();v.render();assert.equal(sent[0][1],'v');assert.equal(sent[0][2].length,4);assert.equal(v.reports.length,1);assert.match(text(v.tree()),/Private pattern one/);v.dispose();
});
test('boss shortage never presents a playable quiz or awards a crown',()=>{const data=bossData();data.coverage.coveredPatternCount=1;const v=mount('grammar-boss-quiz',{lessonId:'l',storageId:'a2:l',patterns:bossPatterns,onClose(){},onReview(){}},{resource:{data,retry(){}}});assert.equal(by(v.tree(),'GrammarQuestionInput').length,0);assert.equal(v.reports.length,0);assert.match(text(v.tree()),/đang được chuẩn bị/);v.dispose();});
function resultFor(wrong=false){
 const items=bossData().items.map((q,i)=>({id:q.id,kind:q.kind,patternId:i<2?'p1':'p2',patternName:i<2?'Private pattern one':'Private pattern two',lessonId:'l',lessonSlug:'lesson',patternSlug:'test',correct:!(wrong&&i===0),correctAnswerDisplay:'is',userAnswerDisplay:wrong&&!i?'are':'is',referenceSentence:'She is ready.',explanationVi:'Giải thích '+i,trap:'SV_AGREEMENT'}));
 const correct=wrong?3:4;
 return{lessonId:'l',version:'v',complete:true,passed:!wrong,correct,total:4,items,pointsAwarded:0,crownAwarded:!wrong,byLesson:[{lessonId:'l',correct,total:4}],byTrap:[{trap:'SV_AGREEMENT',correct,total:4}],byPattern:[{patternId:'p1',correct:correct-2,total:2},{patternId:'p2',correct:2,total:2}]}
}
function button(v,label){return by(v.tree(),'Button').find(b=>text(b)===label)}
function finishBoss(v){
 for(let i=0;i<4;i++){
 by(v.tree(),'GrammarQuestionInput')[0].props.onChange({answer:'',bounds:[0,0],tileIds:[],selectedIndex:1});v.render();
 button(v,i<3?'Câu tiếp':'Nộp bài').props.onClick();if(i<3)v.render()
 }
}
test('wrong-first diagnosis, filtered answers, weak drill from missed pattern only',async()=>{
 const ctx={resource:{data:bossData()},api:{checkBossQuiz:async()=>resultFor(true)}};
 const v=mount('grammar-boss-quiz',{lessonId:'l',storageId:'a:l',patterns:bossPatterns,onClose(){},onReview(){}},ctx);
 finishBoss(v);await settle();v.render();
 assert.match(text(v.tree()),/Giải thích 0/);assert.doesNotMatch(text(v.tree()),/Giải thích 1/);
 button(v,'Tất cả (4)').props.onClick();v.render();assert.match(text(v.tree()),/Giải thích 1/);
 button(v,'Luyện ngay 1 mẫu yếu').props.onClick();v.render();
 assert.deepEqual(ctx.key.review,{mode:'drill',patternIds:['p1']});assert.equal(v.reports.length,0);v.dispose()
});
test('exit confirms only touched drafts and MCQ keys use visible order',()=>{
 let exits=0;const ctx={resource:{data:bossData()},confirm:()=>false};
 const v=mount('grammar-boss-quiz',{patterns:bossPatterns,onClose(){exits++}},ctx);
 button(v,'Thoát').props.onClick();assert.equal(exits,1);
 ctx.keydown({key:'A',preventDefault(){}});v.render();
 assert.equal(by(v.tree(),'GrammarQuestionInput')[0].props.draft.selectedIndex,3);
 button(v,'Thoát').props.onClick();assert.equal(exits,1);
 ctx.keydown({key:'Enter',preventDefault(){}});v.render();assert.match(text(v.tree()),/2\/4/);v.dispose()
});
test('uncertain submit retries with identical id, session and duration, account never writes guest stamp',async()=>{
 const sent=[];let refresh=0;
 const v=mount('grammar-boss-quiz',{patterns:bossPatterns,signed:true,onChecked(){refresh++}},{resource:{data:bossData()},api:{checkBossQuiz:async(...args)=>{sent.push(args);if(sent.length===1)throw Error('timeout');return resultFor()}}});
 finishBoss(v);await settle();v.render();button(v,'Thử lại').props.onClick();await settle();v.render();
 assert.deepEqual(sent[0][4],sent[1][4]);assert.equal(sent[1][4].reviewSessionId,'opaque');assert.equal(sent[1][6],true);
 assert.equal(v.reports.length,0);assert.equal(refresh,1);v.dispose();
});
test('check aligns shuffled diagnoses and rejects duplicate ids or inconsistent breakdown',async()=>{
 const r=resultFor(),answers=r.items.map(({id})=>({id,selectedIndex:1}));r.items.reverse();
 const check=()=>api(async()=>ok(r)).checkBossQuiz('l','v',answers,new AbortController().signal,{requestId:'uuid',reviewSessionId:'s',durationMs:1},false,false);
 assert.equal((await check()).items[0].id,'m0');
 r.byTrap[0].correct=3;await assert.rejects(check);r.byTrap[0].correct=4;r.items[1]=r.items[0];await assert.rejects(check)
});
test('private status uses auth only and errors cannot become empty guest progress',async()=>{
 const paths=[];const a=load('lib/grammar-studio-api.ts',name=>name==='./auth'?{auth:{fetch:async p=>{paths.push(p);return paths.length===1?ok({lessons:{l:{passed:true,bestPercent:90,weakPatternCount:1}},weakPatternCount:1,traps:[]}):{ok:false,status:503}}}}:{ApiError});
 const signal=new AbortController().signal;
 assert.equal((await a.loadBossStatus('c1',signal)).lessons.l.bestPercent,90);
 await assert.rejects(a.loadBossStatus('c1',signal));assert.equal(paths[0],'/api/grammar/me/boss-status?book=c1');
});
test('book accepts fewer questions than requested and submits cloze plus a subset of tiles',async()=>{
 const data=bossData();data.coverage.itemsPerPattern=0;data.items=[{id:'a',kind:'cloze',question:{}},{id:'b',kind:'tiles',question:{tokens:[{id:'a',text:'is'},{id:'b',text:'are'}]}}];
 let sent;const v=mount('grammar-boss-quiz',{lessonId:'a2',patterns:[],initial:{mode:'mixed',count:15}},{resource:{data},api:{checkBossQuiz:async(...args)=>{sent=args;throw Error()}}});
 const input=()=>by(v.tree(),'GrammarQuestionInput')[0].props;
 input().onChange({...input().draft,answer:' is '});v.render();button(v,'Câu tiếp').props.onClick();v.render();
 input().onChange({...input().draft,tileIds:['a']});v.render();button(v,'Nộp bài').props.onClick();await settle();
 assert.equal(sent[5],true);assert.deepEqual(plain(sent[2]),[{id:'a',answer:'is'},{id:'b',answer:'is'}]);v.dispose()
});
test('quick, drill and book loaders send separate seeds, scope and body; no answer keys',async()=>{
 const calls=[];let mode='quick';
 const a=api(async(url,init)=>{calls.push([url,init.method,init.body&&JSON.parse(init.body)]);return ok({...bossData(),mode})});
 const signal=new AbortController().signal;
 for(const review of [{mode:'quick'},{mode:'drill',patternIds:['p2']},{mode:'trap',count:10,trap:'SV_AGREEMENT'}]){
 mode=review.mode;
 await a.loadBossQuiz(JSON.stringify({id:'l',signed:false,review,attemptSeed:'seed-'+mode}),signal)
 }
 assert.match(calls[0][0],/lessons\/l\/boss-quiz\?mode=quick&attemptSeed=seed-quick/);
 assert.equal(calls[0][1],'GET');assert.match(calls[1][0],/weak-drill$/);
 assert.deepEqual(calls[1][2],{patternIds:['p2'],attemptSeed:'seed-drill'});
 assert.match(calls[2][0],/books\/l\/review-quiz$/);
 assert.deepEqual(calls[2][2],{mode:'trap',count:10,trap:'SV_AGREEMENT',attemptSeed:'seed-trap'});
});
test('ten-pattern quick review cannot award a stamp even with a perfect score',async()=>{
 const patterns=Array.from({length:10},(_,i)=>({apiId:'p'+i}));
 const data={...bossData(),coverage:{patternCount:10,coveredPatternCount:10,itemsPerPattern:1,missingPatternIds:[]},items:patterns.map((p,i)=>({id:'m'+i,kind:'mcq',question:mcq}))};
 const ctx={resource:{data},api:{checkBossQuiz:async()=>({...resultFor(),total:10,correct:10,crownAwarded:false,items:patterns.map((p,i)=>({...resultFor().items[0],id:'m'+i,patternId:p.apiId})),byPattern:patterns.map(p=>({patternId:p.apiId,total:1,correct:1}))})}};
 const v=mount('grammar-boss-quiz',{patterns,initial:{mode:'quick'}},ctx);
 for(let i=0;i<10;i++){
 const input=by(v.tree(),'GrammarQuestionInput')[0].props;
 input.onChange({...input.draft,selectedIndex:1});v.render();
 button(v,i===9?'Nộp bài':'Câu tiếp').props.onClick();if(i<9)v.render()
 }
 await settle();v.render();assert.match(text(v.tree()),/100%/);assert.doesNotMatch(text(v.tree()),/♛/);assert.equal(v.reports.length,0);v.dispose()
});
const planner=load('lib/grammar-round-plan.ts');
test('guided round balances tasks, rotates prompts and never tests the same translation twice',()=>{
 const bank=(kind,n)=>Array.from({length:n},(_,i)=>({kind,id:kind+i,question:{english:'Sentence '+i}}));
 const banks={tiles:bank('tiles',10),vi_en:bank('vi_en',10),en_vi:bank('en_vi',10),
  cloze:[{id:'blank',kind:'cloze',question:{}}],error_spot:[{id:'trap',kind:'error_spot',question:{}}],
  mcq:[{id:'a',kind:'mcq',question:{}},{id:'b',kind:'mcq',question:{}}]};
 const first=planner.buildPracticeRound(banks,0), next=planner.buildPracticeRound(banks,1);
 assert.deepEqual(Array.from(first,x=>x.kind),['mcq','mcq','cloze','tiles','tiles','error_spot','en_vi','vi_en']);
 assert.equal(new Set(first.filter(x=>x.question.english).map(x=>x.question.english)).size,4);
 assert.notEqual(first[3].id,next[3].id);
 assert.equal(planner.buildPracticeRound({...banks,en_vi:[],vi_en:bank('vi_en',1),tiles:bank('tiles',1)},0).length,5);
});
test('chunked sentences preserve every token and give grammar-specific feedback',()=>{
 const words=core.sentenceTokens('If I had a lot of money, I would buy a new car.');
 const parts=planner.chunkSentence(words);
 assert.ok(parts.includes('a lot of money,'));
 assert.deepEqual(plain(core.sentenceTokens(parts.join(' '))),plain(words));
 assert.match(planner.tileCoach(['This','is','mine','phone','.'],['This','phone','is','mine','.'],false),/Đại từ sở hữu/);
 assert.match(planner.tileCoach(['Never','I'],['Never','have','I'],false),/đảo trợ động từ/);
});
test('retry and mistake review keep first-answer evidence and new round changes questions',async()=>{
 const tiles={kind:'tiles',id:'one',question:{english:'I am ready.',vietnamese:'Tôi sẵn sàng.'}};
 const evidence=[], v=mount('grammar-mixed-round',{items:[tiles],onPracticeProgress:p=>evidence.push(p),plan:n=>[{...tiles,id:'next'+n,question:{english:'She is here.',vietnamese:'Cô ấy ở đây.'}}]},{exportName:'GrammarMixedRound'});
 const input=()=>by(v.tree(),'GrammarQuestionInput')[0].props;
 const click=async word=>{by(v.tree(),'Button').find(b=>text(b)===word).props.onClick();await settle();v.render()};
 const submit=async ids=>{input().onChange({answer:'',bounds:[0,0],tileIds:ids});v.render();await click('Kiểm tra')};
 await submit(['0','2','1','3']);
 await click('Làm lại');assert.equal(input().draft.tileIds.length,0);
 await submit(['0','1','2','3']);await click('Tiếp');
 const summary=by(v.tree(),'RoundCelebration')[0].props;
 assert.equal(summary.correct,0);
 assert.deepEqual(evidence.map(p=>p.correct),[0,1]);
 assert.equal(evidence[0].firstScore.correct,0);
 assert.equal(evidence[0].firstScore.answers,undefined);
 assert.equal(summary.children,undefined);
 assert.equal(evidence[1].firstScore,undefined);
 assert.equal(by(summary.actions,'Button').some(b=>text(b).includes('Ôn câu sai')),false);
 by(by(v.tree(),'RoundCelebration')[0].props.actions,'Button').find(b=>text(b)==='Luyện lượt mới').props.onClick();v.render();
 assert.equal(input().question.promptVi,'Cô ấy ở đây.');
 v.dispose();
});

test('review credits corrections against the full round, not the review size',async()=>{
 const items=['a','b','c'].map(id=>({kind:'tiles',id,question:{english:'I am ready.',vietnamese:'Tôi sẵn sàng.'}}));
 const evidence=[], v=mount('grammar-mixed-round',{items,onPracticeProgress:p=>evidence.push(p)},{exportName:'GrammarMixedRound'});
 async function answer(ok){
  by(v.tree(),'GrammarQuestionInput')[0].props.onChange({answer:'',bounds:[0,0],tileIds:ok?['0','1','2','3']:['0','2','1','3']});v.render();
  for(const word of ['Kiểm tra','Tiếp']){by(v.tree(),'Button').find(b=>text(b)===word).props.onClick();await settle();v.render()}
 }
 await answer(true);await answer(false);await answer(false);
 const summary=by(v.tree(),'RoundCelebration')[0].props;
 by(summary.actions,'Button').find(b=>text(b).includes('Ôn câu sai')).props.onClick();v.render();
 await answer(true);await answer(true);
 assert.deepEqual(evidence.slice(-2).map(p=>[p.correct,p.total]),[[2,3],[3,3]]);
 v.dispose();
});
test('returning to saved practice does not force question one or grant mastery on navigation',()=>{
 for(const savedPractice of [{total:4,correct:3,graded:4},'mastered']){
  let moved=0;
  const v=mount('grammar-mixed-round',{savedPractice,onNextPattern:()=>moved++,items:[{kind:'tiles',id:'a',question:{english:'I am ready.'}}]},{exportName:'GrammarMixedRound'});
  assert.equal(by(v.tree(),'GrammarQuestionInput').length,0);
  const summary=by(v.tree(),'RoundCelebration')[0].props;
  assert.equal(summary.completed,true);
  assert.equal(summary.correct,savedPractice==='mastered'?undefined:3);
  const action=label=>by(summary.actions,'Button').find(b=>text(b).includes(label));
  action('Mẫu tiếp theo').props.onClick();assert.equal(moved,1);
  action('Luyện lượt mới').props.onClick();v.render();assert.equal(by(v.tree(),'GrammarQuestionInput').length,1);
  v.dispose();
 }
});

test('completed practice restores only the score without grading again',async()=>{
 const e=storageEngine();
 const v=mount('grammar-mixed-round',{items:[{kind:'mcq',id:'q',question:mcq}],onPracticeProgress:p=>e.updatePatternProgress('lesson',0,e.practiceProgressPatch(p))},{exportName:'GrammarMixedRound'});
 by(v.tree(),'GrammarQuestionInput')[0].props.onChange({answer:'',bounds:[0,0],tileIds:[],selectedIndex:1});
 v.render();button(v,'Kiểm tra').props.onClick();await settle();v.render();v.dispose();
 const savedPractice=e.readGrammarProgressV2().lessons.lesson[0].lastResult;
 assert.deepEqual(plain(savedPractice),{total:1,graded:1,correct:1});
 const history=mount('grammar-mixed-round',{items:[],savedPractice},{exportName:'GrammarMixedRound'});
 const restored=by(history.tree(),'RoundCelebration')[0].props;
 assert.deepEqual([restored.answered,restored.total,restored.correct],[1,1,1]);
 assert.doesNotMatch(text(history.tree()),/She|Xem lại câu trả lời|chưa lưu chi tiết/);
 assert.equal(history.calls.length,0);
 history.dispose();
});

test('switching tabs preserves both draft and celebration until new round is clicked',async()=>{
 const props={items:[{kind:'mcq',id:'q',question:mcq}],active:true};
 const v=mount('grammar-mixed-round',props,{exportName:'GrammarMixedRound'});
 const input=()=>by(v.tree(),'GrammarQuestionInput')[0].props;
 input().onChange({answer:'',bounds:[0,0],tileIds:[],selectedIndex:1});
 props.active=false;v.render();props.active=true;v.render();assert.equal(input().draft.selectedIndex,1);
 button(v,'Kiểm tra').props.onClick();await settle();v.render();
 button(v,'Tiếp').props.onClick();v.render();v.render();
 assert.equal(by(v.tree(),'RoundCelebration').length,1);
 props.active=false;v.render();props.active=true;v.render();
 const result=by(v.tree(),'RoundCelebration')[0].props;
 assert.equal(result.correct,1);
 by(result.actions,'Button').find(b=>text(b)==='Luyện lượt mới').props.onClick();v.render();
 assert.equal(input().draft.selectedIndex,undefined);
 assert.equal(by(v.tree(),'RoundCelebration').length,0);
 v.dispose();
});
