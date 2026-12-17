const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript'),React=require('react');
function load(file,requireFn=require,extra={}){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:requireFn,AbortController,...extra});return exports;}
const model=load('../lib/grammar-feedback.ts'),copy=load('../lib/study-feedback-copy.ts'),feedbackModel=load('../lib/study-feedback.ts');
const questions=['a','b','c'].map((id,i)=>({id,patternId:'p',revision:2,before:'She ',after:' ready.',options:[{index:0,text:'am'},{index:1,text:'is'},{index:2,text:'are'},{index:3,text:'be'}],trap:i===1?'WORD_FAMILY':'SV_AGREEMENT'}));
const plain=x=>JSON.parse(JSON.stringify(x));
test('all eight traps have bilingual labels and first-pass statistics are preserved after redemption',()=>{
 assert.equal(Object.keys(copy.grammarTrapLabels).length,8);for(const trap of Object.keys(copy.grammarTrapLabels)){assert.ok(copy.grammarTrapLabel(trap).length);assert.ok(copy.grammarTrapLabel(trap,true).length);}
 let ledger=model.emptyGrammarLedger;ledger=model.recordGrammarAttempt(ledger,'a',true,false).ledger;ledger=model.recordGrammarAttempt(ledger,'b',false,false).ledger;ledger=model.recordGrammarAttempt(ledger,'c',true,false).ledger;
 const update=model.recordGrammarAttempt(ledger,'b',true,true);assert.equal(update.redemption,true);assert.equal(update.ledger.first.b,false);assert.equal(update.ledger.latest.b,true);assert.equal(update.ledger.redeemed.length,1);assert.equal(model.recordGrammarAttempt(update.ledger,'b',true,true).redemption,false);
 const summary=model.grammarTrapSummary(questions,update.ledger.first);assert.equal(summary.needsPractice[0].trap,'WORD_FAMILY');assert.equal(summary.strongest[0].trap,'SV_AGREEMENT');assert.equal(summary.strongest[0].correct,2);
 assert.equal(model.grammarMasteryEligible(3,Object.values(ledger.latest)),false);assert.equal(model.grammarMasteryEligible(3,Object.values(update.ledger.latest)),true);
});
test('mastery needs complete scored coverage at 80 percent; partial/unavailable never fabricate a correct answer',()=>{
 for(const [total,values,wanted] of [[5,[true,true,true,true,false],true],[5,[true,true,true,false,false],false],[5,[true,true],false],[0,[],false],[2,[true,null],false]])assert.equal(model.grammarMasteryEligible(total,values),wanted);
 assert.equal(model.translationFeedbackKind('partial'),'partial');assert.equal(model.translationFeedbackKind('unavailable'),'none');
});
function harness(){const slots=[],pending=[];let cursor=0;const events=new Map();const react={...React,
 useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],value=>{slots[i]=typeof value==='function'?value(slots[i]):value;}];},
 useRef(initial){const i=cursor++;return slots[i]??(slots[i]={current:initial});},
 useMemo(fn,deps){const i=cursor++,old=slots[i];if(!old||deps.some((v,j)=>v!==old.deps[j]))slots[i]={value:fn(),deps};return slots[i].value;},
 useEffect(fn,deps){const i=cursor++,old=slots[i];if(!old||!deps||deps.some((v,j)=>v!==old.deps?.[j])){pending.push(()=>{old?.cleanup?.();slots[i]={deps,cleanup:fn()};});}},
 useId(){const i=cursor++;return 'id-'+i;},
 useCallback(fn,deps){return react.useMemo(()=>fn,deps);},
 };return {react,window:{addEventListener:(type,fn)=>events.set(type,fn),removeEventListener:(type,fn)=>{if(events.get(type)===fn)events.delete(type);}},render(fn){cursor=0;const tree=fn();while(pending.length)pending.shift()();return tree;},dispose(){for(const item of slots)item?.cleanup?.();},key(key){events.get('keydown')?.({key,code:key===' '?'Space':key,repeat:false,target:null,preventDefault(){}});}};
}
function nodes(root){if(!root)return [];if(Array.isArray(root))return root.flatMap(nodes);if(!React.isValidElement(root))return [];return [root,...nodes(root.props.children)];}
const byName=(tree,name)=>nodes(tree).filter(n=>n.type?.name===name);
const text=tree=>typeof tree==='string'||typeof tree==='number'?String(tree):Array.isArray(tree)?tree.map(text).join(''):React.isValidElement(tree)?text(tree.props.children):'';
function makeStudy({translation=false,grade,check,active=true,direction='en-vi'}={}){
 const h=harness(),sounds=[],calls=[],evidence=[];class ApiError extends Error{constructor(status){super('error');this.status=status;}}
 const stubs={};for(const name of ['Button','Card','AnswerOption','RoundCelebration','StableContent','ComboPill','AnswerSuccessBurst','ProgressBar','SpeakButton','GrammarSentenceFeedback','PatternExampleHighlight','PatternMasteryAction','InkGrading'])stubs[name]={[name]:{[name]:function(){return null;}}[name]};
 const combo=load('../components/study/use-study-combo.ts',name=>name==='react'?h.react:feedbackModel);
 const api=load(translation?'../components/grammar-pattern-practice.tsx':'../components/grammar-practice-modes.tsx',name=>{
  if(name==='react')return h.react;if(name==='react/jsx-runtime')return require(name);if(name==='lucide-react')return require(name);
  if(name.endsWith('preferences-provider'))return {usePreferences:()=>({preferences:{language:'vi'}})};
  if(name.endsWith('progress-provider'))return {useProgress:()=>({user:null})};
  if(name.endsWith('use-answer-feedback'))return {useAnswerFeedback:()=>({play:(...args)=>sounds.push(['answer',...args]),playPartial:()=>sounds.push(['partial']),playRedemption:()=>sounds.push(['redemption']),stop(){}})};
  if(name.endsWith('use-study-combo'))return combo;
  if(name.endsWith('grammar-progress'))return load('../lib/grammar-progress.ts');
  if(name.endsWith('grammar-feedback'))return model;
  if(name.endsWith('study-feedback-copy'))return copy;
  if(name.endsWith('distractor-engine'))return {shuffledWithSeed:items=>items};
  if(name.endsWith('study-keyboard'))return {ignoreStudyShortcut:()=>false,isStudyTextInput:()=>false,isStudyControl:()=>false};
  if(name.endsWith('vocabulary-api'))return {ApiError};
  if(name.endsWith('grammar-studio-api'))return {};
  if(name.endsWith('grammar-sentence-builder'))return {GrammarSentenceBuilder(){return null;}};
  if(name.endsWith('grammar-round-plan'))return load('../lib/grammar-round-plan.ts');
  if(name.endsWith('grammar-mixed-round'))return {GrammarMixedRound(){return null;}};
  if(name.endsWith('grammar-mcq-api'))return {checkGrammarMcq:async(q,option,signal)=>{calls.push({id:q.id,option,signal});return check?check(q,option,signal):{correct:option===1,correctIndex:1,explanations:['I am','She is','They are','Base be']};}};
  if(name.endsWith('grammar-api'))return {gradeGrammarTranslation:async(...args)=>{calls.push(args);return grade?grade(...args):{verdict:'correct'};}};
  if(name.endsWith('grammar-learning'))return {matchesGrammarAnswer:(draft,reference)=>draft===reference};
  if(name.endsWith('use-attempt-duration'))return {useAttemptDuration:()=>()=>25};
  for(const item of Object.keys(stubs))if(name.endsWith(item.replace(/[A-Z]/g,(c,i)=>(i?'-':'')+c.toLowerCase())))return stubs[item];
  if(name.endsWith('grammar-pattern-practice'))return {GrammarPatternPractice(){return null;}};
  throw Error('Unexpected import '+name);
 },{window:h.window,requestAnimationFrame:fn=>{fn();return 1;}});
 const content={title:'Test',examples:[],exercises:[{exerciseId:'e',english:'She is ready.',vietnamese:'Cô ấy sẵn sàng.'}]};
 const report=value=>evidence.push(value);
 const props=translation?{content,direction,active,onPracticeProgress:report,learned:false,onLearned(){}}:{questions,active,onPracticeProgress:report,onReload(){},learned:false,onLearned(){}};
 let tree;const render=()=>tree=h.render(()=>translation?api.GrammarPatternPractice(props):api.ReviewedGrammarRound(props));render();render();
 return {h,render,tree:()=>tree,sounds,calls,evidence,ApiError,async answer(option){byName(tree,'AnswerOption')[option].props.onSelect();await new Promise(resolve=>setImmediate(resolve));render();},next(){const b=byName(tree,'Button').find(n=>text(n.props.children)==='Tiếp');assert.ok(b);b.props.onClick();render();}};
}
test('real MCQ component reveals traps only after grading, then offers a scoped recovery round and mastery',async()=>{
 const view=makeStudy();assert.doesNotMatch(text(view.tree()),/Né bẫy|Dính bẫy/);
 await view.answer(1);assert.match(text(view.tree()),/Né bẫy: Hòa hợp chủ/);view.next();await view.answer(2);assert.match(text(view.tree()),/Dính bẫy: Họ từ loại/);view.next();await view.answer(1);view.next();
 let summary=byName(view.tree(),'RoundCelebration')[0];assert.equal(summary.props.correct,2);assert.equal(summary.props.total,3);
 const recovery=byName(summary.props.actions,'Button').find(n=>text(n.props.children).includes('Gỡ lại 1'));assert.ok(recovery);recovery.props.onClick();view.render();
 await view.answer(1);assert.match(text(view.tree()),/Đã gỡ bẫy/);assert.equal(view.sounds.at(-1)[0],'redemption');view.next();summary=byName(view.tree(),'RoundCelebration')[0];assert.equal(summary.props.total,1);assert.match(text(summary.props.children),/Họ từ loại/);assert.equal(byName(summary.props.actions,'PatternMasteryAction')[0].props.eligible,true);
});
test('rapid keyboard submits once, next cannot skip a question, and unmount aborts pending grading',async()=>{
 let resolve;const view=makeStudy({check:()=>new Promise(done=>resolve=done)});view.h.key('2');view.h.key('2');assert.equal(view.calls.length,1);
 resolve({correct:true,correctIndex:1,explanations:['a','b','c','d']});await new Promise(done=>setImmediate(done));view.render();view.h.key('Enter');view.h.key('Enter');view.render();assert.equal(byName(view.tree(),'GrammarSentenceFeedback')[0].props.question.id,'b');
 view.h.key('2');view.h.dispose();assert.equal(view.calls.at(-1).signal.aborted,true);resolve({correct:true,correctIndex:1,explanations:['a','b','c','d']});await new Promise(done=>setImmediate(done));assert.equal(view.sounds.length,1);
});
test('partial translation uses the warm sound, keeps the draft when refining and awards no mastery before correction',async()=>{
 let verdict='partial';const view=makeStudy({translation:true,grade:async()=>({verdict,feedback:'Thêm nghĩa sẵn sàng.',referenceTranslation:'Cô ấy sẵn sàng.',source:'ai'})});
 const input=nodes(view.tree()).find(n=>n.type==='textarea');input.props.onChange({target:{value:'Cô ấy'}});view.render();nodes(view.tree()).find(n=>n.type==='form').props.onSubmit({preventDefault(){}});await new Promise(done=>setImmediate(done));view.render();
 assert.match(text(view.tree()),/Gần chuẩn rồi/);assert.deepEqual(view.sounds,[['partial']]);
 const revise=byName(view.tree(),'Button').find(n=>text(n.props.children).includes('Chỉnh lại cho chuẩn'));assert.ok(revise);revise.props.onClick();view.render();assert.equal(nodes(view.tree()).find(n=>n.type==='textarea').props.value,'Cô ấy');
 verdict='correct';nodes(view.tree()).find(n=>n.type==='textarea').props.onChange({target:{value:'Cô ấy sẵn sàng.'}});view.render();nodes(view.tree()).find(n=>n.type==='form').props.onSubmit({preventDefault(){}});await new Promise(done=>setImmediate(done));view.render();nodes(view.tree()).find(n=>n.type==='form').props.onSubmit({preventDefault(){}});view.render();const summary=byName(view.tree(),'RoundCelebration')[0];assert.equal(summary.props.correct,1);assert.equal(byName(summary.props.actions,'PatternMasteryAction')[0].props.eligible,true);
});
test('sentence feedback keeps hidden sizing for every option and exposes only the correct completed sentence to speech',()=>{
 const {renderToStaticMarkup}=require('react-dom/server');let spoken;
 const api=load('../components/study/grammar-sentence-feedback.tsx',name=>name==='../speak-button'?{SpeakButton:props=>{spoken=props.text;return React.createElement('button',null,'Listen');}}:require(name));
 const before=renderToStaticMarkup(React.createElement(api.GrammarSentenceFeedback,{question:questions[0]}));assert.equal(spoken,undefined);assert.equal((before.match(/grammar-blank-sizer/g)||[]).length,5);
 const after=renderToStaticMarkup(React.createElement(api.GrammarSentenceFeedback,{question:questions[0],selected:2,result:{correct:false,correctIndex:1}}));assert.match(after,/grammar-blank-strike/);assert.match(after,/grammar-blank-snap/);assert.equal(spoken,'She is ready.');assert.match(after,/<del[^>]+aria-hidden="true"/);
});

test('mastery action is explicit, refuses failed storage and never toggles an already learned pattern off',()=>{
 const h=harness();let writes=0;function Button(){return null;}
 const api=load('../components/study/pattern-mastery-action.tsx',name=>name==='react'?h.react:name==='../ui/button'?{Button}:require(name));
 let props={eligible:true,learned:false,onLearned:()=>{writes++;return false;}};
 const render=()=>h.render(()=>api.PatternMasteryAction(props));let tree=render();assert.equal(writes,0);byName(tree,'Button')[0].props.onClick();tree=render();assert.equal(writes,1);assert.match(text(tree),/Chưa lưu được/);
 props={...props,learned:true,onLearned:()=>{throw Error('must not toggle');}};tree=render();byName(tree,'Button')[0].props.onClick();tree=render();assert.doesNotMatch(text(tree),/Chưa lưu được/);
 props={...props,eligible:false};assert.equal(render(),null);
});
test('lesson mastery banner confetti is tied to an explicit mark event, not restored 100-percent progress',()=>{
 const {renderToStaticMarkup}=require('react-dom/server');
 const api=load('../components/study/lesson-mastery-banner.tsx',name=>{
  if(name.endsWith('premium-prompt'))return {usePremiumPrompt:()=>()=>{}};
  if(name==='next/link')return {default:({children,scroll,...props})=>React.createElement('a',props,children)};
  if(name==='./use-answer-feedback')return {useAnswerFeedback:()=>({playComplete(){}})};
  if(name==='./completion-confetti')return load('../components/study/completion-confetti.tsx');return require(name);
 });
 const render=props=>renderToStaticMarkup(React.createElement(api.LessonMasteryBanner,{total:3,learned:3,nextHref:'/ngu-phap/a2/?book=a2&lesson=next&pattern=1',...props}));
 const restored=render({celebration:0});assert.match(restored,/Bạn đã nắm trọn bài học/);assert.doesNotMatch(restored,/completion-confetti/);
 assert.match(render({celebration:1}),/completion-confetti/);assert.doesNotMatch(render({learned:2,celebration:1}),/completion-confetti|Sang bài học tiếp theo/);
});
test('real grammar lesson persists explicit mastery idempotently and never confirms failed storage',()=>{
 const h=harness(),storage=new Map();let blocked=false,writes=0;const search=new URLSearchParams('lesson=test&pattern=1');
 function GrammarPatternStudy(){return null;}function StableContent(){return null;}
 const browser={...h.window,dispatchEvent(){},localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>{if(blocked)throw Error('quota');writes++;storage.set(key,value);}}};
 const progressEngine=load('../lib/grammar-progress.ts',require,{window:browser,Event});
 const props={levelSlug:'a2',bookSlug:'a2',lesson:{slug:'test',title:'Test'},lessonNumber:1,patterns:[{formula:'One'},{formula:'Two'}],nextLesson:{slug:'next',title:'Next'}};
 const api=load('../components/grammar-lesson.tsx',name=>{
  if(name==='react')return h.react;
  if(name==='next/navigation')return {useRouter:()=>({push(){}}),useSearchParams:()=>search};
  if(name==='./premium-prompt')return {usePremiumPrompt:()=>()=>{}};
  if(name==='./preferences-provider')return {usePreferences:()=>({preferences:{language:'vi'}})};
  if(name==='../lib/grammar-progress')return progressEngine;
  if(name==='./grammar-pattern-study')return {GrammarPatternStudy};if(name==='./ui/stable-content')return {StableContent};
  if(name==='../lib/return-highlight')return {rememberReturnedCard(){}};
  if(name.startsWith('.'))return new Proxy({},{get:()=>function Stub(){return null;}});
  return require(name);
 },{window:browser,URLSearchParams});
 const render=()=>h.render(()=>api.GrammarLessonView(props));let tree=render();tree=render();let study=byName(tree,'GrammarPatternStudy')[0];
 assert.equal(study.props.onMarkLearned(),true);tree=render();study=byName(tree,'GrammarPatternStudy')[0];assert.equal(study.props.learnedIndices.length,1);assert.equal(study.props.onMarkLearned(),true);assert.equal(writes,1);
 search.set('pattern','2');tree=render();study=byName(tree,'GrammarPatternStudy')[0];blocked=true;assert.equal(study.props.onMarkLearned(),false);tree=render();assert.equal(byName(tree,'GrammarPatternStudy')[0].props.learnedIndices.length,1);assert.match(text(tree),/Chưa lưu được/);
 blocked=false;assert.equal(byName(tree,'GrammarPatternStudy')[0].props.onMarkLearned(),true);tree=render();study=byName(tree,'GrammarPatternStudy')[0];assert.equal(study.props.learnedIndices.length,2);assert.equal(study.props.masteryEpoch,1);assert.match(study.props.nextLessonHref,/book=a2&lesson=next&pattern=1/);
});

test('MCQ reports partial and complete server-graded coverage while hidden practice ignores keyboard',async()=>{const v=makeStudy();await v.answer(1);assert.deepEqual(plain(v.evidence.at(-1)),{answered:1,graded:1,correct:1,total:3});v.next();await v.answer(2);v.next();await v.answer(1);assert.deepEqual(plain(v.evidence.at(-1)),{answered:3,graded:3,correct:2,total:3});const hidden=makeStudy({active:false});hidden.h.key('2');assert.equal(hidden.calls.length,0);});
 test('failed MCQ grading never reports saved practice evidence',async()=>{const v=makeStudy({check:async()=>{throw Error('network');}});await v.answer(1);assert.equal(v.evidence.length,0);});

 test('translation reports objective partial effort but unavailable grading never advances progress',async()=>{for(const verdict of ['partial','unavailable']){const v=makeStudy({translation:true,grade:async()=>({verdict,source:verdict==='unavailable'?'unavailable':'ai'})});nodes(v.tree()).find(n=>n.type==='textarea').props.onChange({target:{value:'Test answer'}});v.render();nodes(v.tree()).find(n=>n.type==='form').props.onSubmit({preventDefault(){}});await new Promise(done=>setImmediate(done));v.render();if(verdict==='unavailable')assert.equal(v.evidence.length,0);else assert.deepEqual(plain(v.evidence.at(-1)),{answered:1,graded:1,correct:0,total:1});}});

test('guided Vietnamese to English sends language en and keeps the English reference out of the unanswered prompt',async()=>{
 const v=makeStudy({translation:true,direction:'vi-en'});assert.match(text(v.tree()),/Cô ấy sẵn sàng/);assert.doesNotMatch(text(v.tree()),/She is ready/);
 const input=nodes(v.tree()).find(n=>n.type==='textarea');assert.equal(input.props.lang,'en');input.props.onChange({target:{value:'She is ready.'}});v.render();byName(v.tree(),'Button').find(n=>n.props.type==='submit').props.onClick?.();
 nodes(v.tree()).find(n=>n.type==='form').props.onSubmit({preventDefault(){}});await new Promise(done=>setImmediate(done));v.render();assert.equal(v.calls[0][2],'en');v.h.dispose();
});
