const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript'),React=require('react');
const root=path.join(__dirname,'..'),plain=x=>JSON.parse(JSON.stringify(x));
function load(file,req=require,globals={},extra=''){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8')+extra,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2023,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:req,AbortController,...globals});return exports;}
function harness(){let cursor=0;const slots=[],pending=[];return {react:{...React,useSyncExternalStore:(_,get)=>get(),useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];},useRef(v){const i=cursor++;return slots[i]??(slots[i]={current:v});},useEffect(fn,deps){const i=cursor++,old=slots[i];if(!old||deps.some((v,j)=>v!==old.deps[j]))pending.push(()=>{old?.cleanup?.();slots[i]={deps,cleanup:fn()};});}},render(fn){cursor=0;const tree=fn();while(pending.length)pending.shift()();return tree;},dispose(){for(const s of slots)s?.cleanup?.();}};}
function nodes(tree){if(Array.isArray(tree))return tree.flatMap(nodes);if(!React.isValidElement(tree))return[];return[tree,...nodes(tree.props.children)];}
const text=x=>typeof x==='string'||typeof x==='number'?String(x):Array.isArray(x)?x.map(text).join(''):React.isValidElement(x)?text(x.props.children):'';
const nav=load('lib/exam-navigation.ts');
const q=(n,part=3,groupId='g')=>({id:'q'+n,questionNumber:n,part,groupId,prompt:'Synthetic fixture '+n,skillTag:'fixture',options:['A','B','C','D'].map(key=>({key,text:key}))});
const stub=name=>({[name]:{[name]:function(props){return React.createElement('div',null,props.children);}}[name]});

test('200-question Part palette counts only selected answers and keeps flags separate',()=>{const sizes=[6,25,39,30,30,16,54],questions=[];let n=1;for(let part=1;part<=7;part++)for(let i=0;i<sizes[part-1];i++)questions.push(q(n++,part));const result=nav.examPartProgress(questions,[{questionId:'q7',selectedKey:null,flagged:true},{questionId:'q8',selectedKey:'C',flagged:false},{questionId:'foreign',selectedKey:'A',flagged:true}]);assert.deepEqual(plain(result.map(r=>r.total)),sizes);assert.equal(result[1].answered,1);assert.equal(result[1].flagged,1);assert.equal(result.reduce((a,r)=>a+r.answered,0),1);});
test('group navigation skips siblings and goes to first question in adjacent group without changing data',()=>{const questions=[q(1,3,'a'),q(2,3,'a'),q(3,3,'a'),q(4,3,'b'),q(5,3,'b'),q(6,3,'b'),q(7,4,'c')];assert.equal(nav.adjacentExamGroup(questions,1,1),3);assert.equal(nav.adjacentExamGroup(questions,5,-1),0);assert.equal(nav.adjacentExamGroup(questions,0,-1),0);assert.equal(nav.adjacentExamGroup(questions,6,1),6);assert.equal(questions[1].id,'q2');});
test('group display orders question numbers while preserving server options and original snapshot',()=>{const group={questions:[q(5),q(3),q(4)]};assert.deepEqual(plain(nav.orderedGroupQuestions(group).map(q=>q.questionNumber)),[3,4,5]);assert.equal(group.questions[0].questionNumber,5);assert.equal(nav.orderedGroupQuestions(group)[0].options[2].key,'C');});
test('catalog state distinguishes missing metadata, never attempted, effective expiry and old-version resume',()=>{assert.equal(nav.examCatalogState({bestEstimatedTotal:null}),'unknown');assert.equal(nav.examCatalogState({bestEstimatedTotal:null,attemptCount:0}),'not-started');assert.equal(nav.examCatalogState({attemptCount:2,latestAttempt:{status:'EXPIRED'}}),'expired');assert.equal(nav.examCatalogState({latestAttempt:{status:'IN_PROGRESS',contentChanged:true}}),'in-progress');assert.equal(nav.examCatalogState({attemptCount:1,bestEstimatedTotal:null}),'attempted');});
test('reading highlights merge overlap and reject out-of-bounds ranges without mutating stored ranges',()=>{const old=[{start:1,end:4}];assert.deepEqual(plain(nav.mergePassageHighlight('abcdefghi',old,{start:3,end:7})),[{start:1,end:7}]);assert.equal(old[0].end,4);assert.equal(nav.mergePassageHighlight('abc',old,{start:-1,end:2}),old);assert.equal(nav.mergePassageHighlight('abc',old,{start:0,end:99}),old);});
test('Part2 blank answers render three compact native radio options with no invented fourth choice',()=>{const h=harness(),{DiagnosticQuestion}=load('components/study/diagnostic-question.tsx',name=>name==='react'?h.react:name.endsWith('ui-variants')?{cx:(...a)=>a.filter(Boolean).join(' ')}:require(name));const tree=h.render(()=>DiagnosticQuestion({question:{...q(7,2),options:['A','B','C'].map(key=>({key,text:''}))},position:7,selected:'B',disabled:false,en:true,onSelect(){}}));const radios=nodes(tree).filter(n=>n.type==='input');assert.deepEqual(radios.map(r=>r.props.value),['A','B','C']);assert.equal(radios[1].props.checked,true);assert.match(nodes(tree).find(n=>n.type==='fieldset').props.className,/grid-cols/);h.dispose();});
test('Part palette switches filters without touching answers and reports accessible flag state',()=>{const h=harness(),chosen=[],{ExamQuestionPalette}=load('components/study/exam-question-palette.tsx',name=>name==='react'?h.react:name.endsWith('exam-navigation')?nav:name.endsWith('/button')?stub('Button'):require(name));const props={questions:[q(1),q(2),q(3)],answers:[{questionId:'q1',selectedKey:'B',flagged:false},{questionId:'q2',selectedKey:null,flagged:true}],index:0,en:true,onNavigate:i=>chosen.push(i)};let tree=h.render(()=>ExamQuestionPalette(props));nodes(tree).find(n=>text(n)==='Flagged').props.onClick();tree=h.render(()=>ExamQuestionPalette(props));const buttons=nodes(tree).filter(n=>n.type?.name==='Button'&&n.props['aria-label']?.startsWith('Question '));assert.equal(buttons.length,1);assert.match(buttons[0].props['aria-label'],/unanswered, flagged/);buttons[0].props.onClick();assert.deepEqual(chosen,[1]);assert.equal(props.answers[0].selectedKey,'B');h.dispose();});
function materialView(autoPlay=true){const h=harness(),audio={plays:0,pauses:0,play(){this.plays++;return Promise.reject(Error('autoplay'));},pause(){this.pauses++;}},api=load('components/study/exam-material.tsx',name=>name==='react'?h.react:name.endsWith('exam-navigation')?nav:name.endsWith('/button')?stub('Button'):require(name));let props={group:{id:'a',part:3,audioUrl:'https://example.test/a.mp3',questions:[]},en:true,autoPlay};let tree;const render=()=>{tree=h.render(()=>api.ExamMaterial(props));const node=nodes(tree).find(n=>n.type==='audio');if(node)node.props.ref.current=audio;return tree;};render();return{h,audio,props,render,tree:()=>tree};}
test('audio simulation rejection gives manual Play fallback, group changes pause previous media, expiry cannot play',async()=>{const v=materialView();v.props.group={...v.props.group,id:'b'};v.render();await Promise.resolve();assert.equal(v.audio.plays,1);assert.match(text(v.render()),/Automatic playback was blocked/);v.props.disabled=true;let tree=v.render();assert.ok(v.audio.pauses>=1);const played=v.audio.plays;nodes(tree).find(n=>n.type==='audio').props.onPlay();assert.equal(v.audio.plays,played);assert.ok(v.audio.pauses>=2);v.h.dispose();});
test('practice mode never invokes play and submitted Listening transcripts are expanded only when supplied',()=>{const v=materialView(false);v.props.group={...v.props.group,id:'b'};v.render();assert.equal(v.audio.plays,0);assert.equal(nodes(v.tree()).some(n=>n.type==='details'),false);v.props.transcript='Synthetic review transcript';const tree=v.render();assert.equal(nodes(tree).find(n=>n.type==='details').props.open,true);v.h.dispose();});
test('group room wires all siblings to distinct question IDs and preserves independent answer mutations',()=>{const h=harness(),mutations=[],questions=[q(32),q(33),q(34)],group={id:'g',part:3,questions,audioUrl:'https://example.test/a.mp3'},attempt={id:'a',testTitle:'Fixture',status:'IN_PROGRESS',expiresAt:'future',serverNow:'now',questions,groups:[group]},state={attempt,answers:[{questionId:'q32',selectedKey:'A',flagged:true,durationMs:20}],result:null};const session={subscribe(){},getState:()=>state,select:a=>mutations.push(a)};const api=load('components/exam-practice.tsx',name=>{if(name==='react')return h.react;if(name==='react/jsx-runtime'||name==='lucide-react')return require(name);if(name.endsWith('exam-navigation'))return nav;if(name.endsWith('use-server-deadline'))return{useServerDeadline:()=>600};if(name==='next/link')return {default:()=>null};if(name==='next/navigation')return{useRouter:()=>({push(){}})};if(name.endsWith('answer-session')||name.endsWith('exam-api')||name.endsWith('auth-modal')||name.endsWith('preferences-provider')||name.endsWith('progress-provider'))return{};return stub(name.split('/').at(-1).split('-').map(s=>s[0].toUpperCase()+s.slice(1)).join(''));},{requestAnimationFrame:fn=>fn(),document:{getElementById:()=>null}},'\nexport { ExamRoom };');const tree=h.render(()=>api.ExamRoom({session,en:true,reload(){}}));const room=tree.props;
assert.deepEqual(plain(room.groups[0].questions.map(item=>item.number)),['32','33','34']);
assert.equal(room.a.answers['32'],'A');
assert.deepEqual(plain(room.a.flags),['32']);
room.onAnswer('33','C',false,5);
room.onAnswer('32','B',true,10);
room.onAnswer('32',null,true,0);
assert.equal(mutations[2].selectedKey,null);
assert.equal(mutations[2].flagged,true);
assert.equal(mutations[0].questionId,'q33');assert.equal(mutations[0].durationMs,5);assert.equal(mutations[1].questionId,'q32');assert.equal(mutations[1].flagged,true);assert.equal(mutations[1].durationMs,30);h.dispose();});

test('200-question CAS session retains later group edits while an older save is pending and submits only after all saves',async()=>{
 const {createAnswerSession}=load('lib/answer-session.ts');const questions=Array.from({length:200},(_,i)=>q(i+1)),initial={id:'a',revision:0,questions,answers:[]};let resolveFirst,revision=0;const writes=[],server=new Map();
 const session=createAnswerSession(initial,{save:async(id,input)=>{writes.push(plain(input));if(writes.length===1)await new Promise(resolve=>resolveFirst=resolve);assert.equal(input.expectedRevision,revision);for(const answer of input.answers)server.set(answer.questionId,answer);return {...initial,revision:++revision,answers:[...server.values()]};},submit:async(id,input)=>{assert.equal(server.size,200);assert.equal(input.expectedRevision,revision);assert.equal(input.answers.length,0);return {status:'SUBMITTED'};}},()=>String(writes.length));
 session.select({questionId:'q1',selectedKey:'A',flagged:true});for(let i=2;i<=200;i++)session.select({questionId:'q'+i,selectedKey:'B',flagged:false});session.select({questionId:'q1',selectedKey:'C',flagged:true});resolveFirst();await session.save();assert.equal(session.getState().answers.length,200);assert.equal(server.get('q1').selectedKey,'C');assert.equal(server.get('q1').flagged,true);assert.ok(writes.every(write=>write.answers.length<=200));await session.submit(false);assert.equal(session.getState().result.status,'SUBMITTED');session.dispose();
});


test('continuous Listening uses one player only when every selected Listening group shares its track',()=>{
 const groups=[{id:'a',part:1,audioUrl:'https://example.test/full.mp3'},{id:'b',part:3,audioUrl:'https://example.test/full.mp3'},{id:'c',part:5,audioUrl:null}];
 assert.equal(nav.sharedListeningAudio(groups),'https://example.test/full.mp3');
 assert.equal(nav.sharedListeningAudio(groups.map(g=>g.id==='b'?{...g,audioUrl:'https://example.test/clip.mp3'}:g)),null);
 assert.equal(nav.sharedListeningAudio(groups.map(g=>g.id==='b'?{...g,audioUrl:null}:g)),null);
 assert.equal(nav.sharedListeningAudio([groups[0]]),null);
 assert.equal(nav.sharedListeningAudio([groups[2]]),null);
});
test('shared Listening pauses on deadline and unmount, and refuses playback while disabled',()=>{
 const h=harness(),player={pauses:0,pause(){this.pauses++;}};
 const api=load('components/study/shared-exam-audio.tsx',name=>name==='react'?h.react:require(name));
 const props={url:'https://example.test/full.mp3',en:true,disabled:false};
 let tree=h.render(()=>api.SharedExamAudio(props));
 nodes(tree).find(n=>n.type==='audio').props.ref.current=player;
 tree=h.render(()=>api.SharedExamAudio({...props,disabled:true}));
 assert.equal(player.pauses,1);
 nodes(tree).find(n=>n.type==='audio').props.onPlay();assert.equal(player.pauses,2);
 h.dispose();
});

test('Listening shows all selected Parts together and filters keep original question positions',()=>{
 const h=harness(), chosen=[];
 const {ExamQuestionPalette}=load('components/study/exam-question-palette.tsx',name=>name==='react'?h.react:name.endsWith('exam-navigation')?nav:name.endsWith('/button')?stub('Button'):require(name));
 const questions=Array.from({length:100},(_,i)=>q(i+1,i<6?1:i<31?2:i<70?3:4));
 const props={questions,answers:[{questionId:'q2',selectedKey:'B',flagged:true},{questionId:'q91',selectedKey:null,flagged:true}],index:0,en:true,onNavigate:i=>chosen.push(i)};
 const render=()=>nodes(h.render(()=>ExamQuestionPalette(props)));
 const numbers=tree=>tree.filter(n=>n.type?.name==='Button'&&n.props['aria-label']?.startsWith('Question '));
 let tree=render();
 assert.equal(numbers(tree).length,100);
 assert.deepEqual(tree.filter(n=>n.type==='section').map(n=>n.props['aria-label']),['Part 1','Part 2','Part 3','Part 4']);
 numbers(tree)[99].props.onClick();
 tree.find(n=>text(n)==='Flagged').props.onClick();
 tree=render();
 assert.equal(numbers(tree).length,2);
 numbers(tree)[1].props.onClick();
 assert.deepEqual(chosen,[99,90]);
 tree.find(n=>text(n)==='Unanswered').props.onClick();
 assert.equal(numbers(render()).length,99);
 h.dispose();
});

test('Sample exam setup puts "Làm theo Part" before Full Test, clears parts on click, and activates on manual toggle',()=>{
 const h=harness(),storage={getItem:()=>'[]',setItem(){}};
 const api=load('components/sample-exam.tsx',name=>{
  if(name==='react')return h.react;
  if(name==='react/jsx-runtime'||name==='lucide-react')return require(name);
  if(name.endsWith('focus-room'))return{FocusRoom:()=>null,names:['P1','P2','P3','P4','P5','P6','P7']};
  if(name.endsWith('sample-stats'))return{sampleTotals:async()=>({})};
  if(name.endsWith('progress-provider'))return{useProgress:()=>({user:null})};
  if(name.endsWith('exam-discussion'))return{ExamDiscussion:()=>null};
  if(name.endsWith('dropdown-select'))return stub('DropdownSelect');
  if(name.endsWith('/button'))return stub('Button');
  return require(name);
 },{localStorage:storage,requestAnimationFrame:fn=>fn()});
 const paper={title:'Sample TOEIC Test 2',totalQuestions:200,audio:'',parts:[6,25,39,30,30,16,54].map((count,i)=>({part:i+1,count,groups:[]}))};
 const render=()=>nodes(h.render(()=>api.ExamSession({en:false,test:paper,title:paper.title,id:2,start:0})));
 let tree=render();
 assert.equal(tree.find(n=>n.type?.name==='ExamDiscussion').props.paper,2);
 const modeButtons=t=>t.filter(n=>n.type?.name==='Button'&&typeof n.props.pressed==='boolean');
 const picker=t=>t.find(n=>n.type?.name==='DropdownSelect');
 const startButton=t=>t.find(n=>n.type?.name==='Button'&&text(n).includes('Bắt đầu'));
 assert.deepEqual(modeButtons(tree).map(b=>text(b)),['Làm theo Part','Full Test','Listening','Reading']);
 assert.equal(modeButtons(tree)[1].props.pressed,true);
 assert.equal(picker(tree).props.value,'120');
 assert.ok(tree.filter(n=>n.type==='input').every(i=>i.props.disabled===true&&i.props.className.includes('grayscale')));
 tree.filter(n=>n.type==='input')[0].props.onChange();
 tree=render();
 assert.equal(modeButtons(tree)[1].props.pressed,true);
 assert.equal(tree.filter(n=>n.type==='input'&&n.props.checked).length,7);

 modeButtons(tree)[0].props.onClick();
 tree=render();
 assert.equal(modeButtons(tree)[0].props.pressed,true);
 assert.ok(tree.filter(n=>n.type==='input').every(i=>!i.props.disabled&&!i.props.className.includes('grayscale')));
 assert.equal(tree.filter(n=>n.type==='input'&&n.props.checked).length,0);
 assert.equal(picker(tree).props.value,'0');
 assert.equal(startButton(tree).props.disabled,true);

 picker(tree).props.onChange('30');
 tree=render();
 tree.filter(n=>n.type==='input')[4].props.onChange();
 tree=render();
 assert.equal(modeButtons(tree)[0].props.pressed,true);
 assert.equal(tree.filter(n=>n.type==='input'&&n.props.checked).length,1);
 assert.equal(picker(tree).props.value,'30');

 modeButtons(tree)[2].props.onClick();
 tree=render();
 assert.equal(modeButtons(tree)[2].props.pressed,true);
 assert.equal(tree.filter(n=>n.type==='input'&&n.props.checked).length,4);
 assert.equal(picker(tree).props.value,'45');

 tree.filter(n=>n.type==='input')[0].props.onChange();
 tree=render();
 assert.equal(modeButtons(tree)[0].props.pressed,true);
 assert.equal(tree.filter(n=>n.type==='input'&&n.props.checked).length,3);
 assert.equal(picker(tree).props.value,'0');
 h.dispose();
});

test('Server exam setup puts "Làm theo Part" before Full Test, clears parts on click, and keeps valid duration',async()=>{
 const h=harness();
 const setup={slug:'ets-1',title:'ETS Test 1',durationMinutes:120,questionCount:200,locked:false,totalAttemptCount:12,parts:[6,25,39,30,30,16,54].map((questionCount,i)=>({part:i+1,questionCount})),currentAttempt:null};
 const api=load('components/server-exam-setup.tsx',name=>{
  if(name==='react')return h.react;
  if(name==='react/jsx-runtime'||name==='lucide-react')return require(name);
  if(name==='next/link')return{default:props=>React.createElement('a',props,props.children)};
  if(name==='next/navigation')return{useRouter:()=>({push(){}})};
  if(name.endsWith('premium-prompt'))return{usePremiumPrompt:()=>()=>{}};
  if(name.endsWith('exam-api'))return{loadExamSetup:async()=>setup,startExam:async()=>({id:'a1'})};
  if(name.endsWith('grammar-studio-api'))return{reviewId:()=>'rid'};
  if(name.endsWith('dropdown-select'))return stub('DropdownSelect');
  if(name.endsWith('loading-skeleton'))return{PanelSkeleton:()=>null};
  if(name.endsWith('exam-discussion'))return stub('ExamDiscussion');
  if(name.endsWith('/button'))return stub('Button');
  return require(name);
 });
 const render=()=>nodes(h.render(()=>api.ServerExamSetup({slug:'ets-1',en:false})));
 render();
 await Promise.resolve();
 let tree=render();
 assert.equal(tree.find(n=>n.type?.name==='ExamDiscussion').props.paper,'ets-1');
 const modeButtons=t=>t.filter(n=>n.type?.name==='Button'&&typeof n.props.pressed==='boolean');
 const picker=t=>t.find(n=>n.type?.name==='DropdownSelect');
 const startButton=t=>t.find(n=>n.type?.name==='Button'&&text(n).includes('Bắt đầu'));
 assert.deepEqual(modeButtons(tree).map(b=>text(b)),['Làm theo Part','Full Test','Listening','Reading']);
 assert.equal(modeButtons(tree)[1].props.pressed,true);
 assert.equal(picker(tree).props.value,'120');
 assert.ok(tree.filter(n=>n.type==='input').every(i=>i.props.disabled===true&&i.props.className.includes('grayscale')));
 tree.filter(n=>n.type==='input')[0].props.onChange();
 tree=render();
 assert.equal(modeButtons(tree)[1].props.pressed,true);
 assert.equal(tree.filter(n=>n.type==='input'&&n.props.checked).length,7);

 modeButtons(tree)[0].props.onClick();
 tree=render();
 assert.equal(modeButtons(tree)[0].props.pressed,true);
 assert.ok(tree.filter(n=>n.type==='input').every(i=>!i.props.disabled&&!i.props.className.includes('grayscale')));
 assert.equal(tree.filter(n=>n.type==='input'&&n.props.checked).length,0);
 assert.equal(picker(tree).props.value,'120');
 assert.equal(startButton(tree).props.disabled,true);

 modeButtons(tree)[3].props.onClick();
 tree=render();
 assert.equal(modeButtons(tree)[3].props.pressed,true);
 assert.equal(tree.filter(n=>n.type==='input'&&n.props.checked).length,3);
 assert.equal(picker(tree).props.value,'75');

 tree.filter(n=>n.type==='input')[4].props.onChange();
 tree=render();
 assert.equal(modeButtons(tree)[0].props.pressed,true);
 assert.equal(tree.filter(n=>n.type==='input'&&n.props.checked).length,2);
 h.dispose();
});

test('Sample exam uses per-group clips only in "Làm theo Part" mode and shared track for Full Test & Listening',()=>{
 const h=harness(),storage={getItem:()=>'[]',setItem(){}};
 const api=load('components/sample-exam.tsx',name=>{
  if(name==='react')return h.react;
  if(name==='react/jsx-runtime'||name==='lucide-react')return require(name);
  if(name.endsWith('focus-room'))return{...stub('FocusRoom'),names:['P1','P2','P3','P4','P5','P6','P7']};
  if(name.endsWith('sample-stats'))return{sampleTotals:async()=>({})};
  if(name.endsWith('progress-provider'))return{useProgress:()=>({user:null})};
  if(name.endsWith('exam-discussion'))return{ExamDiscussion:()=>null};
  if(name.endsWith('dropdown-select'))return stub('DropdownSelect');
  if(name.endsWith('/button'))return stub('Button');
  return require(name);
 },{localStorage:storage,requestAnimationFrame:fn=>fn(),setInterval:()=>1,clearInterval(){}});
 const paper={title:'Sample TOEIC Test 1',totalQuestions:200,audio:'https://example.test/full.mp3',parts:[1,2,3,4,5,6,7].map(part=>({part,count:1,groups:[{groupId:part,passage:'',audio:part<=4?[`/toeic-samples/audio/1/p${part}.mp3`]:[],images:[],questions:[{questionId:'q'+part,correctAnswer:'A',number:String(part),text:'',choices:['A.','B.','C.','D.']}]}]}))};
 const render=()=>nodes(h.render(()=>api.ExamSession({en:false,test:paper,title:paper.title,id:1,start:0})));
 const modeButtons=t=>t.filter(n=>n.type?.name==='Button'&&typeof n.props.pressed==='boolean');
 const startButton=t=>t.find(n=>n.type?.name==='Button'&&(text(n).includes('Bắt đầu')||text(n).includes('Làm bài mới')));
 const room=t=>t.find(n=>n.type?.name==='FocusRoom').props;

 // Full Test -> shared audio track
 let tree=render();
 startButton(tree).props.onClick();
 tree=render();
 assert.equal(room(tree).audio,'https://example.test/full.mp3');
 room(tree).exit();
 tree=render();

 // Listening -> shared audio track
 modeButtons(tree)[2].props.onClick();
 tree=render();
 startButton(tree).props.onClick();
 tree=render();
 assert.equal(room(tree).audio,'https://example.test/full.mp3');
 room(tree).exit();
 tree=render();

 // Làm theo Part -> empty shared audio, per-group clip populated
 modeButtons(tree)[0].props.onClick();
 tree=render();
 tree.filter(n=>n.type==='input')[0].props.onChange();
 tree=render();
 startButton(tree).props.onClick();
 tree=render();
 assert.equal(room(tree).audio,'');
 assert.equal(room(tree).groups[0].clip,'/toeic-samples/audio/1/p1.mp3');
 h.dispose();
});

test('Server exam setup sends active mode in startExam options',async()=>{
 const h=harness(),started=[];
 const setup={slug:'ets-1',title:'ETS Test 1',durationMinutes:120,questionCount:200,locked:false,totalAttemptCount:0,parts:[1,2,3,4,5,6,7].map(part=>({part,questionCount:10})),currentAttempt:null};
 const api=load('components/server-exam-setup.tsx',name=>{
  if(name==='react')return h.react;
  if(name==='react/jsx-runtime'||name==='lucide-react')return require(name);
  if(name==='next/link')return{default:props=>React.createElement('a',props,props.children)};
  if(name==='next/navigation')return{useRouter:()=>({push(){}})};
  if(name.endsWith('premium-prompt'))return{usePremiumPrompt:()=>()=>{}};
  if(name.endsWith('exam-api'))return{loadExamSetup:async()=>setup,startExam:async(slug,id,signal,opts)=>{started.push(opts);return{id:'a1'};}};
  if(name.endsWith('grammar-studio-api'))return{reviewId:()=>'rid'};
  if(name.endsWith('dropdown-select'))return stub('DropdownSelect');
  if(name.endsWith('loading-skeleton'))return{PanelSkeleton:()=>null};
  if(name.endsWith('exam-discussion'))return stub('ExamDiscussion');
  if(name.endsWith('/button'))return stub('Button');
  return require(name);
 });
 const render=()=>nodes(h.render(()=>api.ServerExamSetup({slug:'ets-1',en:false})));
 render();
 await Promise.resolve();
 let tree=render();
 assert.equal(tree.find(n=>n.type?.name==='ExamDiscussion').props.paper,'ets-1');
 const modeButtons=t=>t.filter(n=>n.type?.name==='Button'&&typeof n.props.pressed==='boolean');
 const startButton=t=>t.find(n=>n.type?.name==='Button'&&text(n).includes('Bắt đầu'));
 modeButtons(tree)[0].props.onClick();
 tree=render();
 tree.filter(n=>n.type==='input')[0].props.onChange();
 tree=render();
 await startButton(tree).props.onClick();
 assert.deepEqual(plain(started[0]),{parts:[1],durationMinutes:120,mode:'parts',newAttempt:true});
 h.dispose();
});


function discussionHarness(pages) {
 const h=harness(),requests=[];
 const api=load('components/exam-discussion.tsx',name=>{
  if(name==='react')return {...h.react,useId:()=> 'discussion-id'};
  if(name==='react/jsx-runtime'||name==='lucide-react')return require(name);
  if(name==='react-textarea-autosize')return{default:()=>null};
  if(name.endsWith('assessment-api'))return{assessmentRequest:async url=>{requests.push(url);return pages.shift();}};
  if(name.endsWith('/button'))return stub('Button');
  return {};
 },{URLSearchParams,window:{getComputedStyle:()=>({lineHeight:'24px'})},ResizeObserver:class{observe(){}disconnect(){}}},'\nexport { Thread, CommentBody };');
 return {h,api,requests};
}
const discussionComment=(id,extra={})=>({id,name:'Learner '+id,body:'Comment '+id,createdAt:'2026-12-19T00:00:00Z',replies:0,...extra});
test('discussion shows three comments, reveals cached comments, paginates, and collapses without losing data',async()=>{
 const v=discussionHarness([{items:Array.from({length:7},(_,i)=>discussionComment(20-i)),more:true},{items:[discussionComment(13),discussionComment(12)],more:false}]);
 const render=()=>v.h.render(()=>v.api.Thread({paper:'test-one',en:false}));
 const entries=tree=>nodes(tree).filter(n=>n.type==='li');
 const action=(tree,label)=>nodes(tree).find(n=>(n.type==='button'||n.type?.name==='Button')&&text(n)===label);
 render();await Promise.resolve();let tree=render();
 assert.equal(entries(tree).length,3);
 assert.equal(v.requests[0],'/api/exams/test-one/comments?');
 action(tree,'Xem thêm bình luận').props.onClick();tree=render();assert.equal(entries(tree).length,6);assert.equal(v.requests.length,1);
 action(tree,'Xem thêm bình luận').props.onClick();tree=render();assert.equal(entries(tree).length,7);
 action(tree,'Xem thêm bình luận').props.onClick();render();await Promise.resolve();tree=render();
 assert.match(v.requests[1],/before=14/);assert.equal(entries(tree).length,9);
 action(tree,'Thu gọn').props.onClick();tree=render();assert.equal(entries(tree).length,3);
 action(tree,'Xem thêm bình luận').props.onClick();tree=render();assert.equal(entries(tree).length,6);assert.equal(v.requests.length,2);
 v.h.dispose();
});
test('reply threads stay collapsed initially and nested replies keep a single indent',async()=>{
 const v=discussionHarness([{items:[discussionComment(1,{replies:2})],more:false}]);
 const render=()=>v.h.render(()=>v.api.Thread({paper:1,en:false,parent:discussionComment(10),root:discussionComment(9)}));
 render();await Promise.resolve();let tree=render();
 const children=()=>nodes(tree).filter(n=>n.type===v.api.Thread);
 assert.equal(children().length,0);
 nodes(tree).find(n=>n.type==='button'&&text(n)==='Xem 2 trả lời').props.onClick();tree=render();
 const child=children()[0];assert.equal(child.props.root.id,9);assert.equal(child.props.parent.id,1);
 const wrapper=nodes(tree).find(n=>n.props.children===child);assert.equal(wrapper.props.className,'mt-3');
 nodes(tree).find(n=>n.type==='button'&&text(n)==='Ẩn trả lời').props.onClick();tree=render();assert.equal(children().length,0);
 v.h.dispose();
});
test('long comment has four-line preview, expands in place and keeps reply mention visible',()=>{
 const v=discussionHarness([]),comment=discussionComment(1,{replyToName:'Tom'});
 const render=()=>v.h.render(()=>v.api.CommentBody({comment,en:false}));
 let tree=render();let paragraph=nodes(tree).find(n=>n.type==='p');
 paragraph.props.ref.current={scrollHeight:160};
 // Rerun the measurement effect with new body text after mounting the paragraph ref.
 comment.body+=' extended';tree=render();tree=render();
 assert.match(nodes(tree).find(n=>n.type==='p').props.className,/line-clamp-4/);
 assert.match(text(tree),/@Tom/);
 nodes(tree).find(n=>n.type==='button'&&text(n)==='Đọc tiếp').props.onClick();tree=render();
 assert.doesNotMatch(nodes(tree).find(n=>n.type==='p').props.className,/line-clamp/);
 assert.equal(nodes(tree).find(n=>n.type==='button').props['aria-expanded'],true);
 nodes(tree).find(n=>n.type==='button'&&text(n)==='Thu gọn').props.onClick();tree=render();
 assert.match(nodes(tree).find(n=>n.type==='p').props.className,/line-clamp-4/);
 v.h.dispose();
});
