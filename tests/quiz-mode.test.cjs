const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript'),React=require('react');
function load(file,requireFn=require,extra={}){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:requireFn,AbortController,...extra});return exports;}
const engine=load('../lib/distractor-engine.ts'),vocabulary=load('../lib/vocabulary.ts'),model=load('../lib/study-feedback.ts');
const partner={id:'partner',term:'partner',meaning:'bạn cùng cặp (trong một hoạt động)',part:'n.',ipa:'/p/',example:'I have a partner.',translation:'',imageUrl:''};
const words=[partner,{id:'quickly',term:'quickly',meaning:'nhanh chóng',part:'adv.',ipa:'/k/',example:'Move quickly.',translation:''}];
const pool=[['window','cửa sổ'],['forest','rừng cây'],['kitchen','nhà bếp'],['pencil','bút chì']].map(([term,meaning])=>({...partner,id:term,term,meaning}));
function harness(){const slots=[],pending=[];let cursor=0;const events=new Map();const react={...React,
 useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],value=>{slots[i]=typeof value==='function'?value(slots[i]):value;}];},
 useRef(initial){const i=cursor++;return slots[i]??(slots[i]={current:initial});},
 useMemo(fn,deps){const i=cursor++,old=slots[i];if(!old||deps.some((v,j)=>v!==old.deps[j]))slots[i]={value:fn(),deps};return slots[i].value;},
 useEffect(fn,deps){const i=cursor++,old=slots[i];if(!old||!deps||deps.some((v,j)=>v!==old.deps?.[j])){pending.push(()=>{old?.cleanup?.();slots[i]={deps,cleanup:fn()};});}},
 useId(){const i=cursor++;return 'id-'+i;},
 };return {react,window:{addEventListener:(type,fn)=>events.set(type,fn),removeEventListener:(type,fn)=>{if(events.get(type)===fn)events.delete(type);}},render(fn){cursor=0;const tree=fn();while(pending.length)pending.shift()();return tree;},dispose(){for(const item of slots)item?.cleanup?.();},key(key){events.get('keydown')?.({key,code:key===' '?'Space':key,repeat:false,target:null,preventDefault(){}});}};
}
function nodes(root){if(!root)return [];if(Array.isArray(root))return root.flatMap(nodes);if(!React.isValidElement(root))return [];return [root,...nodes(root.props.children)];}
const byName=(tree,name)=>nodes(tree).filter(n=>n.type?.name===name);
const text=tree=>typeof tree==='string'||typeof tree==='number'?String(tree):Array.isArray(tree)?tree.map(text).join(''):React.isValidElement(tree)?text(tree.props.children):'';

function setup(kind, deck=words){
 const h=harness(),calls={grade:[],report:[],switch:0,finish:0},stubs={};
 const stub=name=>stubs[name]??(stubs[name]={[name]:{[name]:function(){return null;}}[name]});
 const combo=load('../components/study/use-study-combo.ts',name=>name==='react'?h.react:model);
 const content=load('../lib/content.ts',name=>name==='./distractor-engine'?engine:{default:[]});
 const progress={lessons:{test:{value:{stage:'quiz',quizSeed:'stable',question:0,card:0,answers:{}}}}};
 const preferences={language:'vi',voice:'male',soundEffects:false};
 const topic={slug:'test',title:'Test',words:deck};
 const props=kind==='topic'?{topic,cover:'/x',bookHref:'/book',level:'A2',initialMode:'flash',distractorPool:[],distractorPoolLoading:false,onFinish(){calls.finish++;},onReport:(...args)=>calls.report.push(args),learning:{ready:true,saving:false,remote:false,known:()=>false,grade:async(...args)=>{calls.grade.push(args);return true;}}}:kind==='notebook'?{mode:'choice',deck:words,onSwitchToTyping:()=>calls.switch++}:{topic};
 const file=kind==='topic'?'../components/topic-study.tsx':kind==='notebook'?'../components/vocabulary-practice.tsx':'../components/lesson-view.tsx';
 const api=load(file,name=>{
  if(name==='react')return h.react;if(name==='react/jsx-runtime'||name==='lucide-react')return require(name);
  if(name.endsWith('preferences-provider'))return {usePreferences:()=>({preferences,ui:key=>key})};
  if(name.endsWith('progress-provider'))return {useProgress:()=>({user:null,ready:true,progress,saveLesson:(slug,value)=>{progress.lessons[slug]={value};return true;}})};
  if(name.endsWith('distractor-engine'))return engine;if(name.endsWith('/vocabulary'))return vocabulary;
  if(name.endsWith('/content'))return {...content,topics:[]};
  if(name.endsWith('/progress'))return {firstLesson:{stage:'cards',question:0,card:0,answers:{}}};
  if(name.endsWith('use-study-combo'))return combo;
  if(name.endsWith('use-answer-feedback'))return {useAnswerFeedback:()=>({play(){},stop(){}})};
  if(name.endsWith('use-attempt-duration'))return {useAttemptDuration:()=>()=>0};
  if(name.endsWith('ui-text'))return {usePageTitle(){}};
  if(name.endsWith('vocabulary-api'))return {wordImage:()=>'/x',vocabularyRequest:async()=>[]};
  if(name.endsWith('study-keyboard'))return {ignoreStudyShortcut:()=>false,isStudyTextInput:()=>false,isStudyControl:()=>false};
  if(name.endsWith('ui-variants'))return {cx:(...values)=>values.filter(Boolean).join(' ')};
  if(name.endsWith('study-feedback-copy'))return {studyFeedbackCopy:()=>''};
  if(name.endsWith('speak-button'))return {...stub('SpeakButton'),stopPronunciation(){},playPronunciation(){}};
  if(name.endsWith('autoplay-settings'))return {...stub('AutoplaySettings'),defaultAutoplayOptions:{}};
  const last=name.split('/').at(-1),nameCase=last.split('-').map(s=>s[0].toUpperCase()+s.slice(1)).join('');return stub(nameCase);
 },{window:h.window,HTMLElement:class HTMLElement{},Math:Object.assign(Object.create(Math),{random:()=>0})});
 const component=kind==='topic'?api.TopicStudyPlayer:kind==='notebook'?api.PracticeRound:api.LessonView;
 let tree;const render=()=>tree=h.render(()=>component(props));render();render();
 return {h,calls,props,progress,render,tree:()=>tree,choose(mode){byName(tree,'StudyModeSwitcher')[0].props.onSelect(mode);render();render();}};
}
test('topic MCQ preserves choice mode on a shortage; skip records no answer and typing requires an explicit action',()=>{
 const view=setup('topic');view.choose('choice');assert.equal(byName(view.tree(),'StudyModeSwitcher')[0].props.activeMode,'choice');assert.equal(nodes(view.tree()).filter(n=>n.type==='input').length,0);
 let unavailable=byName(view.tree(),'ChoiceUnavailable')[0];assert.ok(unavailable);unavailable.props.onSkip();view.render();assert.equal(view.calls.grade.length,0);assert.equal(view.calls.report.length,0);assert.equal(byName(view.tree(),'StudyModeSwitcher')[0].props.activeMode,'choice');
 byName(view.tree(),'ChoiceUnavailable')[0].props.onSwitch();view.render();assert.equal(byName(view.tree(),'StudyModeSwitcher')[0].props.activeMode,'typing');assert.equal(nodes(view.tree()).filter(n=>n.type==='input').length,1);
});
test('late pool completes choices without changing the selected mode, and grading sends the canonical long meaning',async()=>{
 const view=setup('topic');view.props.distractorPoolLoading=true;view.render();view.choose('choice');assert.equal(byName(view.tree(),'ChoiceUnavailable')[0].props.loading,true);
 view.props.distractorPool=pool;view.props.distractorPoolLoading=false;view.render();view.render();assert.equal(byName(view.tree(),'ChoiceUnavailable').length,0);assert.equal(byName(view.tree(),'AnswerOption').length,4);
 byName(view.tree(),'AnswerOption').find(n=>n.props.label===partner.meaning).props.onSelect();await new Promise(resolve=>setImmediate(resolve));view.render();assert.equal(view.calls.grade[0][1],'choice');assert.equal(view.calls.grade[0][2],partner.meaning);
});
test('fill shortage keeps the fill mode, with no English typing field or grading a skipped item',()=>{
 const view=setup('topic');view.choose('fill');assert.equal(byName(view.tree(),'StudyModeSwitcher')[0].props.activeMode,'fill');assert.equal(byName(view.tree(),'ChoiceUnavailable').length,1);assert.equal(nodes(view.tree()).filter(n=>n.type==='input').length,0);byName(view.tree(),'ChoiceUnavailable')[0].props.onSkip();view.render();assert.equal(view.calls.grade.length,0);assert.equal(view.calls.report.length,0);
});
test('notebook choice shortage does not render a typing field or count skipped cards as answered',()=>{
 const view=setup('notebook');let unavailable=byName(view.tree(),'ChoiceUnavailable')[0];assert.ok(unavailable);assert.equal(nodes(view.tree()).filter(n=>n.type==='input').length,0);unavailable.props.onSwitch();assert.equal(view.calls.switch,1);
 unavailable.props.onSkip();view.render();byName(view.tree(),'ChoiceUnavailable')[0].props.onSkip();view.render();const summary=byName(view.tree(),'RoundCelebration')[0];assert.equal(summary.props.answered,0);assert.equal(summary.props.correct,0);assert.equal(summary.props.completed,false);
});
test('legacy quiz keeps choice mode on unavailable questions and cannot award points for a fallback index',()=>{
 const view=setup('legacy');assert.equal(byName(view.tree(),'ChoiceUnavailable').length,1);assert.equal(nodes(view.tree()).filter(n=>n.type==='input'&&n.props.type!=='radio').length,0);byName(view.tree(),'ChoiceUnavailable')[0].props.onSkip();view.render();assert.equal(view.progress.lessons.test.value.stage,'quiz');assert.equal(Object.keys(view.progress.lessons.test.value.answers).length,0);
 const content=load('../lib/content.ts',name=>name==='./distractor-engine'?engine:{default:[]});assert.equal(content.getScore({slug:'test',words},{partner:-1,quickly:-1}),0);
});


test('switching tabs restores confirmed choices, score, combo and the frozen option order without grading twice',async()=>{
 const view=setup('topic');view.props.distractorPool=pool;view.render();view.choose('choice');
 const labels=byName(view.tree(),'AnswerOption').map(n=>n.props.label);
 byName(view.tree(),'AnswerOption').find(n=>n.props.label===partner.meaning).props.onSelect();
 await new Promise(resolve=>setImmediate(resolve));view.render();
 const score=byName(view.tree(),'StudyScore')[0].props;
 assert.equal(score.answered,1);assert.equal(score.correct,1);
 const streak=byName(byName(view.tree(),'StudyShell')[0].props.audio,'ComboPill').find(n=>n.props.variant==='corner').props.combo.streak;
 view.choose('flash');view.choose('typing');
 view.choose('choice');
 assert.deepEqual(byName(view.tree(),'AnswerOption').map(n=>n.props.label),labels);
 assert.equal(byName(view.tree(),'StudyScore')[0].props.answered,1);
 assert.equal(byName(view.tree(),'StudyScore')[0].props.correct,1);
 assert.equal(byName(byName(view.tree(),'StudyShell')[0].props.audio,'ComboPill').find(n=>n.props.variant==='corner').props.combo.streak,streak);
 byName(view.tree(),'AnswerOption').find(n=>n.props.label===partner.meaning).props.onSelect();
 assert.equal(view.calls.grade.length,1);assert.equal(view.calls.report.length,1);
});

test('typing draft and flashcard position survive repeated mode changes independently',()=>{
 const view=setup('topic');view.choose('typing');
 nodes(view.tree()).find(n=>n.type==='input').props.onChange({target:{value:'unfinished draft'}});view.render();
 view.choose('flash');view.h.key('ArrowRight');view.render();
 assert.equal(byName(view.tree(),'TopicFlashcard')[0].props.word.term,'quickly');
 view.choose('typing');assert.equal(nodes(view.tree()).find(n=>n.type==='input').props.value,'unfinished draft');
 view.choose('flash');assert.equal(byName(view.tree(),'TopicFlashcard')[0].props.word.term,'quickly');
});

test('dictation stays mounted when paused, disables its activity, and blocks switching during a save',()=>{
 const view=setup('topic');view.choose('listening');
 const panel=byName(view.tree(),'TopicDictation')[0];assert.equal(panel.props.active,true);
 panel.props.onBusyChange(true);view.render();view.choose('flash');
 assert.equal(byName(view.tree(),'StudyModeSwitcher')[0].props.activeMode,'listening');
 byName(view.tree(),'TopicDictation')[0].props.onBusyChange(false);view.render();view.choose('flash');
 assert.equal(byName(view.tree(),'TopicDictation').length,1);
 assert.equal(byName(view.tree(),'TopicDictation')[0].props.active,false);
 view.choose('listening');assert.equal(byName(view.tree(),'TopicDictation')[0].props.active,true);
});





test('quiz without manual shuffle keeps score and combo; completion visits every word in order once',async()=>{
 const deck=[partner,...pool],v=setup('topic',deck);v.choose('choice');
 async function answer(){
  byName(v.tree(),'AnswerOption')[0].props.onSelect();await new Promise(r=>setImmediate(r));v.render();}
 await answer();v.h.key('Enter');v.render();await answer();
 const score=byName(v.tree(),'StudyScore')[0].props, options=byName(v.tree(),'AnswerOption').map(n=>({label:n.props.label,selected:n.props.selected,correct:n.props.correct}));
 const streak=byName(byName(v.tree(),'StudyShell')[0].props.audio,'ComboPill').find(n=>n.props.variant==='corner').props.combo.streak;
 assert.doesNotMatch(text(byName(v.tree(),'StudyShell')[0].props.toolbar),/Xáo trộn|Shuffle/);v.render();assert.equal(byName(v.tree(),'StudyScore')[0].props.current,2);assert.equal(byName(v.tree(),'StudyScore')[0].props.answered,2);assert.equal(byName(v.tree(),'StudyScore')[0].props.correct,score.correct);
 assert.deepEqual(byName(v.tree(),'AnswerOption').map(n=>({label:n.props.label,selected:n.props.selected,correct:n.props.correct})),options);
 assert.equal(byName(byName(v.tree(),'StudyShell')[0].props.audio,'ComboPill').find(n=>n.props.variant==='corner').props.combo.streak,streak);
 byName(v.tree(),'AnswerOption')[0].props.onSelect();assert.equal(v.calls.grade.length,2);
 for(let i=0;i<3;i++){v.h.key('Enter');v.render();await answer();}
 assert.equal(byName(v.tree(),'StudyScore')[0].props.answered,5);
 assert.equal(new Set(v.calls.grade.map(args=>args[0].id)).size,5);assert.equal(v.calls.grade.length,5);
 assert.deepEqual(v.calls.grade.slice(0,2).map(args=>args[0].id),deck.slice(0,2).map(word=>word.id));
 assert.deepEqual(v.calls.grade.slice(2).map(args=>args[0].id),deck.slice(2).map(word=>word.id));
 v.h.key('Enter');assert.equal(v.calls.finish,1);
});




test('every study mode fills the reserved workspace and keeps a compact attached mode switcher',()=>{
 const v=setup('topic');
 for(const mode of ['flash','choice','typing','fill','listening','flash']){
  v.choose(mode);
  const workspace=byName(v.tree(),'StableContent')[0];assert.equal(workspace.props.fill,true);assert.equal(workspace.props.className,'vocab-study-workspace');
  assert.equal(byName(v.tree(),'StudyModeSwitcher')[0].props.className,'vocab-study-mode-switcher');
  const panel=nodes(workspace).find(n=>n.props.className==='vocab-dictation-panel');if(panel)assert.equal(panel.props.hidden,mode!=='listening');
 }
});


test('topic combo sits in the top audio row and its animation does not replay just for the next question',async()=>{
 const v=setup('topic',[partner,...pool.slice(0,2)]);v.props.distractorPool=pool;v.render();v.choose('choice');
 const badge=()=>byName(byName(v.tree(),'StudyShell')[0].props.audio,'ComboPill').find(n=>n.props.variant==='corner');
 assert.equal(byName(byName(v.tree(),'StudyShell')[0].props.toolbar,'ComboPill').length,0);assert.equal(badge().props.animate,false);
 byName(v.tree(),'AnswerOption').find(n=>n.props.label===partner.meaning).props.onSelect();await new Promise(done=>setImmediate(done));v.render();
 assert.equal(badge().props.combo.streak,1);assert.equal(badge().props.animate,true);
 byName(v.tree(),'Button').find(n=>text(n)==='Tiếp').props.onClick();v.render();assert.equal(badge().props.animate,false);
 byName(v.tree(),'AnswerOption').find(n=>n.props.label===pool[0].meaning).props.onSelect();await new Promise(done=>setImmediate(done));v.render();assert.equal(badge().props.combo.streak,2);assert.equal(badge().props.animate,true);
 byName(v.tree(),'Button').find(n=>text(n)==='Tiếp').props.onClick();v.render();assert.equal(badge().props.combo.streak,2);assert.equal(badge().props.animate,false);
});
