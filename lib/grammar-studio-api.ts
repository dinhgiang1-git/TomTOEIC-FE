import {apiUrl} from './auth';
import {ApiError} from './vocabulary-api';
import type {FormulaToken,HighlightSpan} from './grammar-studio';
import type {GrammarMcq} from './grammar-mcq-api';
export type GrammarBlueprint={formulaTokens:FormulaToken[];anchorExampleId:string;anchorSpans:HighlightSpan[];bulletRules:string[];mistakes:{wrong:string;right:string;reasonVi:string}[];quickCheck?:{promptVi:string;options:string[];correctIndex:number;explanationVi:string};exampleHighlights:Record<string,HighlightSpan[]>};
export type GrammarStudio={patternId:string;availability:'absent'|'stale'|'ready';revision:number;blueprint?:GrammarBlueprint};
export type GrammarCloze={id:string;patternId:string;revision:number;before:string;after:string;trap:string};
export type GrammarErrorSpot={id:string;patternId:string;revision:number;tokens:string[];correctionOptions:{index:number;text:string}[];trap:string};
export type GrammarClozeResult={correct:boolean;referenceAnswer:string;explanationVi:string};
export type GrammarErrorResult={correct:boolean;correctTokenStart:number;correctTokenEnd:number;correctIndex:number;correctedSentence:string;explanationVi:string};
export type BossTile={id:string;revision:0;promptVi:string;tokens:{id:string;text:string}[]};
export type BossItem={id:string;kind:'mcq';question:GrammarMcq}|{id:string;kind:'error_spot';question:GrammarErrorSpot}|{id:string;kind:'tiles';question:BossTile};
export type BossQuiz={lessonId:string;available:boolean;version:string;coverage:{patternCount:number;coveredPatternCount:number;itemsPerPattern:number;missingPatternIds:string[]};items:BossItem[]};
export type BossAnswer={id:string;selectedIndex?:number;errorTokenStart?:number;errorTokenEnd?:number;answer?:string};
export type BossResult={lessonId:string;version:string;complete:boolean;passed:boolean;correct:number;total:number;byPattern:{patternId:string;correct:number;total:number}[]};
export async function studioRequest<T>(path:string,signal?:AbortSignal,body?:unknown):Promise<T>{
 const response=await fetch(`${apiUrl}/api/grammar${path}`,{method:body===undefined?'GET':'POST',cache:'no-store',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000),...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});
 if(!response.ok)throw new ApiError(response.status,'Grammar studio unavailable');return response.json();
}
const text=(v:unknown):v is string=>typeof v==='string';
const integer=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const invalid=()=>new ApiError(502,'Dữ liệu studio chưa hợp lệ.');
function base(q:{id:string;patternId:string;revision:number}|null,id:string){return !!q&&text(q.id)&&!!q.id&&q.patternId===id&&integer(q.revision);}
export async function loadGrammarStudio(id:string,signal?:AbortSignal){
 const data=await studioRequest<GrammarStudio>(`/patterns/${encodeURIComponent(id)}/studio`,signal);
 if(!data||data.patternId!==id||!['absent','stale','ready'].includes(data.availability)||!integer(data.revision))throw invalid();
 if(data.availability==='ready'){
 const b=data.blueprint,roles=['keyword','noun','aux','subject','verb','complement'];
 if(!b||!Array.isArray(b.formulaTokens)||!b.formulaTokens.length||b.formulaTokens.some(t=>!t||!text(t.text)||!roles.includes(t.role))||!text(b.anchorExampleId)||!Array.isArray(b.anchorSpans)||!Array.isArray(b.bulletRules)||b.bulletRules.some(r=>!text(r))||!Array.isArray(b.mistakes)||b.mistakes.some(m=>!m||!text(m.wrong)||!text(m.right)||!text(m.reasonVi))||!b.exampleHighlights||typeof b.exampleHighlights!=='object')throw invalid();
 const q=b.quickCheck;if(q&&(!text(q.promptVi)||!text(q.explanationVi)||!Array.isArray(q.options)||q.options.length<2||q.options.some(x=>!text(x))||!integer(q.correctIndex)||q.correctIndex>=q.options.length))throw invalid();
 }return data;
}
export async function loadGrammarCloze(id:string,signal?:AbortSignal){const data=await studioRequest<GrammarCloze[]>(`/patterns/${encodeURIComponent(id)}/cloze`,signal);if(!Array.isArray(data)||data.some(q=>!base(q,id)||!text(q.before)||!text(q.after)))throw invalid();return data;}
export async function loadGrammarErrors(id:string,signal?:AbortSignal){const data=await studioRequest<GrammarErrorSpot[]>(`/patterns/${encodeURIComponent(id)}/error-spots`,signal);if(!Array.isArray(data)||data.some(q=>!base(q,id)||!Array.isArray(q.tokens)||!q.tokens.length||q.tokens.some(t=>!text(t))||!Array.isArray(q.correctionOptions)||q.correctionOptions.length!==3||new Set(q.correctionOptions.map(o=>o.index)).size!==3||q.correctionOptions.some(o=>!integer(o.index)||o.index>2||!text(o.text))))throw invalid();return data;}
export async function checkGrammarCloze(q:GrammarCloze,answer:string,signal?:AbortSignal){if(!answer.trim())throw Error('Empty answer');const r=await studioRequest<GrammarClozeResult>(`/mcq/${encodeURIComponent(q.id)}/check-cloze`,signal,{revision:q.revision,answer});if(!r||typeof r.correct!=='boolean'||!text(r.referenceAnswer)||!text(r.explanationVi))throw invalid();return r;}
export async function checkGrammarError(q:GrammarErrorSpot,bounds:[number,number],selectedIndex:number,signal?:AbortSignal){if(!bounds.every(integer)||bounds[0]>=bounds[1]||bounds[1]>q.tokens.length||!q.correctionOptions.some(o=>o.index===selectedIndex))throw Error('Invalid repair');const r=await studioRequest<GrammarErrorResult>(`/error-spots/${encodeURIComponent(q.id)}/check`,signal,{revision:q.revision,errorTokenStart:bounds[0],errorTokenEnd:bounds[1],selectedIndex});if(!r||typeof r.correct!=='boolean'||!integer(r.correctTokenStart)||!integer(r.correctTokenEnd)||r.correctTokenStart>=r.correctTokenEnd||r.correctTokenEnd>q.tokens.length||!q.correctionOptions.some(o=>o.index===r.correctIndex)||!text(r.correctedSentence)||!text(r.explanationVi)||r.correct!==(bounds[0]===r.correctTokenStart&&bounds[1]===r.correctTokenEnd&&selectedIndex===r.correctIndex))throw invalid();return r;}
export async function loadBossQuiz(id:string,signal?:AbortSignal){const q=await studioRequest<BossQuiz>(`/lessons/${encodeURIComponent(id)}/boss-quiz`,signal);if(!q||q.lessonId!==id||typeof q.available!=='boolean'||!text(q.version)||!q.coverage||![q.coverage.patternCount,q.coverage.coveredPatternCount,q.coverage.itemsPerPattern].every(integer)||!Array.isArray(q.coverage.missingPatternIds)||!Array.isArray(q.items)||new Set(q.items.map(i=>i.id)).size!==q.items.length||q.items.some(i=>!i||!text(i.id)||!['mcq','tiles','error_spot'].includes(i.kind)||!i.question))throw invalid();return q;}
export const checkBossQuiz=(id:string,version:string,answers:BossAnswer[],signal?:AbortSignal)=>studioRequest<BossResult>(`/lessons/${encodeURIComponent(id)}/boss-quiz/check`,signal,{version,answers});
