const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
class ApiError extends Error{constructor(status,message){super(message);this.status=status;}}
function load(transport){const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname,'../lib/grammar-mcq-api.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,AbortSignal,fetch:(url,init)=>transport(url,init,false),require:name=>name==='./auth'?{apiUrl:'https://api.test',auth:{learning:(url,init)=>transport('https://api.test'+url,init,false),fetch:(url,init)=>transport(url,init,true)}}:{ApiError}});return exports;}
const question={id:'q',patternId:'p',revision:7,before:'She ',after:' ready.',options:[{index:0,text:'am'},{index:1,text:'is'},{index:2,text:'are'},{index:3,text:'be'}],trap:'SV_AGREEMENT'};
const response=data=>({ok:true,json:async()=>data});
const draft=()=>({id:null,revision:0,patternId:'p',exampleId:'e',blankStart:4,blankEnd:6,options:['am','is','are','be'],correctIndex:1,explanations:['I am','She is','They are','Base be'],trap:'SV_AGREEMENT',published:false,reviewed:false});
test('empty reviewed grammar bank stays empty, while malformed or cross-pattern questions are rejected',async()=>{
 const api=load((url,init,privateRequest)=>{assert.equal(url,'https://api.test/api/grammar/patterns/p/mcq');assert.equal(privateRequest,false);assert.equal(init.cache,'no-store');return response([]);});assert.equal((await api.loadGrammarMcq('p',new AbortController().signal)).length,0);
 for(const q of [{...question,patternId:'other'},{...question,options:question.options.slice(0,3)},{...question,options:question.options.map(o=>({...o,index:0}))}])await assert.rejects(load(()=>response([q])).loadGrammarMcq('p',new AbortController().signal),/hợp lệ/);
});
test('grading sends original option identity and revision only, never a client correctness or score',async()=>{
 const api=load((url,init,privateRequest)=>{assert.equal(url,'https://api.test/api/grammar/mcq/q/check');assert.equal(privateRequest,false);assert.deepEqual(JSON.parse(init.body),{revision:7,selectedIndex:2});return response({correct:false,correctIndex:1,explanations:['a','b','c','d']});});
 assert.equal((await api.checkGrammarMcq(question,2,new AbortController().signal)).correctIndex,1);await assert.rejects(api.checkGrammarMcq(question,8,new AbortController().signal),/Invalid/);
});
test('stale question errors remain 409 and malformed verdicts do not reveal an invented answer',async()=>{
 await assert.rejects(load(()=>({ok:false,status:409,json:async()=>({detail:'stale'})})).checkGrammarMcq(question,0,new AbortController().signal),e=>e.status===409);
 await assert.rejects(load(()=>response({correct:true,correctIndex:8,explanations:[]})).checkGrammarMcq(question,0,new AbortController().signal),/hợp lệ/);
});
test('CMS requires review to publish, four unique choices and four explanations; draft is allowed',()=>{
 const api=load(()=>{throw Error('No network');});assert.equal(api.validateGrammarMcqDraft(draft()).published,false);
 for(const bad of [{...draft(),published:true},{...draft(),options:['is','is','are','be']},{...draft(),explanations:['one']},{...draft(),blankEnd:4}])assert.throws(()=>api.validateGrammarMcqDraft(bad));
});
test('CMS suggestions and save require JWT, preserve CAS, and do not pass source or reviewer claims through',async()=>{
 const api=load((url,init,privateRequest)=>{assert.equal(privateRequest,true);if(init.method==='GET'){assert.equal(url,'/api/admin/grammar/mcq/suggestions?patternId=p');return response([]);}assert.equal(url,'/api/admin/grammar/mcq');const body=JSON.parse(init.body);assert.equal(body.revision,3);assert.equal(body.id,'q');assert.equal('sourceSentence' in body,false);return response({id:'q',revision:4});});
 await api.suggestGrammarMcq('p',new AbortController().signal);const data=await api.saveAdminGrammarMcq({...draft(),id:'q',revision:3,sourceSentence:'fake'},new AbortController().signal);assert.equal(data.revision,4);
});
