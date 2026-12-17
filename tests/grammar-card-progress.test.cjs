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
 };return {react,window:{dispatch:type=>events.get(type)?.(),addEventListener:(type,fn)=>events.set(type,fn),removeEventListener:(type,fn)=>{if(events.get(type)===fn)events.delete(type);}},render(fn){cursor=0;const tree=fn();while(pending.length)pending.shift()();return tree;},dispose(){for(const item of slots)item?.cleanup?.();},key(key){events.get('keydown')?.({key,code:key===' '?'Space':key,repeat:false,target:null,preventDefault(){}});}};
}
function nodes(root){if(!root)return [];if(Array.isArray(root))return root.flatMap(nodes);if(!React.isValidElement(root))return [];return [root,...nodes(root.props.children)];}
const byName=(tree,name)=>nodes(tree).filter(n=>n.type?.name===name);
const text=tree=>typeof tree==='string'||typeof tree==='number'?String(tree):Array.isArray(tree)?tree.map(text).join(''):React.isValidElement(tree)?text(tree.props.children):'';


function grammarCards(saved={},options={}) {
 const h=harness(),search=new URLSearchParams(options.query??'book=a1'),stubs={};let progress=saved;
 const stub=name=>stubs[name]??(stubs[name]={[name]:{[name]:function(){return null;}}[name]});
 const lessons=[{id:'one',slug:'lesson-one',position:1,titleVi:'Bài một',titleEn:'Lesson one',patternCount:4},{id:'two',slug:'lesson-two',position:2,titleVi:'Bài hai',patternCount:2},{id:'empty',slug:'empty',position:3,titleVi:'Bài trống',patternCount:0}];
 const api=load('../components/grammar-book.tsx',name=>{
  if(name==='react')return h.react;if(name==='react/jsx-runtime'||name==='lucide-react')return require(name);
  if(name.endsWith('premium-prompt'))return {usePremiumPrompt:()=>options.prompt??(()=>{})};
  if(name==='next/link')return {default:function Link(){return null;}};
  if(name==='next/navigation')return {useSearchParams:()=>search};
  if(name.endsWith('use-content-access'))return {useContentAccess:()=>({locked:id=>options.locked?.includes(id)??false})};
  if(name.endsWith('progress-provider'))return {useProgress:()=>({ready:true,user:options.user})};
  if(name.endsWith('preferences-provider'))return {usePreferences:()=>({preferences:{language:'vi'}})};
  if(name.endsWith('last-viewed-card'))return {readLastTopic:()=>null,rememberLastTopic(){}};
  if(name.endsWith('grammar-progress'))return {...load('../lib/grammar-progress.ts'),readGrammarProgressV2:()=>progress.version===2?progress:load('../lib/grammar-progress.ts').migrateGrammarProgressV1(progress)};
  if(name.endsWith('grammar-lesson'))return {...stub('GrammarLessonView'),readGrammarProgress:()=>progress};
  if(name.endsWith('grammar-api'))return {grammarBookPath:book=>'/books/'+book,grammarLessonPath:(book,lesson)=>'/books/'+book+'/lessons/'+lesson,grammarProgressId:(book,id)=>book+':'+id,toGrammarPattern:()=>({}),loadGrammarLearning(){}};
  if(name.endsWith('use-grammar-resource'))return {useGrammarResource:path=>({data:path?.startsWith('[')?options.status?.[JSON.parse(path)[1]]:path==='/books'?[{slug:'a1',title:'A1',patternCount:6},{slug:'a2',title:'A2',patternCount:6},{slug:'c1',title:'C1–C2',patternCount:6}]:path?.endsWith('/lessons')?lessons:path?.endsWith('/patterns')?[{slug:'p1'}]:undefined})};
  if(name.endsWith('ui-variants'))return {cx:(...values)=>values.filter(Boolean).join(' ')};
  const last=name.split('/').at(-1),nameCase=last.split('-').map(s=>s[0].toUpperCase()+s.slice(1)).join('');return stub(nameCase);
 },{window:h.window});
 let tree;const render=()=>tree=h.render(()=>api.GrammarBook({level:options.level??{slug:'a1',label:'A1'}}));render();render();
 return {render,tree:()=>tree,setSaved(value){progress=value;},navigate(lesson,book='a1'){search.set('book',book);if(lesson)search.set('lesson',lesson);else search.delete('lesson');render();render();},event(type){h.window.dispatch(type);render();},h};
}

test('lesson cards and the book total share deduplicated, integer and in-range saved progress',()=>{
 const v=grammarCards({'a1:one':[0,0,1,2.5,-1,99,'2'],'a1:two':[0,1],'a2:one':[0,1,2,3]});
 const bars=byName(v.tree(),'ProgressBar');assert.equal(bars.length,4);assert.equal(bars[0].props.value,67);
 assert.equal(bars[1].props.value,50);assert.equal(bars[1].props.max,100);assert.equal(bars[2].props.value,100);assert.equal(bars[3].props.value,0);
 assert.ok(text(v.tree()).includes('Đang học · 2/4 mẫu vững'));assert.ok(text(v.tree()).includes('50%'));assert.ok(text(v.tree()).includes('Hoàn thành'));assert.ok(text(v.tree()).includes('100%'));
 assert.ok(text(v.tree()).includes('Chưa có mẫu'));assert.equal(bars[3].props.max,100);
});

test('returning from a lesson reads the new saved progress and book scope does not leak between books',()=>{
 const v=grammarCards();v.navigate('lesson-one');v.setSaved({'a1:one':[0,1,2,3],'a2:one':[0]});v.navigate(null);
 assert.equal(byName(v.tree(),'ProgressBar')[1].props.value,100);assert.equal(byName(v.tree(),'ProgressBar')[0].props.value,67);
 v.navigate(null,'a2');assert.equal(byName(v.tree(),'ProgressBar')[1].props.value,25);assert.equal(byName(v.tree(),'ProgressBar')[0].props.value,17);
});


test('storage and page return refresh cards without manufacturing progress just from visiting a lesson',()=>{
 const v=grammarCards();assert.equal(byName(v.tree(),'ProgressBar')[0].props.value,0);
 v.setSaved({'a1:one':[0]});v.event('storage');assert.equal(byName(v.tree(),'ProgressBar')[1].props.value,25);
 v.setSaved({'a1:one':[0,1,2]});v.event('pageshow');assert.equal(byName(v.tree(),'ProgressBar')[1].props.value,75);
 v.setSaved({'a1:one':[0,1,2,3]});v.event('focus');assert.equal(byName(v.tree(),'ProgressBar')[1].props.value,100);
});

 test('partial rule and examples roll up on cards without claiming mastery',()=>{const v=grammarCards({version:2,lessons:{'a1:one':{0:{ruleRead:true,totalExamples:6,viewedExamples:[0,1,2],hasPractice:true,practiceBestRatio:0,mastered:false}}}});assert.equal(byName(v.tree(),'ProgressBar')[1].props.value,9);assert.equal(byName(v.tree(),'ProgressBar')[0].props.value,6);assert.match(text(v.tree()),/9%/);});

test('C1-C2 direct route defaults to API c1 and keeps the actual book progress namespace',()=>{
 const level={slug:'c1-c2',label:'C1–C2'};
 const v=grammarCards({'c1:one':[0,1],'c1-c2:one':[0,1,2,3],'a2:one':[0]}, {level,query:''});
 assert.equal(byName(v.tree(),'ProgressBar')[1].props.value,50);
 const links=nodes(v.tree()).filter(n=>n.props.href?.includes('lesson=lesson-one'));assert.ok(links.some(n=>n.props.href.startsWith('/ngu-phap/c1-c2/?book=c1&')));
 const explicit=grammarCards({'c1:one':[0,1],'a2:one':[0]}, {level,query:'book=a2'});assert.equal(byName(explicit.tree(),'ProgressBar')[1].props.value,25);v.h.dispose();explicit.h.dispose();
});

test('account switch removes the previous crown and never borrows browser marks on network failure',()=>{
 const opts={user:{id:'A'},status:{A:{lessons:{one:{passed:true,bestPercent:95,weakPatternCount:2}}}}};
 const v=grammarCards({version:2,lessons:{},boss:{'a1:one':{passed:true,total:10,correct:8}}},opts);
 assert.match(text(v.tree()),/♛ Đã vượt · 95%/);assert.match(text(v.tree()),/Còn 2 mẫu/);
 opts.user={id:'B'};v.render();assert.doesNotMatch(text(v.tree()),/♛/);
 opts.user=null;v.render();assert.match(text(v.tree()),/♛ Đã vượt · 80%/);
});

test('locked grammar card asks before navigation and free card remains a regular lesson link',()=>{
 const calls=[];
 const v=grammarCards({}, {locked:['two'],prompt:(source,title,event)=>calls.push([source,title,event])});
 const links=byName(v.tree(),'Link');
 const locked=links.find(l=>l.props.href==='/nang-cap/?from=grammar');
 assert.equal(locked.props['aria-haspopup'],'dialog');
 const click={preventDefault(){}};
 locked.props.onClick(click);
 assert.deepEqual(calls,[['grammar','Bài hai',click]]);
 assert.ok(links.some(l=>l.props.href.includes('lesson-one')&&!l.props['aria-haspopup']));
});
