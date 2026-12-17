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
