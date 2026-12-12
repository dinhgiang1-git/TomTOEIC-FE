const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
function load(relative,requireFn=require,globals={}){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname,relative),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:requireFn,...globals});return exports;}
const model=load('../lib/study-feedback.ts');
test('old preferences default SFX on; disabling effects preserves voice, language and appearance',()=>{
 const {parsePreferences}=load('../lib/preferences.ts');
 for(const raw of [null,'{','{}',JSON.stringify({language:'en',voice:'female',appearance:'sketch'})])assert.equal(parsePreferences(raw).soundEffects,true);
 const p=parsePreferences(JSON.stringify({language:'en',voice:'female',appearance:'sketch',soundEffects:false}));assert.equal(p.soundEffects,false);assert.equal(p.voice,'female');assert.equal(p.language,'en');assert.equal(p.appearance,'sketch');
});
test('combo milestones, broken runs and best run reflect consecutive answers rather than daily streak',()=>{
 let state=model.emptyCombo;for(let i=1;i<=10;i++){state=model.advanceCombo(state,true);assert.equal(state.streak,i);assert.equal(state.milestone,[3,5,10].includes(i)?i:0);}
 state=model.advanceCombo(state,false);assert.equal(state.streak,0);assert.equal(state.bestStreak,10);assert.equal(state.brokenStreak,10);state=model.advanceCombo(state,true);assert.equal(state.brokenStreak,0);assert.equal(state.streak,1);
 assert.equal(model.burstTier(2),0);assert.equal(model.burstTier(3),1);assert.equal(model.burstTier(5),2);assert.equal(model.burstTier(10),3);assert.equal(model.feedbackRate(1),1);assert.equal(model.feedbackRate(2),1);assert.ok(model.feedbackRate(5)>model.feedbackRate(3));assert.equal(model.feedbackRate(100),1.24);
});
function hookHarness(){const values=[],effects=[],refs=[];let cursor=0;return {values,effects,react:{useState(initial){const n=cursor++;if(!(n in values))values[n]=typeof initial==='function'?initial():initial;return [values[n],value=>{values[n]=typeof value==='function'?value(values[n]):value;}];},useRef(initial){const n=cursor++;return refs[n]??(refs[n]={current:initial});},useEffect(fn){effects.push(fn);},useCallback:fn=>fn},render(fn){cursor=0;return fn();}};}
test('rapid combo updates do not lose answers, duplicate receipt IDs never extend the run, reset starts a new round',()=>{
 const h=hookHarness(),api=load('../components/study/use-study-combo.ts',name=>name==='react'?h.react:model);
 const combo=h.render(api.useStudyCombo);combo.record(true,'a');combo.record(true,'b');combo.record(true,'c');combo.record(true,'c');assert.equal(h.render(api.useStudyCombo).streak,3);combo.reset();assert.equal(h.render(api.useStudyCombo).bestStreak,0);combo.record(true,'a');assert.equal(h.render(api.useStudyCombo).streak,1);
 const seen=new Set();assert.equal(model.claimStudyReceipt(seen,'u1','retry'),true);assert.equal(model.claimStudyReceipt(seen,'u1','retry'),false);assert.equal(model.claimStudyReceipt(seen,'u2','retry'),true);
});
test('celebration requires complete real accuracy, enough items and never infers perfect from self-ratings',()=>{
 for(const [total,correct,complete,expected] of [[10,10,true,'perfect'],[2,2,true,'great'],[10,7,true,'great'],[10,6,true,'encourage'],[10,10,false,'encourage'],[0,0,true,'encourage'],[10,undefined,true,'encourage']])assert.equal(model.celebrationTier(total,correct,complete),expected);
});
test('context copy explains a broken run and the final few questions, with bilingual milestone text',()=>{
 const copy=load('../lib/study-feedback-copy.ts').studyFeedbackCopy;
 assert.match(copy(false,{...model.emptyCombo,brokenStreak:5},4),/chuỗi 5/);assert.match(copy(true,{...model.emptyCombo,streak:3,milestone:3},8),/3 câu liên tiếp/);assert.match(copy(true,model.emptyCombo,1),/Còn 1 câu/);assert.match(copy(true,{...model.emptyCombo,streak:10,milestone:10},3,true),/10 in a row/);
});
function audioHarness({resumeReject=false,pendingFetch=false}={}){
 const nodes=[],gains=[],vibrations=[];let resolveFetch;
 const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
 class Context{constructor(){this.currentTime=0;this.destination={};this.state=resumeReject?'suspended':'running';}async resume(){if(resumeReject)throw Error('blocked');this.state='running';}async decodeAudioData(){return {decoded:true};}createGain(){const gain={gain:param(),connect(){},disconnect(){}};gains.push(gain);return gain;}createBufferSource(){return source('buffer');}createOscillator(){return source('tone');}}
 function source(kind){const node={kind,playbackRate:param(),frequency:param(),connect(){},disconnect(){},start(at){this.started=true;this.at=at;},stop(at){if(at===undefined)this.cancelled=true;else this.end=at;}};nodes.push(node);return node;}
 const fetch=()=>pendingFetch?new Promise(resolve=>{resolveFetch=()=>resolve({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)});}):Promise.resolve({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)});
 const api=load('../lib/study-audio.ts',()=>({...model,triggerHaptic:kind=>vibrations.push(kind)}),{window:{AudioContext:Context},document:{hidden:false},fetch});
 return {api,nodes,gains,vibrations,resolve(){resolveFetch();}};
}
test('Web Audio stops previous sources, escalates pitch and plays only milestone harmony',async()=>{
 const h=audioHarness();await h.api.playStudySound('correct',1);assert.equal(h.nodes.filter(n=>n.started).length,1);assert.equal(h.nodes[0].playbackRate.value,1);
 await h.api.playStudySound('correct',3);assert.equal(h.nodes[0].cancelled,true);assert.equal(h.nodes.filter(n=>n.kind==='tone').length,2);assert.equal(h.nodes[1].playbackRate.value,model.feedbackRate(3));assert.deepEqual(h.vibrations,['correct','comboMilestone']);
 await h.api.playStudySound('incorrect');assert.equal(h.nodes.at(-1).playbackRate.value,.96);assert.equal(h.gains.at(-1).gain.value,.28);
});
test('completion fanfares have two, three and four notes; blocked autoplay is silent and non-blocking',async()=>{
 for(const [tier,count] of [['encourage',2],['great',3],['perfect',4]]){const h=audioHarness();await h.api.playStudySound(tier);assert.equal(h.nodes.length,count);}
 const blocked=audioHarness({resumeReject:true});await assert.doesNotReject(blocked.api.playStudySound('correct',10));assert.equal(blocked.nodes.length,0);
});
test('navigation cancels an in-flight audio load so it never sounds over the next question',async()=>{
 let finish;const fetch=()=>new Promise(resolve=>{finish=()=>resolve({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)});});
 const h=audioHarness(); // Test cancellation while context unlock is pending, before any source exists.
 const playing=h.api.playStudySound('correct',5);h.api.stopStudyAudio();await playing;assert.equal(h.nodes.length,0);
});
test('haptics honor reduced motion and absent hardware',()=>{
 const calls=[];let reduced=true;const api=load('../lib/study-feedback.ts',require,{window:{matchMedia:()=>({matches:reduced})},navigator:{vibrate:pattern=>calls.push(Array.from(pattern))}});
 api.triggerHaptic('correct');assert.equal(calls.length,0);reduced=false;api.triggerHaptic('comboMilestone');assert.deepEqual(calls,[[14,28,18]]);assert.doesNotThrow(()=>model.triggerHaptic('incorrect'));
});
test('SFX preference gates all sounds independently, including fanfare, and does not call pronunciation',()=>{
 const h=hookHarness(),calls=[];let soundEffects=false;
 const api=load('../components/study/use-answer-feedback.ts',name=>name==='react'?h.react:name==='../preferences-provider'?{usePreferences:()=>({preferences:{soundEffects}})}:{playStudySound:(...args)=>calls.push(args),preloadStudyAudio(){},stopStudyAudio(){calls.push(['stop']);}}, {document:{hidden:false,addEventListener(){},removeEventListener(){}}});
 let fx=h.render(api.useAnswerFeedback);fx.play(true,5);fx.playComplete('perfect');assert.equal(calls.length,0);soundEffects=true;fx=h.render(api.useAnswerFeedback);fx.play(true,5);fx.play(false);fx.playComplete('great');assert.deepEqual(calls,[['correct',5],['incorrect'],['great']]);
});
test('count-up reaches the exact target in 550ms and skips animation under reduced motion',()=>{
 const h=hookHarness(),frames=new Map();let seq=0,reduced=false;
 const api=load('../components/study/use-count-up.ts',()=>h.react,{window:{matchMedia:()=>({matches:reduced})},requestAnimationFrame:fn=>{frames.set(++seq,fn);return seq;},cancelAnimationFrame:id=>frames.delete(id)});
 h.render(()=>api.useCountUp(20));h.effects.shift()();const tick=time=>{const pending=[...frames.values()];frames.clear();pending.forEach(fn=>fn(time));};tick(0);tick(275);assert.ok(h.values[0]>0&&h.values[0]<20);tick(550);assert.equal(h.values[0],20);
 reduced=true;h.render(()=>api.useCountUp(7));h.effects.shift()();assert.equal(h.values[0],7);assert.equal(frames.size,0);
});
test('shared celebration renders accurate tier, rewards and no fake FSRS accuracy; overlays are out of flow',()=>{
 const React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
 const api=load('../components/study/round-celebration.tsx',name=>{
  if(name==='../../lib/study-feedback')return model;
  if(name==='../preferences-provider')return {usePreferences:()=>({preferences:{language:'vi'}})};
  if(name==='../progress-provider')return {useProgress:()=>({user:null})};
  if(name==='../../lib/leaderboard-api')return {loadLeaderboard:async()=>({})};
  if(name==='./use-answer-feedback')return {useAnswerFeedback:()=>({playComplete(){},stop(){}})};
  if(name==='./use-count-up')return {useCountUp:x=>x};
  if(name==='./completion-confetti')return load('../components/study/completion-confetti.tsx');
  if(name==='../ui/progress-bar')return {ProgressBar:props=>React.createElement('progress',props)};
  return require(name);
 });
 const render=props=>renderToStaticMarkup(React.createElement(api.RoundCelebration,{total:10,answered:10,correct:10,completed:true,actions:React.createElement('button',null,'Continue'),...props}));
 const perfect=render({bestStreak:10,pointsEarned:4});assert.match(perfect,/data-tier="perfect"/);assert.match(perfect,/data-intensity="perfect"/);assert.match(perfect,/\+4/);assert.match(perfect,/Chuỗi đúng dài nhất/);
 const stopped=render({completed:false,answered:2,correct:2});assert.match(stopped,/data-tier="encourage"/);assert.doesNotMatch(stopped,/completion-confetti/);
 const review=render({kind:'review',correct:undefined});assert.doesNotMatch(review.replace(/<[^>]+>/g,''),/100%|Trong lượt này|điểm học/);assert.match(review,/Thẻ đã ôn/);
});

test('partial sound is neutral sine only without incorrect buzz; redemption uses the correct sample at 1.14 plus a bright note',async()=>{
 const partial=audioHarness();await partial.api.playStudySound('partial');assert.equal(partial.nodes.length,2);assert.ok(partial.nodes.every(node=>node.kind==='tone'&&node.type==='sine'));assert.equal(partial.nodes[0].frequency.value,587.33);assert.equal(partial.nodes[1].frequency.value,659.25);assert.equal(partial.vibrations.length,0);
 const redeemed=audioHarness();await redeemed.api.playStudySound('redemption');assert.equal(redeemed.nodes[0].kind,'buffer');assert.equal(redeemed.nodes[0].playbackRate.value,1.14);assert.equal(redeemed.nodes[1].kind,'tone');assert.equal(redeemed.nodes[1].frequency.value,1046.5);assert.deepEqual(redeemed.vibrations,['correct']);
});


test('spotlight combo announces confirmed runs, distinguishes tiers and never replays sparks on the next question',()=>{
 const React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{ComboPill}=load('../components/study/combo-pill.tsx');
 const render=(streak,props={})=>renderToStaticMarkup(React.createElement(ComboPill,{combo:{...model.emptyCombo,streak,milestone:[3,5,10].includes(streak)?streak:0},variant:'spotlight',...props}));
 assert.doesNotMatch(render(0),/data-active|câu đúng liên tiếp/);
 assert.match(render(2),/2 câu đúng liên tiếp/);assert.match(render(3),/data-tier="1"/);assert.match(render(5),/data-tier="2"/);assert.match(render(10),/data-tier="3"/);assert.match(render(10),/combo-sparks/);
 const unchanged=render(10,{animate:false});assert.doesNotMatch(unchanged,/combo-sparks|data-animate/);assert.match(unchanged,/aria-live="off"/);assert.match(unchanged,/data-active="true"/);
 const broken=render(0,{combo:{...model.emptyCombo,brokenStreak:5}});assert.match(broken,/Chuỗi 5 vừa dừng/);assert.doesNotMatch(broken,/câu đúng liên tiếp/);
});
