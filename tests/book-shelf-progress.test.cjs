const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript'),React=require('react');
function load(file,requireFn=require,extra={}){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:requireFn,AbortController,queueMicrotask,...extra});return exports;}
const core=load('../lib/book-progress.ts'),grammar=load('../lib/grammar-progress.ts'),copy=load('../lib/interface-copy.ts'),plain=x=>JSON.parse(JSON.stringify(x));
const present=(known,total)=>core.bookProgressPresentation(core.formatBookProgress(known,total));
test('book progress distinguishes untouched, sub-one-percent, capped incomplete and actually complete books',()=>{
 assert.equal(present(0,910).state,'idle');assert.equal(present(0,910).arcPercent,0);
 for(const [known,total]of [[3,910],[7,1562]]){const p=present(known,total);assert.equal(p.label,String(known));assert.equal(p.arcPercent,12);assert.equal(p.state,'spark');}
 assert.equal(present(128,910).label,'14%');assert.equal(present(909,910).label,'99%');assert.equal(present(1555,1562).label,'99%');assert.equal(present(910,910).state,'complete');assert.equal(present(910,910).arcPercent,100);
 for(const values of [[0,0],[-1,10],[1,NaN],[Infinity,10]])assert.equal(core.formatBookProgress(...values),undefined);
 assert.equal(core.bookProgressPresentation({percent:100,completed:false,started:true}).label,'99%');assert.equal(core.bookProgressPresentation({percent:0,started:true}).label,'<1%');assert.equal(core.bookProgressPresentation({percent:NaN}),undefined);
});
const books=Array.from({length:10},(_,i)=>({id:'book'+i,slug:(i<5?'toeic-':'ielts-')+['a1','a2','b1','b2','c1'][i%5],level:['A1','A2','B1','B2','C1'][i%5],title:'Book '+i,wordCount:1562,topicCount:17}));
const collections=[{id:'toeic',code:'TOEIC',books:books.slice(0,5)},{id:'ielts',code:'IELTS',books:books.slice(5)}];
const rows=(known=0)=>books.map(b=>({bookId:b.id,bookSlug:b.slug,wordCount:b.wordCount,knownCount:known,flaggedCount:0,topicCount:b.topicCount,completedTopicCount:0}));
test('vocabulary helper refuses missing, mismatched or malformed aggregate snapshots rather than inventing zero',()=>{
 const b=books[0],r=rows(7)[0];assert.equal(core.computeVocabularyBookProgress(b,r).started,true);
 for(const source of [undefined,{...r,bookId:'other'},{...r,bookSlug:'other'},{...r,wordCount:910},{...r,knownCount:-1},{...r,knownCount:1.5},{...r,knownCount:1563},{...r,flaggedCount:1563},{...r,topicCount:18},{...r,completedTopicCount:18}])assert.equal(core.computeVocabularyBookProgress(b,source),undefined);
});
test('grammar shelf uses only live lesson bounds and matches the book total without prefix-only stale mastery',()=>{
 const lessons=[{id:'l1',patternCount:4},{id:'l2',patternCount:1}],progress={version:2,lessons:{'a1:l1':{0:{ruleRead:true,totalExamples:6,viewedExamples:[0,1,2],hasPractice:true},99:{mastered:true}},'a1:removed':{0:{mastered:true}},'a2:l1':{0:{mastered:true}}}};
 const value=grammar.computeShelfGrammarBookProgress(progress,'a1',5,lessons);assert.equal(value.percent,7);assert.equal(value.rawPercent,7);assert.equal(value.masteredCount,0);assert.equal(value.started,true);assert.deepEqual(plain(value),plain(grammar.computeBookProgress(progress,'a1',lessons)));
 for(const meta of [undefined,[],[{id:'l1',patternCount:5},{id:'l1',patternCount:0}],[{id:'l1',patternCount:-1}]])assert.equal(grammar.computeShelfGrammarBookProgress(progress,'a1',5,meta),undefined);
 assert.equal(grammar.computeShelfGrammarBookProgress(progress,'a1',0,[]),undefined);
});
test('large grammar books show sub-one-percent work and cannot round incomplete mastery to 100',()=>{
 const lessons=[{id:'lesson',patternCount:1000}],records={};for(let i=0;i<999;i++)records[i]={mastered:true};records[999]={mastered:false,ruleRead:true,totalExamples:0,hasPractice:false,practiceKnown:true,masterySuppressed:true};
 const p={version:2,lessons:{'a1:lesson':records}},value=grammar.computeShelfGrammarBookProgress(p,'a1',1000,lessons);assert.equal(value.percent,99);assert.equal(value.completed,false);assert.equal(core.bookProgressPresentation({percent:value.rawPercent,started:value.started,completed:value.completed}).label,'99%');
 const small=grammar.computeShelfGrammarBookProgress({version:2,lessons:{'a1:lesson':{0:{ruleRead:true,hasPractice:true,totalExamples:6}}}},'a1',1000,lessons);assert.equal(core.bookProgressPresentation({percent:small.rawPercent,started:small.started}).label,'<1%');
});
function harness(){const slots=[],effects=[],events=new Map();let cursor=0;const react={...React,useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];},useRef(value){const i=cursor++;return slots[i]??(slots[i]={current:value});},useMemo(fn,deps){const i=cursor++,old=slots[i];if(!old||deps.some((v,j)=>v!==old.deps[j]))slots[i]={value:fn(),deps};return slots[i].value;},useCallback(fn,deps){return react.useMemo(()=>fn,deps);},useEffect(fn,deps){const i=cursor++,old=slots[i];if(!old||!deps||deps.some((v,j)=>v!==old.deps?.[j]))effects.push(()=>{old?.cleanup?.();slots[i]={deps,cleanup:fn()};});}};
 const addEventListener=(type,fn)=>{if(!events.has(type))events.set(type,new Set());events.get(type).add(fn);},removeEventListener=(type,fn)=>events.get(type)?.delete(fn),document={visibilityState:'visible',addEventListener,removeEventListener};return{react,document,window:{addEventListener,removeEventListener},event(type){for(const f of events.get(type)??[])f();},render(fn){cursor=0;const tree=fn();while(effects.length)effects.shift()();return tree;},dispose(){for(const s of slots)s?.cleanup?.();}};
}
function nodes(root){if(!root)return[];if(Array.isArray(root))return root.flatMap(nodes);if(!React.isValidElement(root))return[];return[root,...nodes(root.props.children)];}
const byName=(tree,name)=>nodes(tree).filter(n=>n.type?.name===name);
const settle=()=>new Promise(done=>setImmediate(done));
function shelf({user={id:'u1'},ready=true}={}){
 const h=harness(),requests=[];let identity=user,isReady=ready,tree;
 const resource=load('../components/use-api-resource.ts',name=>name==='react'?h.react:{vocabularyRequest:(path,options)=>new Promise((resolve,reject)=>requests.push({path,options,resolve,reject}))});
 const stubs={};const stub=n=>stubs[n]??(stubs[n]={[n]:{[n]:function(){return null;}}[n]});
 const api=load('../components/vocabulary-shelf.tsx',name=>{if(name==='react')return h.react;if(name==='react/jsx-runtime')return require(name);if(name.endsWith('book-progress'))return core;if(name.endsWith('vocabulary-progress-events'))return{vocabularyProgressChangedEvent:'changed'};if(name.endsWith('progress-provider'))return{useProgress:()=>({user:identity,ready:isReady})};if(name.endsWith('preferences-provider'))return{usePreferences:()=>({ui:(key,values)=>copy.interfaceText('vi',key,values)})};if(name.endsWith('use-api-resource'))return resource;if(name.endsWith('vocabulary-api'))return{bookRoute:s=>s.replace('toeic-','')};const n=name.split('/').at(-1).split('-').map(s=>s[0].toUpperCase()+s.slice(1)).join('');return stub(n);},{window:h.window,document:h.document});
 const render=()=>{for(let i=0;i<3;i++)tree=h.render(()=>api.VocabularyShelf({}));return tree;};render();
 const allBooks=()=>byName(tree,'StudyBookGrid').flatMap(n=>n.props.books);
 return{h,requests,render,allBooks,tree:()=>tree,privateCalls:()=>requests.filter(r=>r.path==='/me/books/progress'),async publicReady(){requests.find(r=>r.path==='/collections').resolve(collections);await settle();render();},setUser(value){identity=value;render();},setReady(value){isReady=value;render();}};
}
test('ten vocabulary books use one public request plus one authenticated aggregate and do not wait for progress',async()=>{
 const v=shelf();assert.deepEqual(v.requests.map(r=>r.path),['/collections','/me/books/progress']);assert.equal(v.privateCalls()[0].options.private,true);await v.publicReady();assert.equal(v.allBooks().length,10);assert.ok(v.allBooks().every(b=>b.progress.loading));v.privateCalls()[0].resolve(rows(7));await settle();v.render();assert.equal(v.privateCalls().length,1);assert.equal(core.bookProgressPresentation(v.allBooks()[0].progress).label,'7');assert.match(v.allBooks()[0].progress.detailLabel,/7\/1562/);v.h.dispose();
});
test('guest and unresolved auth never fabricate an account zero; progress errors leave every book usable',async()=>{
 const guest=shelf({user:null});await guest.publicReady();assert.equal(guest.privateCalls().length,0);assert.ok(guest.allBooks().every(b=>b.progress===undefined));guest.h.dispose();
 const auth=shelf({user:null,ready:false});await auth.publicReady();assert.ok(auth.allBooks().every(b=>b.progress.loading));auth.setReady(true);assert.ok(auth.allBooks().every(b=>b.progress===undefined));auth.h.dispose();
 const failed=shelf();await failed.publicReady();failed.privateCalls()[0].reject(Error('HTTP 500'));await settle();failed.render();assert.equal(failed.allBooks().length,10);assert.ok(failed.allBooks().every(b=>b.progress===undefined));failed.h.dispose();
});
test('switching users cancels and hides the old result immediately, including late responses and logout',async()=>{
 const v=shelf();await v.publicReady();const first=v.privateCalls()[0];v.setUser({id:'u2'});assert.equal(first.options.signal.aborted,true);assert.ok(v.allBooks().every(b=>b.progress.loading));first.resolve(rows(1562));await settle();v.render();assert.ok(v.allBooks().every(b=>b.progress.loading));const second=v.privateCalls()[1];second.resolve(rows(0));await settle();v.render();assert.equal(core.bookProgressPresentation(v.allBooks()[0].progress).label,'0%');v.setUser(null);assert.ok(v.allBooks().every(b=>b.progress===undefined));v.h.dispose();
});
test('return and change events coalesce into one refresh; hidden tabs wait until visible and cleanup cancels queued work',async()=>{
 const v=shelf();await v.publicReady();v.privateCalls()[0].resolve(rows(0));await settle();v.render();v.h.event('changed');v.h.event('pageshow');v.h.event('focus');v.h.event('changed');await settle();v.render();assert.equal(v.privateCalls().length,2);v.privateCalls()[1].resolve(rows(128));await settle();v.render();assert.equal(core.bookProgressPresentation(v.allBooks()[0].progress).label,'8%');v.h.document.visibilityState='hidden';v.h.event('visibilitychange');v.h.event('changed');await settle();v.render();assert.equal(v.privateCalls().length,2);v.h.document.visibilityState='visible';v.h.event('visibilitychange');await settle();v.render();assert.equal(v.privateCalls().length,3);v.h.event('pageshow');v.h.dispose();await settle();assert.equal(v.privateCalls().length,3);assert.equal(v.requests.filter(r=>r.path==='/collections').length,1);
});
test('the ring is noninteractive and includes one accessible description, with loading distinct from a real zero',()=>{
 const {renderToStaticMarkup}=require('react-dom/server'),{BookProgressRing}=load('../components/ui/book-progress-ring.tsx',name=>name.endsWith('book-progress')?core:require(name));
 const render=p=>renderToStaticMarkup(React.createElement(BookProgressRing,{progress:p}));const html=render({...core.formatBookProgress(3,910),detailLabel:'3 of 910 known'});assert.match(html,/width="44" height="44"/);assert.match(html,/>3</);assert.doesNotMatch(html,/stroke-dasharray="3 3"/);assert.match(html,/aria-hidden="true"/);assert.match(html,/<circle class="book-progress-shadow" cx="22" cy="23.5" r="18"/);assert.doesNotMatch(html,/<button|role="status"|tabindex=/);assert.equal((html.match(/class="sr-only"/g)||[]).length,1);
 const pending=render({percent:0,loading:true});assert.match(pending,/data-state="loading"/);assert.doesNotMatch(pending.replace(/style="[^"]*"/g,''),/0%|class="sr-only"/);assert.match(render(undefined),/data-state="hidden"/);assert.match(render(core.formatBookProgress(910,910)),/book-progress-check/);
});
function loadBookGrid() {
 const {renderToStaticMarkup}=require('react-dom/server'),ring=load('../components/ui/book-progress-ring.tsx',name=>name.endsWith('book-progress')?core:require(name));
 const ui=load('../lib/ui-variants.ts');const api=load('../components/study-book-grid.tsx',name=>{if(name==='next/link')return{default:({children,...props})=>React.createElement('a',props,children)};if(name.endsWith('return-highlight'))return{ReturnHighlight:({as,scope,children,...props})=>React.createElement(as??'div',props,children)};if(name.endsWith('book-progress'))return core;if(name.endsWith('book-progress-ring'))return ring;if(name.endsWith('ui-variants'))return ui;return require(name);});
 return props => renderToStaticMarkup(React.createElement(api.StudyBookGrid, props));
}

test('each collection uses its own cover for each level, including when the API reorders books', async () => {
 const render = loadBookGrid();
 const art = fs.readFileSync(path.join(__dirname, '../public/brand/book-covers.svg'), 'utf8');
 const ids = Array.from(art.matchAll(/ id="([^"]+)"/g), m => m[1]);
 const layers = new Set(ids);
 assert.equal(layers.size, ids.length, 'duplicate cover layer');
 for (const [,id] of art.matchAll(/href="#([^"]+)"/g)) assert.ok(layers.has(id), id);
 const v = shelf();
 await v.publicReady();
 const shelves = byName(v.tree(), 'StudyBookGrid');
 assert.deepEqual(Array.from(shelves, s => s.props.variant), ['toeic', 'ielts']);
 const grammar = grammarShelf();
 const grammarGrid = byName(grammar.render(), 'StudyBookGrid')[0];
 assert.equal(grammarGrid.props.variant, 'grammar');
 for (const {props} of [...shelves, grammarGrid]) {
   const {variant} = props;
   const levels = ['b1','c1-c2','a1','a2','b2'];
   const html = render({variant, books: levels.map(slug => ({
     href: '/' + slug, level: {slug, label: slug.toUpperCase()}, title: slug, summary: 'Summary',
   }))});
   const refs = Array.from(html.matchAll(/<use href="\/brand\/book-covers\.svg#([^"]+)"/g), m => m[1]);
   assert.doesNotMatch(html, /notebook-card|book-cover-detail|hover:/);
   const expected = levels.flatMap(slug => {
     const portrait = variant + '-' + slug;
     return [(variant === 'ielts' ? portrait : variant) + '-print', portrait];
   });
   assert.deepEqual(refs, expected);
   for (const id of refs) assert.ok(layers.has(id), id);
 }
 v.h.dispose();
 grammar.h.dispose();
});

test('the actual shared grid retains one link per book and both responsive indicator shapes without nested controls',()=>{
 const html=loadBookGrid()({books:books.map(b=>({href:'/tu-vung/'+b.slug,level:{slug:'a1',label:'A1'},title:'IELTS B2 vocabulary',summary:'17 topics · 1562 words',progress:{...core.formatBookProgress(7,1562),detailLabel:'Progress less than one percent'}}))});assert.equal((html.match(/<a /g)||[]).length,10);assert.equal((html.match(/book-shelf-item/g)||[]).length,10);assert.doesNotMatch(html,/<button|role="status"/);assert.match(html,/book-progress-small/);assert.match(html,/book-progress-ring/);assert.match(html,/17 topics/);for(const cls of ['book-card-cover','book-cover-mascot','book-card-title'])assert.match(html,new RegExp(cls));assert.doesNotMatch(html,/group-focus-visible:|rounded-t-\[calc/);
});


function grammarShelf({metadata=true}={}){
 const h=harness(),calls=[];let saved={version:2,lessons:{'a1:l1':{0:{ruleRead:true,totalExamples:6,viewedExamples:[0,1,2],hasPractice:true}},'a1:removed':{0:{mastered:true}},'a2:l1':{0:{mastered:true}}}},tree;
 const book={id:'grammar',slug:'a1',title:'Grammar A1',level:'A1',lessonCount:1,patternCount:4,...(metadata?{progressLessons:[{id:'l1',patternCount:4}]}:{})},stubs={};
 const api=load('../components/grammar-shelf.tsx',name=>{if(name==='react')return h.react;if(name==='react/jsx-runtime')return require(name);if(name.endsWith('grammar-progress'))return{...grammar,readGrammarProgressV2:()=>saved};if(name.endsWith('book-progress'))return core;if(name.endsWith('preferences-provider'))return{usePreferences:()=>({ui:(key,values)=>copy.interfaceText('en',key,values)})};if(name.endsWith('use-grammar-resource'))return{useGrammarResource:path=>{calls.push(path);return{data:[book]};}};const n=name.split('/').at(-1).split('-').map(s=>s[0].toUpperCase()+s.slice(1)).join('');return stubs[n]??(stubs[n]={[n]:{[n]:function(){return null;}}[n]});},{window:h.window,document:h.document});
 const render=()=>{for(let i=0;i<3;i++)tree=h.render(()=>api.GrammarShelf({}));return tree;};render();return{h,calls,book,render,progress:()=>byName(tree,'StudyBookGrid')[0].props.books[0].progress,setSaved:value=>saved=value};
}
test('grammar shelf rolls up browser progress with actual metadata, refreshes on every return signal and makes no lesson requests',()=>{
 const v=grammarShelf();assert.equal(core.bookProgressPresentation(v.progress()).label,'9%');assert.match(v.progress().detailLabel,/0\/4 patterns mastered/);assert.match(v.progress().detailLabel,/browser/);assert.ok(v.calls.every(p=>p==='/books'));
 for(const event of [grammar.grammarProgressEvent,'pageshow','storage','focus','visibilitychange']){v.setSaved({version:2,lessons:{'a1:l1':{0:{mastered:true}}}});v.h.event(event);v.render();assert.equal(core.bookProgressPresentation(v.progress()).label,'25%');}
 v.setSaved({version:2,lessons:{'a1:l1':Object.fromEntries([0,1,2,3].map(i=>[i,{mastered:true}]))}});v.h.event(grammar.grammarProgressEvent);v.render();assert.equal(core.bookProgressPresentation(v.progress()).state,'complete');v.h.dispose();
});
test('old grammar API without actual lesson bounds hides progress instead of inventing a stale zero or completion',()=>{const v=grammarShelf({metadata:false});assert.equal(v.progress(),undefined);v.h.dispose();});

test('v2 series requires every book and weights partial grammar progress by actual corpus size',()=>{
 const values=[{percent:20,knownCount:0,totalCount:10,started:true},{percent:80,knownCount:2,totalCount:90,started:true}];
 const total=core.summarizeShelfProgress(values);assert.equal(total.percent,74);assert.equal(total.knownCount,2);assert.equal(total.totalCount,100);
 for(const rows of [[],[values[0],undefined],[values[0],{percent:0,loading:true}],[{...values[0],totalCount:0}]])assert.equal(core.summarizeShelfProgress(rows),undefined);
 assert.equal(core.bookProgressPresentation({...values[0],percent:.02}).label,'<1%');
 assert.equal(core.bookProgressPresentation({...core.formatBookProgress(6,949),unitShort:'từ'}).subLabel,'từ');
 assert.equal(core.bookProgressPresentation({percent:74}).tier,'momentum');
 assert.equal(core.bookProgressPresentation({percent:.01,knownCount:1000,started:true}).label,'<1%');
});

test('empty vocabulary books stay unknown and idle labels are truthful in both shelves',async()=>{
 const empty={...books[0],wordCount:0};assert.equal(core.computeVocabularyBookProgress(empty,{...rows()[0],wordCount:0}),undefined);
 const v=shelf();await v.publicReady();v.privateCalls()[0].resolve(rows());await settle();v.render();assert.match(v.allBooks()[0].progress.detailLabel,/0%/);assert.doesNotMatch(v.allBooks()[0].progress.detailLabel,/<1%/);v.h.dispose();
});

test('vocabulary headings omit series totals while preserving separators and per-book progress',async()=>{
 const v=shelf();await v.publicReady();assert.equal(byName(v.tree(),'SeriesProgressPill').length,0);
 const data=rows(7);data[0].completedTopicCount=1;v.privateCalls()[0].resolve(data);await settle();v.render();
 assert.equal(byName(v.tree(),'SeriesProgressPill').length,0);
 assert.equal(nodes(v.tree()).filter(n=>n.props.className==='shelf-dash').length,2);
 assert.equal(v.allBooks().length,10);assert.equal(v.allBooks()[0].progress.knownCount,7);assert.equal(v.allBooks()[0].progress.completedTopicCount,1);assert.equal(v.privateCalls().length,1);v.h.dispose();
});

test('only the book frame lifts on hover, with a static cover and visible keyboard focus',()=>{
 const css=fs.readFileSync(path.join(__dirname,'../styles/effects.css'),'utf8'),postcss=require('postcss'),root=postcss.parse(css);
 root.walkRules(rule=>{if(!rule.selector.includes(':hover')||!/(notebook-card|book-shelf-item)/.test(rule.selector.replace(/:not\(\.notebook-card\)/g,'')))return;let parent=rule.parent,media=[];while(parent){if(parent.type==='atrule'&&parent.name==='media')media.push(parent.params);parent=parent.parent;}assert.ok(media.some(m=>m.includes('prefers-reduced-motion'))||media.some(m=>m.includes('hover:hover')&&m.includes('pointer:fine')),rule.selector);});
 assert.doesNotMatch(css,/\.notebook-card-mark::(?:before|after)/);assert.doesNotMatch(css,/\.sketch-surface:focus-within/);
 root.walkRules(rule=>{if(rule.selector.endsWith('.book-progress-ring'))assert.ok(!rule.nodes.some(n=>n.prop==='box-shadow'),rule.selector);});
 let focusOutline = false, liftsCard = false;
 root.walkRules(rule => {
   if (!/\.book-(?:shelf-item|card|cover|progress)\b/.test(rule.selector)) return;
   const hover = rule.selector.includes(':hover');
   if (hover) {
     assert.match(rule.selector, /^\.book-shelf-item:hover > \.book-card(?:\[data-last-viewed="true"\])?$/);
     assert.match(rule.parent.params, /prefers-reduced-motion:\s*no-preference/);
   }
   for (const node of rule.nodes) {
     if (node.prop === 'animation') assert.equal(node.value, 'none', rule.selector);
     if (node.prop === 'transition' && node.value !== 'none') assert.equal(rule.selector, '.book-card');
     if (rule.selector === '.book-shelf-item:hover > .book-card' && node.prop === 'transform') {
       assert.equal(node.value, 'translate(-2px, -4px)');
       liftsCard = true;
     }
     if (rule.selector === '.book-card:focus-visible' && node.prop === 'outline' && node.value !== 'none') focusOutline = true;
   }
 });
 assert.ok(liftsCard);
 assert.ok(focusOutline);
 // Returned cards keep a matched 2-layer box-shadow on hover/focus/active and never clear animation on hover (which would replay the return pulse on mouseleave).
 root.walkRules(rule=>{
  if(!rule.selector.includes('[data-last-viewed="true"]')||!/(hover|focus-visible|active)/.test(rule.selector))return;
  assert.ok(!rule.nodes.some(n=>n.prop==='animation'&&n.value==='none'),`must not clear return animation on interaction: ${rule.selector}`);
  const shadow=rule.nodes.find(n=>n.prop==='box-shadow');
  if(shadow){assert.ok(shadow.value.includes('0 0 0 0px')&&shadow.value.includes('var(--app-action)'),`expected matched 2-layer shadow on ${rule.selector}: ${shadow.value}`);}
 });
 // The divider is now only a border. Both layouts share the same bar below the summary.
 let dividerRule;
 root.walkRules(rule=>{
  if(rule.selector==='.book-card > .book-card-footer::before')dividerRule=rule;
  if(rule.selector==='.book-progress-small'||rule.selector==='.book-progress-line'){
   assert.ok(!rule.nodes.some(n=>n.prop==='display'&&n.value==='none'),rule.selector);
   assert.ok(!rule.nodes.some(n=>n.prop==='position'&&n.value==='absolute'),rule.selector);
  }
 });
 assert.ok(dividerRule&&dividerRule.nodes.some(n=>n.prop==='height'&&n.value==='2px')&&dividerRule.nodes.some(n=>n.prop==='z-index'&&n.value==='2'));
});

test('the bar follows the book counts and uses the real percentage separately from the ring arc',()=>{
 const render=loadBookGrid();
 for (const [known, percent] of [[0,0],[1,0.5],[10,5],[100,50],[199,99],[200,100]]) {
  const html=render({books:[{
   href:'/tu-vung/a1/',level:{slug:'a1',label:'A1'},title:'TOEIC A1',
   summary:known+'/200 words',progress:core.formatBookProgress(known,200),
  }]});
  assert.doesNotMatch(html,/book-seam-progress/);
  assert.equal((html.match(/class="book-progress-line"/g)??[]).length,1);
  assert.ok(html.indexOf('book-progress-line')>html.indexOf('/200 words'));
  assert.ok(html.includes('class="book-progress-line"><span style="width:'+percent+'%"'));
 }
});
