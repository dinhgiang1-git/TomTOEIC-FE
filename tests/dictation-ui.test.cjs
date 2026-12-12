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
 useCallback(fn,deps){return react.useMemo(()=>fn,deps);},
 useSyncExternalStore(subscribe,snapshot){return snapshot();},
 useId(){const i=cursor++;return 'id-'+i;},
 };return {react,window:{addEventListener:(type,fn)=>events.set(type,fn),removeEventListener:(type,fn)=>{if(events.get(type)===fn)events.delete(type);}},render(fn){cursor=0;const tree=fn();while(pending.length)pending.shift()();return tree;},dispose(){for(const item of slots)item?.cleanup?.();},event(type,event){events.get(type)?.(event);},key(key){events.get('keydown')?.({key,code:key===' '?'Space':key,repeat:false,target:null,preventDefault(){}});}};
}
function nodes(root){if(!root)return [];if(Array.isArray(root))return root.flatMap(nodes);if(!React.isValidElement(root))return [];return [root,...nodes(root.props.children)];}
const byName=(tree,name)=>nodes(tree).filter(n=>n.type?.name===name);
const text=tree=>typeof tree==='string'||typeof tree==='number'?String(tree):Array.isArray(tree)?tree.map(text).join(''):React.isValidElement(tree)?text(tree.props.children):'';


function setup({difficulty='easy',example='The aircraft was delayed for two hours because of very heavy fog at the airport.',gradeResult=true,parent=false}={}) {
 const h=harness(),calls={grade:[],next:0,busy:[],stop:0},stubs={};
 const stub=name=>stubs[name]??(stubs[name]={[name]:{[name]:function(){return null;}}[name]});
 const combo=load('../components/study/use-study-combo.ts',name=>name==='react'?h.react:model);
 const props={word:{...partner,example},active:true,blocked:false,difficulty,speed:1,onSpeedChange(value){props.speed=value;},grade:async(...args)=>{calls.grade.push(args);return typeof gradeResult==='function'?gradeResult():gradeResult;},onCheck(){},onNext(){calls.next++;},nextLabel:'Tiếp',onBusyChange:value=>calls.busy.push(value)};
 const api=load('../components/study/topic-dictation.tsx',name=>{
  if(name==='react')return h.react;if(name==='react/jsx-runtime'||name==='lucide-react')return require(name);
  if(name.endsWith('preferences-provider'))return {usePreferences:()=>({preferences:{language:'vi',voice:'male'}})};
  if(name.endsWith('progress-provider'))return {useProgress:()=>({user:null})};
  if(name.endsWith('study-keyboard'))return {ignoreStudyShortcut:()=>false,isStudyTextInput:()=>false,isStudyControl:()=>false};
  if(name.endsWith('use-study-combo'))return combo;
  if(name.endsWith('use-answer-feedback'))return {useAnswerFeedback:()=>({play(){},stop(){}})};
  if(name.endsWith('use-attempt-duration'))return {useAttemptDuration:()=>()=>40};
  if(name.endsWith('/vocabulary'))return vocabulary;
  if(name.endsWith('vocabulary-save-error'))return {vocabularySaveErrorMessage:()=> 'Save failed'};
  if(name.endsWith('ui-variants'))return {cx:(...values)=>values.filter(Boolean).join(' ')};
  if(name.endsWith('speak-button'))return {...stub('SpeakButton'),stopPronunciation(){calls.stop++;}};
  const last=name.split('/').at(-1),nameCase=last.split('-').map(s=>s[0].toUpperCase()+s.slice(1)).join('');return stub(nameCase);
 },{window:h.window,HTMLElement:class HTMLElement{}});
 let tree;const parentProps={words:[props.word,{...props.word,id:'second'}],grade:props.grade,onReport(){},onFinish(){},blocked:false};
 const render=()=>tree=h.render(()=>parent?api.TopicDictation(parentProps):api.DictationRound(props));render();render();
 return {h,calls,props,parentProps,render,tree:()=>tree,words:()=>nodes(tree).filter(n=>n.props['data-word-index']!==undefined),button(label){return nodes(tree).find(n=>n.type==='button'&&text(n)===label)??byName(tree,'Button').find(n=>text(n)===label);}};
}

test('long sentence has no empty slot boxes, one audio hero and stable word bank placeholders',()=>{
 const v=setup();assert.equal(v.words().length,15);assert.equal(byName(v.tree(),'SpeakButton').length,1);
 assert.equal(byName(v.tree(),'SpeakButton')[0].props.shortcutKey,'r');
 assert.equal(nodes(v.tree()).filter(n=>n.props.className?.includes('border-dashed')).length,0);
 const before=v.words().map(n=>n.props['data-word-index']);
 v.words()[0].props.onClick();v.render();
 assert.deepEqual(v.words().map(n=>n.props['data-word-index']),before);
 const ghost=v.words()[0];assert.equal(ghost.props.disabled,true);assert.equal(ghost.props['aria-hidden'],true);assert.ok(ghost.props.className.includes('dictation-word-ghost'));
 assert.equal(nodes(ghost).find(n=>n.props.lang==='en').props.className,'opacity-0');
 assert.equal(nodes(v.tree()).filter(n=>n.type==='span'&&n.props.className?.includes('text-[10px]')).length,9);
});

test('number shortcuts select the first remaining words; undo, remove and clear keep bank order',()=>{
 const v=setup();const order=v.words().map(n=>n.props['data-word-index']);
 v.h.key('1');v.render();v.h.key('1');v.render();assert.equal(v.words().filter(n=>n.props['data-used']).length,2);
 v.h.key('Backspace');v.render();assert.equal(v.words().filter(n=>n.props['data-used']).length,1);
 nodes(v.tree()).find(n=>n.type==='button'&&n.props['aria-label']?.startsWith('Bỏ mảnh')).props.onClick();v.render();
 assert.equal(v.words().filter(n=>n.props['data-used']).length,0);
 v.h.key('2');v.render();v.button('Xóa hết').props.onClick();v.render();
 assert.equal(v.words().filter(n=>n.props['data-used']).length,0);assert.deepEqual(v.words().map(n=>n.props['data-word-index']),order);
});

test('last word grades the canonical sentence once; pending save blocks next and retries the same payload',async()=>{
 let resolve;const v=setup({example:'We can can.',gradeResult:()=>new Promise(r=>resolve=r)});
 for(let i=0;i<3;i++){v.words().find(n=>n.props['data-word-index']===i).props.onClick();v.render();}
 assert.equal(v.calls.grade.length,1);assert.equal(v.calls.grade[0][2],'We can can.');
 assert.equal(v.button('Tiếp').props.disabled,true);v.h.key('Enter');assert.equal(v.calls.next,0);
 resolve(undefined);await new Promise(r=>setImmediate(r));v.render();
 assert.equal(v.button('Tiếp').props.disabled,true);v.button('Thử lưu lại').props.onClick();v.render();assert.equal(v.calls.grade.length,2);
 assert.deepEqual(v.calls.grade[0],v.calls.grade[1]);resolve(true);await new Promise(r=>setImmediate(r));v.render();
 assert.equal(v.button('Tiếp').props.disabled,false);v.h.key('Enter');assert.equal(v.calls.next,1);
});

test('hard mode keeps draft while paused; hidden dictation ignores keys and speed cycles through four rates',()=>{
 const v=setup({difficulty:'hard'});let field=nodes(v.tree()).find(n=>n.type==='input');field.props.onChange({target:{value:'draft text'}});v.render();
 for(const rate of [.8,.5,1.25,1]){nodes(v.tree()).find(n=>n.type==='button'&&n.props['aria-label']?.startsWith('Tốc độ')).props.onClick();v.render();assert.equal(v.props.speed,rate);}
 v.props.active=false;v.render();v.h.key('Enter');v.h.key('1');assert.equal(v.calls.grade.length,0);
 assert.equal(byName(v.tree(),'SpeakButton')[0].props.shortcut,false);
 v.props.active=true;v.render();assert.equal(nodes(v.tree()).find(n=>n.type==='input').props.value,'draft text');
});

test('one sentence counter and difficulty controls share the toolbar; pending grades lock difficulty without a shuffle action',()=>{
 const v=setup({parent:true});const shell=byName(v.tree(),'StudyShell')[0];assert.equal(shell.props.audio,undefined);
 assert.equal(text(shell.props.toolbar).match(/1\/2/g).length,1);assert.equal(text(shell.props.children).includes('1/2'),false);
 byName(v.tree(),'DictationRound')[0].props.onBusyChange(true);v.render();
 const toolbar=byName(v.tree(),'StudyShell')[0].props.toolbar;
 assert.ok(nodes(toolbar).filter(n=>n.type==='button').every(n=>n.props.disabled));
 assert.doesNotMatch(text(toolbar),/Xáo trộn|Shuffle/);
});


test('R replays actual audio, playing label follows playback, and text fields / inactive shortcuts never trigger it',()=>{
 const h=harness(),players=[];class Audio{constructor(){players.push(this);}play(){this.onplaying?.();return Promise.resolve();}pause(){this.onpause?.();}}
 const props={text:'Listen carefully.',audio:[{kind:'EXAMPLE',url:'https://example.test/audio.mp3',gender:'MALE'}],kind:'EXAMPLE',shortcut:true,shortcutKey:'r',label:'Nghe câu',playingLabel:'Đang phát…'};
 function Button(){}
 const api=load('../components/speak-button.tsx',name=>{
  if(name==='react')return h.react;if(name==='react/jsx-runtime'||name==='lucide-react')return require(name);
  if(name.endsWith('preferences-provider'))return {usePreferences:()=>({preferences:{language:'vi',voice:'male'},ui:s=>s})};
  if(name.endsWith('study-keyboard'))return {studyOverlayOpen:()=>false,isStudyTextInput:target=>target?.tagName==='INPUT'};
  if(name.endsWith('/preferences'))return {selectVoice(){}};
  if(name.endsWith('ui-variants'))return {cx:(...v)=>v.filter(Boolean).join(' ')};
  if(name.endsWith('ui/button'))return {Button};
  throw Error(name);
 },{window:h.window,Audio});
 const render=()=>h.render(()=>api.SpeakButton(props));let tree=render();
 h.key('r');tree=render();assert.equal(players.length,1);assert.ok(text(tree).includes('Đang phát…'));
 h.key('r');render();assert.equal(players.length,2);
 h.event('keydown',{key:'r',target:{tagName:'INPUT'},preventDefault(){}});assert.equal(players.length,2);
 props.shortcut=false;render();h.key('r');assert.equal(players.length,2);
 h.dispose();
});


test('dictation keeps results and advances through original order without a shuffle action',()=>{
 const v=setup({parent:true});v.parentProps.words=Array.from({length:6},(_,i)=>({...v.props.word,id:'word'+i}));v.render();
 byName(v.tree(),'DictationRound')[0].props.onCheck(true);v.render();byName(v.tree(),'DictationRound')[0].props.onNext();v.render();
 byName(v.tree(),'DictationRound')[0].props.onCheck(false);v.render();
 const before=byName(v.tree(),'DictationRound')[0],footer=nodes(v.tree()).find(n=>n.type==='footer');
 assert.doesNotMatch(text(byName(v.tree(),'StudyShell')[0].props.toolbar),/Xáo trộn|Shuffle/);v.render();
 const after=byName(v.tree(),'DictationRound')[0];assert.equal(after.key,before.key);assert.equal(after.props.word.id,before.props.word.id);
 assert.equal(text(nodes(v.tree()).find(n=>n.type==='footer')),text(footer));
 assert.ok(text(byName(v.tree(),'StudyShell')[0].props.toolbar).includes('2/6'));assert.equal(byName(v.tree(),'StudyShell')[0].props.tone,'incorrect');after.props.onNext();v.render();assert.equal(byName(v.tree(),'DictationRound')[0].props.word.id,'word2');
});
