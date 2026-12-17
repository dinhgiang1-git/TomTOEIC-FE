const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript'),React=require('react');
const plain=x=>JSON.parse(JSON.stringify(x));
function load(file,req=require,globals={}){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:name=>name.endsWith('listening-ipa-us.json')?{default:require('../lib/listening-ipa-us.json')}:req(name),AbortController,AbortSignal,URLSearchParams,Date,Set,Map,setTimeout,clearTimeout,setInterval,clearInterval,...globals});return exports;}
const core=load('lib/listening-studio.ts');
const playbackClock=load('components/listening-studio/playback-clock.ts',name=>name==='react'?React:require(name));
const cues=[{id:'a',position:0,startMs:1000,endMs:2000},{id:'b',position:1,startMs:2400,endMs:4000},{id:'c',position:2,startMs:4000,endMs:5000}];
test('karaoke uses validated acoustic intervals when complete, interpolates only transient guides otherwise',()=>{const w=[{text:'one',startMs:1000,endMs:1200},{text:'longer',startMs:1300,endMs:2000}];assert.equal(core.karaokeIntervals(w,1000,2000).every(x=>x.measured),true);assert.equal(core.activeWord(w,1250,1000,2000),-1);const source=plain(w);w[1].startMs=1100;const x=core.karaokeIntervals(w,1000,2000);assert.ok(x.every(v=>!v.measured));assert.equal(x[0].startMs,1000);assert.equal(x[1].endMs,2000);assert.ok(x[1].endMs-x[1].startMs>x[0].endMs-x[0].startMs);assert.equal(w[1].startMs,1100);assert.deepEqual(Array.from(core.karaokeIntervals(w,0,0)),[]);assert.equal(core.activeWord([{text:'one'}],0,0,1000),0);assert.equal(source[1].startMs,1300);});
test('auto-pause fires only on an end crossing; loop has priority and rearm requires replay',()=>{assert.equal(core.boundaryAction(2020,1980,cues[0],false,true),'pause');assert.equal(core.boundaryAction(2020,1980,cues[0],true,true),'loop');assert.equal(core.boundaryAction(2080,2020,cues[0],false,true),null);assert.equal(core.boundaryAction(2000,1999,cues[0],false,false),null);assert.equal(core.boundaryAction(2000,1999,{id:'a',position:0},true,true),null);});
test('timeline gaps do not invent a cue and navigation stays inside flags',()=>{assert.equal(core.cueAtTime(cues,2200),-1);assert.equal(core.cueAtTime(cues,4000),2);assert.equal(core.nextCueIndex(cues,0,1,new Set(['a','c'])),2);assert.equal(core.nextCueIndex(cues,2,-1,new Set(['a','c'])),0);assert.equal(core.nextCueIndex(cues,2,1,new Set(['a','c'])),-1);assert.equal(core.nextCueIndex(cues,0,1,new Set()),-1);});
test('flags are unique current IDs, scoped by owner, content version and media kind',()=>{assert.deepEqual(Array.from(core.safeFlags(['a','a','foreign',null,1],['a','b'])),['a']);assert.deepEqual(Array.from(core.safeFlags({},['a'])),[]);const k=core.studioFlagsKey('lessons','id','v1','guest');assert.notEqual(k,core.studioFlagsKey('videos','id','v1','guest'));assert.notEqual(k,core.studioFlagsKey('lessons','id','v2','guest'));assert.notEqual(k,core.studioFlagsKey('lessons','id','v1','user'));});
test('transcript validation rejects changed content, missing/duplicate cue and fabricated audio timing',()=>{const audio=[{id:'a',position:0},{id:'b',position:1}],v={id:'L',contentVersion:'v',media:{kind:'audio_sentence'},cues:audio.map(c=>({...c,textEn:'Real source.',words:[{text:'Real'},{text:'source.'}]}))};assert.equal(core.validateTranscript(v,'L','v',audio),v);for(const bad of [{...v,contentVersion:'old'},{...v,cues:[v.cues[0],v.cues[0]]},{...v,cues:v.cues.slice(1)},{...v,cues:[{...v.cues[0],startMs:0},v.cues[1]]}])assert.throws(()=>core.validateTranscript(bad,'L','v',audio));});
test('anti-spoiler predicate ignores cached shadow content until check/reveal was explicit',()=>{assert.equal(core.canExposeCue('dictation','a',new Set()),false);assert.equal(core.canExposeCue('dictation','a',new Set(['a'])),true);assert.equal(core.canExposeCue('shadow','a',new Set()),true);});
function nodes(x){return !x?[]:Array.isArray(x)?x.flatMap(nodes):React.isValidElement(x)?[x,...nodes(x.props.children)]:[];}
const text=x=>typeof x==='string'||typeof x==='number'?String(x):Array.isArray(x)?x.map(text).join(''):React.isValidElement(x)?text(x.props.children):'';
function stub(name){return {[name]:function(){return null;}}[name];}
function mount(initialMode='dictation',request=async()=>({}),options={}){const states=[],effects=[],listeners=new Map(),calls=[],saves=[],comboCalls=[];let cursor=0,tree;const react={...React,useState(v){const i=cursor++;if(!(i in states))states[i]=typeof v==='function'?v():v;return[states[i],v=>states[i]=typeof v==='function'?v(states[i]):v];},useRef(v){const i=cursor++;return states[i]??(states[i]={current:v});},useEffect(fn,deps){const i=cursor++,old=states[i];if(!old||!deps||deps.some((d,j)=>d!==old.deps?.[j]))effects.push(()=>{old?.cleanup?.();states[i]={deps,cleanup:fn()};});},useId(){return'id';}};const cache={};
const module=load('components/listening-studio/studio-shell.tsx',name=>{if(name==='react')return react;if(name==='react/jsx-runtime')return require(name);if(name.endsWith('preferences-provider'))return{usePreferences:()=>({preferences:{voice:options.voice??'male'}})};if(name.endsWith('listening-studio'))return core;if(name.endsWith('playback-clock'))return playbackClock;if(name.endsWith('active-cue-stage'))return{ActiveCueStage:cache.ActiveCueStage??(cache.ActiveCueStage=stub('ActiveCueStage')),loadIpaDictionary:async()=>({})};if(name.endsWith('listening-api'))return{listeningLessonPath:id=>'/lessons/'+id,listeningRequest:async(p,o)=>{calls.push([p,o]);return request(p,o);}};if(name.endsWith('listening-video-api'))return{videoPath:id=>'/videos/'+id};if(name.endsWith('vocabulary-api'))return{ApiError:class ApiError extends Error{constructor(status){super();this.status=status;}}};if(name.endsWith('youtube-player'))return{YouTubePlayer:cache.YouTubePlayer??(cache.YouTubePlayer=stub('YouTubePlayer'))};if(name.endsWith('use-attempt-duration'))return{useAttemptDuration:()=>()=>123};if(name.endsWith('use-study-combo'))return{useStudyCombo:()=>({streak:0,record:(correct,id)=>{comboCalls.push([correct,id]);return{streak:1};}})};if(name.endsWith('use-answer-feedback'))return{useAnswerFeedback:()=>({play(){}})};if(name==='next/navigation')return{useSearchParams:()=>new URLSearchParams(options.search)};if(name==='next/link')return{default:stub('Link')};if(name==='lucide-react')return new Proxy({},{get:(_,key)=>cache[key]??(cache[key]=stub(key))});const key=name.split('/').at(-1).split('-').map(x=>x[0].toUpperCase()+x.slice(1)).join('');return{[key]:cache[key]??(cache[key]=stub(key))};},{...options.clock,window:{matchMedia:()=>({matches:!!options.mobile,addEventListener(){},removeEventListener(){}}),addEventListener:(k,v)=>listeners.set(k,v),removeEventListener:k=>listeners.delete(k)},document:{hidden:false,querySelector:()=>null,addEventListener(){},removeEventListener(){}},localStorage:{getItem:()=>null,setItem(){}}});
const lesson={id:'L',title:'Audio',level:'A1',contentVersion:'v',capabilities:{dictation:true,shadowing:true},segments:[{id:'a',position:0,audio:[{id:'audio',gender:'MALE',url:'/real.mp3'},{id:'alternate',gender:'FEMALE',url:'/alternate.mp3'}]},{id:'b',position:1,audio:[{id:'audio2',gender:'MALE',url:'/real2.mp3'}]}]};
const props={...(options.video?{video:{id:'V',title:'Video',level:'A1',contentVersion:'v',capabilities:{dictation:true,shadowing:true,timedTranscript:true},media:{youtubeId:'real-id'},cues:options.untimed?[]:[{id:'a',position:0,startMs:1000,endMs:2000},{id:'b',position:1,startMs:3000,endMs:4500}]}}:{lesson}),owner:'guest',account:options.account??false,en:false,initial:{index:0,mode:initialMode},save:v=>saves.push(v),reload(){}};
function render(){cursor=0;tree=module.StudioShell(props);while(effects.length)effects.shift()();return tree;}render();return{render,tree:()=>tree,calls,saves,comboCalls,listeners,dom:name=>nodes(tree).filter(n=>n.type===name),find:name=>nodes(tree).filter(n=>n.type?.name===name),dispose(){for(const s of states)s?.cleanup?.();}};}
const settle=()=>new Promise(done=>setImmediate(done));
test('Dictation initial load never requests transcript; Shadowing request is cancelled and removed on switch back',async()=>{const v=mount('dictation',(p,o)=>new Promise(()=>{}));v.render();assert.equal(v.calls.some(([p])=>p.includes('/transcript')),false);v.find('Button').find(n=>text(n.props.children)==='Shadowing').props.onClick();v.render();assert.equal(v.calls.filter(([p])=>p.includes('/transcript')).length,1);const signal=v.calls.find(([p])=>p.includes('/transcript'))[1].signal;v.find('Button').find(n=>text(n.props.children)==='Dictation').props.onClick();v.render();assert.equal(signal.aborted,true);const sidebar=v.find('TranscriptSidebar')[0];assert.equal(Object.keys(sidebar.props.content).length,0);v.dispose();});
test('answers survive mode and cue changes; check uses real endpoint/version/duration and only server result updates combo',async()=>{const v=mount('dictation',async(p,o)=>p.endsWith('/check')?{contentVersion:'v',referenceText:'Actual answer',translation:'Nghĩa thật',correct:true,words:[{text:'Actual'},{text:'answer'}]}:{});v.render();v.find('DictationCueStage')[0].props.setAnswer('My attempt');v.render();v.find('Button').find(n=>text(n.props.children)==='Shadowing').props.onClick();v.render();v.find('Button').find(n=>text(n.props.children)==='Dictation').props.onClick();v.render();assert.equal(v.find('DictationCueStage')[0].props.answer,'My attempt');v.find('DictationCueStage')[0].props.submit();await settle();v.render();const call=v.calls.find(([p])=>p.endsWith('/check'));assert.equal(call[0],'/lessons/L/segments/a/check');assert.deepEqual(plain(call[1].body),{contentVersion:'v',answer:'My attempt',durationMs:123});assert.equal(v.comboCalls.length,1);assert.equal(v.find('TranscriptSidebar')[0].props.content.a.textEn,'Actual answer');v.find('StudioPlayerBar')[0].props.next();v.render();assert.equal(v.find('DictationCueStage')[0].props.answer,'');v.find('StudioPlayerBar')[0].props.previous();v.render();assert.equal(v.find('DictationCueStage')[0].props.answer,'My attempt');assert.equal(v.find('DictationCueStage')[0].props.result.correct,true);v.dispose();});
test('mismatched grading keeps draft and never unlocks transcript or increments combo',async()=>{const v=mount('dictation',async()=>({contentVersion:'wrong',referenceText:'Secret',correct:true}));v.render();v.find('DictationCueStage')[0].props.setAnswer('draft');v.render();v.find('DictationCueStage')[0].props.submit();await settle();v.render();assert.equal(v.comboCalls.length,0);assert.equal(v.find('DictationCueStage')[0].props.result,undefined);assert.equal(v.find('DictationCueStage')[0].props.answer,'draft');assert.ok(v.find('DictationCueStage')[0].props.error);v.dispose();});
test('hint requests only one-word endpoint; it never reveals full reference or marks completed',async()=>{const v=mount('dictation',async()=>({contentVersion:'v',position:1,nextWord:'word'}));v.render();v.find('DictationCueStage')[0].props.requestHint();await settle();v.render();assert.equal(v.calls[0][0],'/lessons/L/segments/a/hint');assert.match(v.find('DictationCueStage')[0].props.hint,/word/);assert.equal(v.find('DictationCueStage')[0].props.result,undefined);assert.equal(v.find('TranscriptSidebar')[0].props.opened.size,0);assert.equal(v.comboCalls.length,0);v.dispose();});
test('Tab retains normal input focus; replay shortcut does not consume ordinary typing',()=>{const v=mount();v.render();let prevented=0;const event={key:'Tab',code:'Tab',target:{matches:()=>true},preventDefault(){prevented++;}};v.listeners.get('keydown')(event);assert.equal(prevented,0);v.listeners.get('keydown')({...event,key:'r',code:'KeyR'});assert.equal(prevented,0);v.listeners.get('keydown')({...event,key:'r',code:'KeyR',altKey:true});assert.equal(prevented,1);v.dispose();});
test('sidebar SSR excludes secret text, IPA, translations from DOM and accessibility attributes for unopened Dictation cues',()=>{const {renderToStaticMarkup}=require('react-dom/server');const wordLine=load('components/listening-studio/active-cue-stage.tsx',name=>name.endsWith('listening-studio')?core:name.endsWith('playback-clock')?playbackClock:name==='react'||name==='react/jsx-runtime'?require(name):name.endsWith('listening-recorder')?{ListeningRecorder:stub('ListeningRecorder')}:{Button:({pressed,...props})=>React.createElement('button',{...props,'aria-pressed':pressed},props.children)});const sidebar=load('components/listening-studio/transcript-sidebar.tsx',name=>name.endsWith('listening-studio')?core:name.endsWith('active-cue-stage')?wordLine:name.endsWith('listening-video-api')?{videoTime:()=> '0:01'}:name==='lucide-react'?require(name):name.endsWith('ui/button')?{Button:({pressed,...props})=>React.createElement('button',{...props,'aria-pressed':pressed},props.children)}:require(name));const props={cues:cues.slice(0,1),content:{a:{...cues[0],textEn:'UNIQUESECRET',textVi:'BẢNDỊCHBÍMẬT',words:[{text:'UNIQUESECRET',ipa:'IPA_SECRET'}]}},mode:'dictation',opened:new Set(),index:0,flags:new Set(),flaggedOnly:false,setFlaggedOnly(){},toggleFlag(){},choose(){},ipa:true,translation:true,onWord(){},en:true,expand:false,setExpand(){}};const hidden=renderToStaticMarkup(React.createElement(sidebar.TranscriptSidebar,props));assert.doesNotMatch(hidden,/UNIQUESECRET|IPA_SECRET|BẢNDỊCHBÍMẬT/);const visible=renderToStaticMarkup(React.createElement(sidebar.TranscriptSidebar,{...props,opened:new Set(['a'])}));assert.match(visible,/UNIQUESECRET/);assert.match(visible,/IPA_SECRET/);});

function repeatPractice(seconds, speed=1) {
 let pending;
 const clock={setTimeout(fn,ms){pending={fn,ms};return 1;},clearTimeout(){pending=null;}};
 const v=mount('shadow',undefined,{clock});
 const player=()=>v.find('StudioPlayerBar')[0].props;
 const audio=()=>v.dom('audio')[0].props;
 player().setSpeed(speed);
 v.render();
 audio().onLoadedMetadata({currentTarget:{duration:seconds}});
 v.render();
 audio().onEnded();
 v.render();
 return {v,player,pending:()=>pending};
}
test('shadowing leaves a timed speaking turn before moving to the next sentence',()=>{
 for(const [seconds,speed,delay] of [[2,1,4000],[6,1,10000],[4,.5,13000],[4,2,7000]]){
  const {v,pending}=repeatPractice(seconds,speed);
  assert.equal(pending().ms,delay);
  assert.match(text(v.tree()),/Đến lượt bạn/);
  assert.equal(v.dom('audio')[0].props.src,'/real.mp3');
  pending().fn();v.render();
  assert.equal(v.dom('audio')[0].props.src,'/real2.mp3');
  assert.doesNotMatch(text(v.tree()),/Đến lượt bạn/);
  v.dispose();
 }
});
test('manual controls and leaving the studio cancel the scheduled advance',()=>{
 for(const act of [p=>p.replay(),p=>p.next(),p=>p.setAutoPause(true),p=>p.setLoop(true)]){
  const {v,player,pending}=repeatPractice(2);
  act(player());v.render();
  assert.equal(pending(),null);
  v.dispose();
 }
 const {v,pending}=repeatPractice(2);v.dispose();assert.equal(pending(),null);
});
test('dictation uses the settings voice without a local selector',()=>{
 const v=mount('dictation',undefined,{voice:'female'});
 assert.equal(v.dom('select').length,0);
 assert.equal(v.dom('audio')[0].props.src,'/alternate.mp3');
 v.dispose();
});
test('shadowing follows settings, falls back on the next sentence and waits for metadata',()=>{const options={voice:'male'};const v=mount('shadow',undefined,options);v.render();let played=0,paused=0;const a={currentTime:5,playbackRate:1,volume:1,play(){played++;return Promise.resolve();},pause(){paused++;}};v.dom('audio')[0].props.ref.current=a;v.find('TranscriptSidebar')[0].props.choose(0);v.render();assert.equal(played,1);assert.equal(a.currentTime,0);assert.equal(v.dom('select').length,0);assert.equal(v.dom('audio')[0].props.src,'/real.mp3');options.voice='female';v.render();assert.equal(v.dom('audio')[0].props.src,'/alternate.mp3');v.find('TranscriptSidebar')[0].props.choose(1);v.render();assert.equal(v.dom('audio')[0].props.src,'/real2.mp3');assert.equal(played,1);v.dom('audio')[0].props.onLoadedMetadata({currentTarget:{...a,duration:2.5}});v.render();assert.equal(played,2);assert.equal(v.find('StudioPlayerBar')[0].props.duration,2500);assert.ok(paused>0);v.dispose();});
test('audio karaoke derives only display interval from loaded file duration, leaving transcript timing absent',async()=>{const transcript={id:'L',contentVersion:'v',media:{kind:'audio_sentence'},cues:[{id:'a',position:0,textEn:'Real audio',words:[{text:'Real'},{text:'audio'}]},{id:'b',position:1,textEn:'Second',words:[{text:'Second'}]}]};const v=mount('shadow',async()=>transcript);await settle();v.render();v.dom('audio')[0].props.onLoadedMetadata({currentTarget:{duration:3,playbackRate:1,volume:1}});v.render();const stage=v.find('ActiveCueStage')[0].props.cue;assert.equal(stage.startMs,0);assert.equal(stage.endMs,3000);assert.equal(v.find('TranscriptSidebar')[0].props.content.a.endMs,undefined);assert.equal(transcript.cues[0].endMs,undefined);v.dispose();});
test('account flags use confirmed server envelope and correct idempotent methods, then flagged navigation stays in inventory',async()=>{const v=mount('dictation',async(p,o)=>({id:'L',contentVersion:'v',cueIds:o.method==='PUT'?['a']:[]}),{account:true});await settle();v.render();v.find('TranscriptSidebar')[0].props.toggleFlag('a');await settle();v.render();assert.equal(v.find('TranscriptSidebar')[0].props.flags.has('a'),true);const put=v.calls.find(([,o])=>o.method==='PUT');assert.equal(put[0],'/me/lessons/L/flags');assert.deepEqual(plain(put[1].body),{contentVersion:'v',cueId:'a'});v.find('TranscriptSidebar')[0].props.toggleFlag('a');await settle();v.render();assert.equal(v.calls.at(-1)[1].method,'DELETE');assert.equal(v.find('TranscriptSidebar')[0].props.flags.size,0);v.dispose();});
test('finish is explicit; moving and hinting never mark complete automatically',()=>{const v=mount();v.render();v.find('StudioPlayerBar')[0].props.next();v.render();assert.equal(v.saves.some(s=>s.completed),false);v.find('Button').find(n=>text(n.props.children)==='Hoàn thành lượt luyện').props.onClick();v.render();assert.equal(v.saves.at(-1).completed,true);assert.match(text(v.tree()),/Đã hoàn thành lượt luyện/);v.dispose();});
test('video shelf resumes only validated current checkpoints, never stale or invented percentages',()=>{assert.equal(core.currentVideoResume({contentVersion:'v',positionMs:1200,completed:false},'video','v').positionMs,1200);for(const v of [{contentVersion:'old',positionMs:1,completed:true},{contentVersion:'v',positionMs:-1,completed:false},{contentVersion:'v',positionMs:1,completed:false,contentChanged:true},null])assert.equal(core.currentVideoResume(v,'video','v'),undefined);});

test('IPA is rendered above each word; missing IPA is blank rather than invented',()=>{const mod=load('components/listening-studio/active-cue-stage.tsx',name=>name.endsWith('listening-studio')?core:name.endsWith('playback-clock')?playbackClock:name==='react'||name==='react/jsx-runtime'?require(name):name.endsWith('listening-recorder')?{ListeningRecorder:stub('ListeningRecorder')}:{Button:stub('Button')});const tree=mod.WordLine({cue:{textEn:'Hello world',words:[{text:'Hello',ipa:'/həˈləʊ/'},{text:'xyzunknown'}]},ipa:true,onWord(){}});const buttons=nodes(tree).filter(n=>n.type==='button');assert.equal(buttons[0].props.children[0].type,'small');assert.equal(text(buttons[0].props.children[1]),'Hello');assert.equal(text(buttons[1].props.children[0]),' ');});
test('pending audio autoplay is cancelled by switching mode before metadata arrives',()=>{const v=mount();v.render();let played=0;const a={currentTime:0,playbackRate:1,volume:1,play(){played++;return Promise.resolve();},pause(){}};v.dom('audio')[0].props.ref.current=a;v.find('TranscriptSidebar')[0].props.choose(1);v.render();v.find('Button').find(n=>text(n.props.children)==='Shadowing').props.onClick();v.render();v.dom('audio')[0].props.onLoadedMetadata({currentTarget:{...a,duration:2}});assert.equal(played,0);v.dispose();});
test('mobile transcript tab pauses video and rejects keyboard replay while YouTube is hidden',()=>{const v=mount('dictation',async()=>({}),{video:true,mobile:true});v.render();let played=0,paused=0;v.find('YouTubePlayer')[0].props.ref.current={play(){played++;},pause(){paused++;},seek(){}};v.find('StudioPlayerBar')[0].props.togglePlay();assert.equal(played,1);v.find('Button').find(n=>text(n.props.children)==='Bản chép').props.onClick();v.render();assert.ok(paused>0);v.find('StudioPlayerBar')[0].props.replay();assert.equal(played,1);v.dispose();});

test('flagged video playback jumps at cue end across gaps and wraps after last flag',async()=>{const v=mount('dictation',async()=>({id:'V',contentVersion:'v',cueIds:['a','b']}),{video:true,account:true});await settle();v.render();const sought=[];v.find('YouTubePlayer')[0].props.ref.current={play(){},pause(){},seek(ms){sought.push(ms);}};v.find('StudioPlayerBar')[0].props.setAutoPause(false);v.find('TranscriptSidebar')[0].props.setFlaggedOnly(true);v.render();v.find('YouTubePlayer')[0].props.onTime(2010,5000);v.render();assert.equal(sought.at(-1),3000);v.find('YouTubePlayer')[0].props.onTime(4510,5000);v.render();assert.equal(sought.at(-1),1000);assert.equal(v.saves.some(s=>s.completed),false);v.dispose();});

test('manual untimed range requires >=1 second, plays from A, loops at B and clears cleanly',()=>{assert.equal(core.validManualRange(1000,1999),false);assert.equal(core.validManualRange(null,4000),false);assert.equal(core.validManualRange(1000,2000),true);const v=mount('shadow',async()=>({}),{video:true,untimed:true});v.render();let position=1000,plays=0;const sought=[];v.find('YouTubePlayer')[0].props.ref.current={time:()=>position,seek:ms=>sought.push(ms),pause(){},play(){plays++;}};v.find('Button').find(n=>text(n.props.children).startsWith('Đặt A')).props.onClick();v.render();position=3500;v.find('Button').find(n=>text(n.props.children).startsWith('Đặt B')).props.onClick();v.render();v.find('StudioPlayerBar')[0].props.setLoop(true);v.render();v.find('Button').find(n=>text(n.props.children)==='Nghe đoạn A–B').props.onClick();v.render();assert.equal(sought.at(-1),1000);v.find('YouTubePlayer')[0].props.onTime(3520,10000);v.render();assert.equal(sought.at(-1),1000);assert.equal(plays,2);v.find('Button').find(n=>text(n.props.children)==='Xóa đoạn').props.onClick();v.render();assert.equal(v.find('StudioPlayerBar')[0].props.loop,false);assert.equal(v.find('StudioPlayerBar')[0].props.canLoop,false);v.dispose();});

test('video shelf fetches one authenticated batch, omits stale/missing/foreign progress and cancels on account change',async()=>{const state=[],effects=[],calls=[];let cursor=0,current;const react={useState(v){const i=cursor++;if(!(i in state))state[i]=v;return[state[i],v=>state[i]=typeof v==='function'?v(state[i]):v];},useEffect(fn,deps){const i=cursor++,old=state[i];if(!old||deps.some((v,j)=>v!==old.deps[j]))effects.push(()=>{old?.cleanup?.();state[i]={deps,cleanup:fn()};});}};const api=load('components/study/use-video-shelf-progress.ts',name=>name==='react'?react:name.endsWith('listening-studio')?core:{listeningRequest:async(p,o)=>{calls.push([p,o]);return{items:[{videoId:'a',positionMs:9000,contentVersion:'v',completed:false},{videoId:'b',positionMs:10,contentVersion:'old',completed:true,contentChanged:true},{videoId:'foreign',positionMs:10,contentVersion:'v',completed:true}]};}});let owner='u';const videos=[{id:'a',contentVersion:'v'},{id:'b',contentVersion:'v'},{id:'c',contentVersion:'v'}];function render(){cursor=0;current=api.useVideoShelfProgress(videos,owner,true,true);while(effects.length)effects.shift()();}render();await settle();render();assert.equal(calls.length,1);assert.equal(calls[0][0],'/me/videos/progress?ids=a%2Cb%2Cc');assert.equal(calls[0][1].private,true);assert.deepEqual(Object.keys(current.values),['a']);const signal=calls[0][1].signal;owner='other';render();assert.equal(signal.aborted,true);assert.equal(Object.keys(current.values).length,0);await settle();render();assert.equal(calls.length,2);for(const s of state)s?.cleanup?.();});


test('sidebar display toggles and player toggles share state with the active stage without fetching transcript again',async()=>{
 const transcript={id:'L',contentVersion:'v',media:{kind:'audio_sentence'},cues:[{id:'a',position:0,textEn:'Actual words',textVi:'Nghĩa thật',words:[{text:'Actual'},{text:'words'}]},{id:'b',position:1,textEn:'Second',words:[{text:'Second'}]}]};
 const v=mount('shadow',async()=>transcript);await settle();v.render();const before=v.calls.filter(([p])=>p.includes('/transcript')).length;
 v.find('TranscriptSidebar')[0].props.setIpa(false);v.find('TranscriptSidebar')[0].props.setTranslation(false);v.render();
 assert.equal(v.find('ActiveCueStage')[0].props.ipa,false);assert.equal(v.find('ActiveCueStage')[0].props.translation,false);assert.equal(v.find('StudioPlayerBar')[0].props.ipa,false);assert.equal(v.find('StudioPlayerBar')[0].props.translation,false);
 v.find('StudioPlayerBar')[0].props.setIpa(true);v.render();assert.equal(v.find('TranscriptSidebar')[0].props.ipa,true);assert.equal(v.calls.filter(([p])=>p.includes('/transcript')).length,before);v.dispose();
});

test('transcript header has both toggles with expansion; word lookup stays separate from sentence seek',()=>{
 const selected=[],looked=[],toggles=[];const react={...React,useRef:v=>({current:v}),useEffect(){}};
 const line=load('components/listening-studio/active-cue-stage.tsx',name=>name.endsWith('listening-studio')?core:name.endsWith('playback-clock')?playbackClock:name==='react'||name==='react/jsx-runtime'?require(name):name.endsWith('listening-recorder')?{ListeningRecorder:stub('ListeningRecorder')}:{Button:stub('Button')});
 const sidebar=load('components/listening-studio/transcript-sidebar.tsx',name=>name==='react'?react:name.endsWith('listening-studio')?core:name.endsWith('active-cue-stage')?line:name.endsWith('listening-video-api')?{videoTime:()=> '0:01'}:name.endsWith('ui/button')?{Button:stub('Button')}:require(name));
 const cue={...cues[0],textEn:'Actual words',textVi:'Nghĩa thật',words:[{text:'Actual',ipa:'/ˈæktʃuəl/'},{text:'words'}]};
 const tree=sidebar.TranscriptSidebar({cues:[cue],content:{a:cue},mode:'shadow',opened:new Set(),index:0,flags:new Set(),flaggedOnly:false,setFlaggedOnly(){},toggleFlag(){},choose:i=>selected.push(i),ipa:true,translation:true,onWord:w=>looked.push(w.text),en:false,expand:false,setExpand:v=>toggles.push(['expand',v]),setIpa:v=>toggles.push(['ipa',v]),setTranslation:v=>toggles.push(['translation',v]),time:1500});
 const header=nodes(tree).find(n=>n.type==='header'),buttons=nodes(header).filter(n=>n.type?.name==='Button');assert.equal(buttons.length,3);for(const b of buttons)b.props.onClick();assert.deepEqual(toggles,[['translation',false],['ipa',false],['expand',true]]);
 const wordComponent=nodes(tree).find(n=>n.type===line.WordLine);assert.equal(wordComponent.props.time,1500);nodes(line.WordLine(wordComponent.props)).find(n=>n.type==='button').props.onClick();assert.deepEqual(looked,['Actual']);assert.equal(selected.length,0);
 const article=nodes(tree).find(n=>n.type==='article');article.props.onClick({target:{closest:()=>({})}});assert.equal(selected.length,0);article.props.onClick({target:{closest:()=>null}});assert.deepEqual(selected,[0]);
});

test('word tiles preserve supplied IPA and timings while filling missing IPA by exact word',async()=>{
 const seen=[];const api=load('components/listening-studio/active-cue-stage.tsx',name=>name.endsWith('listening-studio')?core:name.endsWith('playback-clock')?playbackClock:name==='react'||name==='react/jsx-runtime'?require(name):name.endsWith('listening-recorder')?{ListeningRecorder:stub('ListeningRecorder')}:{Button:stub('Button')});
 await api.loadIpaDictionary();
 const cue={textEn:'Read this.',startMs:1000,endMs:2000,words:[{text:'Read',ipa:'/riːd/',startMs:1000,endMs:1400},{text:'this.',startMs:1400,endMs:2000}]};
 const tree=api.WordLine({cue,ipa:true,time:1600,onWord:w=>seen.push(w)}),buttons=nodes(tree).filter(n=>n.type==='button');assert.equal(buttons[0].props.className.includes('is-speaking'),false);assert.equal(buttons[1].props.className.includes('is-speaking'),true);
 assert.equal(text(buttons[0].props.children[0]),'riːd');
 assert.equal(text(buttons[1].props.children[0]),'ˈðɪs');
 buttons[1].props.onClick();
 assert.equal(seen[0].text,'this.');
 assert.equal(seen[0].startMs,1400);
 assert.equal(cue.words[1].ipa,undefined);
 const sentence='That girl in the red dress is my sister.';
 const line=api.WordLine({cue:{textEn:sentence,words:sentence.split(' ').map(text=>({text,ipa:null}))},ipa:true,onWord(){}});
 assert.equal(nodes(line).filter(n=>n.type==='small'&&text(n).trim()).length,9);
 const hidden=api.WordLine({cue,ipa:false,time:1600,onWord(){}});assert.equal(nodes(hidden).some(n=>n.type==='small'),false);
});

test('video shelf claims Dictation only from actual timed capability plus cue inventory',()=>{
 const {videoPracticeLabel}=load('lib/listening-video-api.ts');const capabilities={timedTranscript:true,dictation:true,shadowing:true};
 assert.equal(videoPracticeLabel({cueCount:48,capabilities},false),'48 câu · Shadowing & Dictation');
 assert.equal(videoPracticeLabel({cueCount:48,capabilities:{...capabilities,dictation:false}},true),'48 cues · Shadowing');
 assert.doesNotMatch(videoPracticeLabel({cueCount:0,capabilities},true),/Dictation|cues/);assert.doesNotMatch(videoPracticeLabel({cueCount:48,capabilities:{...capabilities,timedTranscript:false}},true),/Dictation|cues/);
});

test('player transport and display controls form a shared row and retain native playback callbacks',()=>{
 const calls=[];const api=load('components/listening-studio/studio-player-bar.tsx',name=>name.endsWith('ui/button')?{Button:stub('Button')}:name.endsWith('listening-video-api')?{videoTime:()=> '0:01'}:name.endsWith('playback-clock')?playbackClock:require(name));const props={sentenceControls:true,canLoop:true,time:1000,duration:3000,playing:false,loop:false,autoPause:false,translation:true,ipa:true,speed:1,rates:[.75,1],volume:70,ready:true,previous:()=>calls.push('previous'),next:()=>calls.push('next'),replay:()=>calls.push('replay'),togglePlay:()=>calls.push('play'),setLoop:v=>calls.push(['loop',v]),setAutoPause(){},setTranslation(){},setIpa(){},setSpeed:v=>calls.push(['speed',v]),setVolume(){},seek(){},expand(){},en:true};
 const tree=api.StudioPlayerBar(props),row=nodes(tree).find(n=>n.props.className==='studio-controls-row');assert.equal(React.Children.toArray(row.props.children).length,2);const buttons=nodes(row).filter(n=>n.type?.name==='Button');buttons.find(n=>n.props['aria-label']==='Play').props.onClick();buttons.find(n=>n.props['aria-label']==='Next sentence').props.onClick();assert.deepEqual(calls,['play','next']);nodes(tree).find(n=>n.type==='select').props.onChange({target:{value:'.75'}});assert.deepEqual(calls.at(-1),['speed',.75]);const blocked=api.StudioPlayerBar({...props,ready:false});assert.equal(nodes(blocked).find(n=>n.props['aria-label']==='Play').props.disabled,true);
});

test('a roadmap lesson links back to the roadmap and ordinary audio retains its catalog link',()=>{
 for(const [search,href] of [['from=roadmap','/lo-trinh/'],['','/luyen-nghe/?source=audio']]){
  const v=mount('shadow',undefined,{search});
  assert.equal(v.find('Link').find(link=>link.props.className==='studio-back-link').props.href,href);
  v.dispose();
 }
});

test('sentence arrows remain available after clicking a player button; Space stays native',()=>{
 const v=mount('shadow');
 let prevented=0;
 const target={matches:()=>false,closest:s=>s.includes('button')?{}:null};
 const press=key=>v.listeners.get('keydown')({key,target,preventDefault(){prevented++;}});
 press(' ');assert.equal(prevented,0);
 press('ArrowRight');v.render();
 assert.equal(prevented,1);
 assert.equal(v.dom('audio')[0].props.src,'/real2.mp3');
 v.dispose();
});

test('StudioShell avoids nested main landmark, attaches keydown once, isolates playback clock, and lazy-loads IPA JSON', () => {
 let addCount = 0, removeCount = 0;
 const clock = {};
 const v = mount('shadow', undefined, { clock });
 assert.equal(v.dom('main').length, 0);
 const region = v.dom('div').find(n => n.props.className === 'studio-main');
 assert.ok(region);
 assert.equal(region.props.role, 'region');
 assert.ok(region.props['aria-label']);

 // Verify playback clock updates listeners without forcing StudioShell state writes
 const playerClock = v.find('StudioPlayerBar')[0].props.clock;
 assert.ok(playerClock);
 let clockTicks = 0;
 const unsub = playerClock.subscribe(() => { clockTicks++; });
 playerClock.set(750);
 assert.equal(playerClock.get(), 750);
 assert.equal(clockTicks, 1);
 unsub();

 // Verify active-cue-stage dynamically imports listening-ipa-us.json instead of static top-level import
 const activeStageSrc = fs.readFileSync(path.join(__dirname, '../components/listening-studio/active-cue-stage.tsx'), 'utf8');
 assert.doesNotMatch(activeStageSrc, /^\s*import\s+.+listening-ipa-us\.json/m);
 assert.match(activeStageSrc, /import\(['"]\.\.\/\.\.\/lib\/listening-ipa-us\.json['"]\)/);

 // Verify StudioShell keydown effect attaches once with empty dependency array
 const shellSrc = fs.readFileSync(path.join(__dirname, '../components/listening-studio/studio-shell.tsx'), 'utf8');
 assert.match(shellSrc, /window\.addEventListener\('keydown',\s*onKeyDown\);[\s\S]*?return\s*\(\)\s*=>\s*window\.removeEventListener\('keydown',\s*onKeyDown\);\s*\},\s*\[\]\);/);
 assert.equal(addCount, removeCount);
 v.dispose();
});
