const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
function load(relative,requireFn=require,globals={}){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname,relative),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,{exports,require:requireFn,...globals});return exports;}
const model=load('../lib/study-feedback.ts');

test('old preferences default SFX on with warm/medium sound profile; disabling effects preserves voice, language and appearance',()=>{
 const {parsePreferences}=load('../lib/preferences.ts');
 for(const raw of [null,'{','{}',JSON.stringify({language:'en',voice:'female',appearance:'sketch'})]){
  const parsed=parsePreferences(raw);
  assert.equal(parsed.soundEffects,true);
  assert.equal(parsed.soundProfile,'warm');
  assert.equal(parsed.soundVolume,'medium');
 }
 const p=parsePreferences(JSON.stringify({language:'en',voice:'female',appearance:'sketch',soundEffects:false,soundProfile:'soft',soundVolume:'low'}));
 assert.equal(p.soundEffects,false);assert.equal(p.soundProfile,'soft');assert.equal(p.soundVolume,'low');
 assert.equal(p.voice,'female');assert.equal(p.language,'en');assert.equal(p.appearance,'sketch');
 const invalid=parsePreferences(JSON.stringify({soundProfile:'harsh',soundVolume:'ultra'}));
 assert.equal(invalid.soundProfile,'warm');assert.equal(invalid.soundVolume,'medium');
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

function audioHarness({resumeReject=false,pendingFetch=false,withDsp=true}={}){
 const nodes=[],gains=[],filters=[],compressors=[],panners=[],vibrations=[],urls=[],resolvers=[];
 const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},cancelScheduledValues(){}});
 class Context{
  constructor(){this.currentTime=0;this.destination={};this.state=resumeReject?'suspended':'running';}
  async resume(){if(resumeReject)throw Error('blocked');this.state='running';}
  async decodeAudioData(){return {decoded:true};}
  createGain(){const gain={gain:param(),connect(){},disconnect(){}};gains.push(gain);return gain;}
  createBufferSource(){return source('buffer');}
  createOscillator(){return source('tone');}
 }
 if(withDsp){
  Context.prototype.createBiquadFilter=function(){const f={type:'lowpass',frequency:param(),Q:param(),gain:param(),connect(){},disconnect(){}};filters.push(f);return f;};
  Context.prototype.createDynamicsCompressor=function(){const c={threshold:param(),knee:param(),ratio:param(),attack:param(),release:param(),connect(){},disconnect(){}};compressors.push(c);return c;};
  Context.prototype.createStereoPanner=function(){const p={pan:param(),connect(){},disconnect(){}};panners.push(p);return p;};
 }
 function source(kind){const node={kind,type:'sine',playbackRate:param(),frequency:param(),connect(){},disconnect(){},start(at){this.started=true;this.at=at;},stop(at){this.stopped=true;if(at===undefined)this.cancelled=true;else this.end=at;}};nodes.push(node);return node;}
 const fetch=url=>{urls.push(url);return pendingFetch?new Promise(resolve=>{resolvers.push(()=>resolve({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)}));}):Promise.resolve({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)});};
 const api=load('../lib/study-audio.ts',()=>({...model,triggerHaptic:kind=>vibrations.push(kind)}),{window:{AudioContext:Context},document:{hidden:false},fetch});
 return {api,nodes,gains,filters,compressors,panners,vibrations,urls,resolve(){while(resolvers.length)resolvers.shift()();}};
}

test('TomAcoustic mastering bus routes through anti-harshness EQ, soft-knee limiter, and smooth musical combo escalation',async()=>{
 const h=audioHarness();
 await h.api.playStudySound('correct',1,{profile:'warm',volume:'medium'});
 assert.equal(h.nodes.filter(n=>n.started).length,1);
 assert.equal(h.nodes[0].playbackRate.value,1);
 assert.ok(h.urls.some(u=>u.includes('answer-correct.wav?v=v6')));
 // Master DSP bus includes warmth lowshelf, 3kHz de-harshing cut, lowpass ceiling, and dynamics limiter.
 assert.equal(h.compressors.length,1);
 const deHarsh=h.filters.find(f=>f.type==='peaking');
 const ceiling=h.filters.find(f=>f.type==='lowpass');
 const warmth=h.filters.find(f=>f.type==='lowshelf');
 assert.ok(deHarsh&&deHarsh.frequency.value===3000&&deHarsh.gain.value<0);
 assert.ok(ceiling&&ceiling.frequency.value===3400);
 assert.ok(warmth&&warmth.gain.value>0);

 // Combo 3 stops previous source cleanly, adds warm D-major bloom + dynamic brightness compensation filter.
 await h.api.playStudySound('correct',3,{profile:'warm',volume:'medium'});
 assert.equal(h.nodes[0].stopped,true);
 const tones=h.nodes.filter(n=>n.kind==='tone');
 assert.ok(tones.length>=2);
 assert.ok(tones.every(t=>t.frequency.value<=1950),'no synthetic harmonic may enter the piercing >2kHz band');
 assert.ok(h.panners.length>=2,'milestone bloom uses subtle stereo width');
 assert.ok(h.nodes.filter(n=>n.kind==='buffer')[1].playbackRate.value>1);
 assert.ok(h.nodes.filter(n=>n.kind==='buffer')[1].playbackRate.value<=1.2);
 assert.deepEqual(h.vibrations,['correct','comboMilestone']);

 // Switching to soft/low reduces ceiling and master gain; incorrect plays natively at 1.0 with balanced gain.
 await h.api.playStudySound('incorrect',1,{profile:'soft',volume:'low'});
 assert.equal(ceiling.frequency.value,2200);
 assert.ok(h.gains[0].gain.value<0.5);
 const lastBuf=h.nodes.filter(n=>n.kind==='buffer').at(-1);
 assert.equal(lastBuf.playbackRate.value,1);
});

test('musical combo curve stays smooth and non-shrill; adaptive fatigue guard softens rapid speed-drills',()=>{
 const h=audioHarness();
 assert.equal(h.api.musicalComboRate(1),1);
 assert.equal(h.api.musicalComboRate(2),1);
 assert.ok(h.api.musicalComboRate(5)>h.api.musicalComboRate(3));
 assert.ok(h.api.musicalComboRate(100)<=1.19,'rate caps at +3 semitones to keep rosewood warmth intact');
 // First 3 answers within 8s stay at 1.0; sustained rapid answers ease gain down to 0.82 floor.
 const t0=100000;
 assert.equal(h.api.computeFatigueScale(t0,true),1);
 assert.equal(h.api.computeFatigueScale(t0+500,true),1);
 assert.equal(h.api.computeFatigueScale(t0+1000,true),1);
 const fourth=h.api.computeFatigueScale(t0+1500,true);
 assert.ok(fourth<1&&fourth>=0.82);
 let floored=1;
 for(let i=0;i<10;i++)floored=h.api.computeFatigueScale(t0+2000+i*100,true);
 assert.equal(floored,0.82);
});

test('completion fanfares scale richly across tiers while keeping all frequencies warm; blocked autoplay is silent and non-blocking',async()=>{
 const counts=[];
 for(const tier of ['encourage','great','perfect']){
  const h=audioHarness();
  await h.api.playStudySound(tier,1,{profile:'warm',volume:'medium'});
  counts.push(h.nodes.length);
  assert.ok(h.nodes.every(n=>n.frequency.value<=1950));
 }
 assert.ok(counts[0]<counts[1]&&counts[1]<counts[2],'fanfare richness scales from encourage -> great -> perfect');
 // Graceful fallback when AudioContext lacks optional DSP nodes.
 const minimal=audioHarness({withDsp:false});
 await assert.doesNotReject(minimal.api.playStudySound('perfect'));
 assert.ok(minimal.nodes.length>=4);
 const blocked=audioHarness({resumeReject:true});
 await assert.doesNotReject(blocked.api.playStudySound('correct',10));
 assert.equal(blocked.nodes.length,0);
});

test('navigation cancels an in-flight audio load so it never sounds over the next question',async()=>{
 const h=audioHarness({pendingFetch:true});
 const playing=h.api.playStudySound('correct',5);
 await Promise.resolve(); // let readyContext settle so fetch starts in-flight
 h.api.stopStudyAudio();
 h.resolve();
 await playing;
 assert.equal(h.nodes.length,0);
});

test('haptics honor reduced motion and absent hardware',()=>{
 const calls=[];let reduced=true;const api=load('../lib/study-feedback.ts',require,{window:{matchMedia:()=>({matches:reduced})},navigator:{vibrate:pattern=>calls.push(Array.from(pattern))}});
 api.triggerHaptic('correct');assert.equal(calls.length,0);reduced=false;api.triggerHaptic('comboMilestone');assert.deepEqual(calls,[[14,28,18]]);assert.doesNotThrow(()=>model.triggerHaptic('incorrect'));
});

test('SFX preference gates all sounds independently, forwards soundProfile/soundVolume, and does not call pronunciation',()=>{
 const h=hookHarness(),calls=[];let soundEffects=false,soundProfile='soft',soundVolume='low';
 const api=load('../components/study/use-answer-feedback.ts',name=>name==='react'?h.react:name==='../preferences-provider'?{usePreferences:()=>({preferences:{soundEffects,soundProfile,soundVolume}})}:{playStudySound:(...args)=>calls.push(args),preloadStudyAudio(){},stopStudyAudio(){calls.push(['stop']);}}, {document:{hidden:false,addEventListener(){},removeEventListener(){}}});
 let fx=h.render(api.useAnswerFeedback);fx.play(true,5);fx.playComplete('perfect');assert.equal(calls.length,0);
 soundEffects=true;fx=h.render(api.useAnswerFeedback);fx.play(true,5);fx.play(false);fx.playComplete('great');
 assert.deepEqual(JSON.parse(JSON.stringify(calls)),[['correct',5,{profile:'soft',volume:'low'}],['incorrect',1,{profile:'soft',volume:'low'}],['great',1,{profile:'soft',volume:'low'}]]);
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

test('partial sound is warm neutral sus2 without incorrect buzz; redemption uses a gentle +1 semitone lift plus warm D-major bloom',async()=>{
 const partial=audioHarness();await partial.api.playStudySound('partial');
 assert.ok(partial.nodes.length>=2);
 assert.ok(partial.nodes.every(node=>node.kind==='tone'&&node.frequency.value<=1950));
 assert.equal(partial.nodes[0].frequency.value,587.33);
 assert.equal(partial.vibrations.length,0);

 const redeemed=audioHarness();await redeemed.api.playStudySound('redemption');
 const buf=redeemed.nodes.find(n=>n.kind==='buffer');
 const tones=redeemed.nodes.filter(n=>n.kind==='tone');
 assert.ok(buf&&buf.playbackRate.value>1.04&&buf.playbackRate.value<1.08,'redemption lifts +1 warm semitone instead of shrill 1.14x');
 assert.ok(tones.length>=2&&tones.every(t=>t.frequency.value<=1950));
 assert.deepEqual(redeemed.vibrations,['correct']);
});

test('bundled WAV feedback assets are matched 48 kHz stereo PCM with zero ear-fatigue harshness',()=>{
 function readWavMetrics(file){
  const raw=fs.readFileSync(path.join(__dirname,'../public/sounds',file));
  assert.equal(raw.toString('ascii',0,4),'RIFF');
  assert.equal(raw.toString('ascii',8,12),'WAVE');
  const channels=raw.readUInt16LE(22);
  const sampleRate=raw.readUInt32LE(24);
  const bitsPerSample=raw.readUInt16LE(34);
  assert.equal(channels,2);assert.equal(sampleRate,48000);assert.equal(bitsPerSample,16);
  // Find 'data' chunk and measure band energy via compact downsampled DFT (stride 4 -> 12 kHz Nyquist 6 kHz).
  let offset=12;
  while(offset+8<=raw.length&&raw.toString('ascii',offset,offset+4)!=='data')offset+=8+raw.readUInt32LE(offset+4);
  const dataSize=raw.readUInt32LE(offset+4),dataStart=offset+8;
  const frames=Math.floor(dataSize/4);
  const stride=4,effSr=sampleRate/stride,n=Math.min(1024,Math.floor(frames/stride));
  const mono=new Float64Array(n);
  for(let i=0;i<n;i++){
   const pos=dataStart+(i*stride)*4;
   mono[i]=0.5*(raw.readInt16LE(pos)+raw.readInt16LE(pos+2))/32768;
  }
  let totalPower=0,warmPower=0,harshPower=0;
  for(let k=1;k<n/2;k++){
   const freq=(k*effSr)/n;
   let re=0,im=0;
   const step=(-2*Math.PI*k)/n;
   for(let j=0;j<n;j++){const a=step*j;re+=mono[j]*Math.cos(a);im+=mono[j]*Math.sin(a);}
   const p=re*re+im*im;
   totalPower+=p;
   if(freq>=250&&freq<800)warmPower+=p;
   if(freq>=2000&&freq<=5000)harshPower+=p;
  }
  return {warmPct:(warmPower/totalPower)*100,harshPct:(harshPower/totalPower)*100};
 }
 const correct=readWavMetrics('answer-correct.wav');
 const incorrect=readWavMetrics('answer-incorrect.wav');
 assert.ok(correct.harshPct<2,`answer-correct.wav harsh 2-5kHz band must stay <2%, got ${correct.harshPct.toFixed(2)}%`);
 assert.ok(correct.warmPct>=10,`answer-correct.wav must retain rich warmth (250-800Hz >=10%), got ${correct.warmPct.toFixed(2)}%`);
 assert.ok(incorrect.harshPct<0.5,`answer-incorrect.wav harsh 2-5kHz band must stay <0.5%, got ${incorrect.harshPct.toFixed(2)}%`);
 assert.ok(incorrect.warmPct>=15,`answer-incorrect.wav must stay audible on mobile speakers (250-800Hz >=15%), got ${incorrect.warmPct.toFixed(2)}%`);
});

test('spotlight combo announces confirmed runs, distinguishes tiers and never replays sparks on the next question',()=>{
 const React=require('react'),{renderToStaticMarkup}=require('react-dom/server'),{ComboPill}=load('../components/study/combo-pill.tsx');
 const render=(streak,props={})=>renderToStaticMarkup(React.createElement(ComboPill,{combo:{...model.emptyCombo,streak,milestone:[3,5,10].includes(streak)?streak:0},variant:'spotlight',...props}));
 assert.doesNotMatch(render(0),/data-active|câu đúng liên tiếp/);
 assert.match(render(2),/2 câu đúng liên tiếp/);assert.match(render(3),/data-tier="1"/);assert.match(render(5),/data-tier="2"/);assert.match(render(10),/data-tier="3"/);assert.match(render(10),/combo-sparks/);
 const unchanged=render(10,{animate:false});assert.doesNotMatch(unchanged,/combo-sparks|data-animate/);assert.match(unchanged,/aria-live="off"/);assert.match(unchanged,/data-active="true"/);
 const broken=render(0,{combo:{...model.emptyCombo,brokenStreak:5}});assert.match(broken,/Chuỗi 5 vừa dừng/);assert.doesNotMatch(broken,/câu đúng liên tiếp/);
});
