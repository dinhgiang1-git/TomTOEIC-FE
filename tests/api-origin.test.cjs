const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'); const vm = require('node:vm'); const ts = require('typescript'); const path = require('node:path');
const exportsObject = {};
vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../lib/api-origin.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports: exportsObject, URL });
const { resolveApiOrigin } = exportsObject;
test('LAN development requests reach the machine serving FE instead of the visitor localhost', () => {
  for (const hostname of ['192.168.1.31', '192.168.1.27']) assert.equal(resolveApiOrigin('', 'development', { protocol: 'http:', hostname }), `http://${hostname}:2929`);
  assert.equal(resolveApiOrigin(undefined, 'development', { protocol: 'http:', hostname: 'localhost' }), 'http://localhost:2929');
});
test('an explicit backend origin is preserved in dev and production, including a separate server', () => {
  for (const mode of ['development', 'production']) assert.equal(resolveApiOrigin(' https://api.example.test/ ', mode, { protocol: 'http:', hostname: '192.168.1.31' }), 'https://api.example.test');
});
test('HTTPS and IPv6 development origins remain valid without mixed-content downgrading', () => {
  assert.equal(resolveApiOrigin('', 'development', { protocol: 'https:', hostname: 'dev.example.test' }), 'https://dev.example.test:2929');
  assert.equal(resolveApiOrigin('', 'development', { protocol: 'http:', hostname: '[::1]' }), 'http://[::1]:2929');
  assert.equal(resolveApiOrigin('', 'development', { protocol: 'http:', hostname: '::1' }), 'http://[::1]:2929');
});
test('server rendering and production do not guess a visitor LAN backend', () => {
  assert.equal(resolveApiOrigin('', 'development'), 'http://localhost:2929');
  assert.equal(resolveApiOrigin('', 'production', { protocol: 'http:', hostname: '192.168.1.31' }), 'http://localhost:2929');
  assert.equal(resolveApiOrigin('https://api.example.test', 'production'), 'https://api.example.test');
});

function lanAuth(fetch, hostname = '192.168.1.27', protocol = 'http:') {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../lib/auth.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, {
    exports, URL, AbortSignal, Headers, fetch, process: { env: { NODE_ENV: 'development', NEXT_PUBLIC_API_URL: '' } }, window: { location: { protocol, hostname } },
    require: name => { if (name === './api-origin') return exportsObject; throw new Error(name); },
  });
  return exports;
}
test('the real auth module uses the LAN resolver and a failed refresh resolves guest initialization', async () => {
  const calls = []; const client = lanAuth(async url => { calls.push(url); return { ok: false, status: 401, json: async () => ({ detail: 'No session' }) }; });
  const updates = []; const unsubscribe = client.auth.subscribe(value => updates.push(value));
  assert.equal(await client.auth.refresh(), null); assert.equal(calls[0], 'http://192.168.1.27:2929/api/auth/refresh'); assert.equal(updates.length, 1); assert.equal(updates[0], null); unsubscribe();
});
test('the real public catalog transport inherits the LAN API origin and exposes network failure', async () => {
  const calls = []; const fetch = async (url, init) => { calls.push({ url, init }); throw new TypeError('Network unavailable'); }; const client = lanAuth(fetch); const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../lib/vocabulary-api.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, {
    exports, AbortSignal, fetch,
    require: name => { if (name === './auth') return client; if (name === './vocabulary-progress-events') return { notifyVocabularyProgressChanged() {} }; if (name === './review-events') return { notifyReviewsChanged() {} }; throw new Error(name); },
  });
  await assert.rejects(exports.vocabularyRequest('/collections'), error => error.message === 'Network unavailable');
  assert.equal(calls[0].url, 'http://192.168.1.27:2929/api/vocabulary/collections'); assert.equal(calls[0].init.cache, 'no-store'); assert.ok(calls[0].init.signal);
});


test('Next dev origins accept the requested LAN range but reject other networks and hostname suffixes', () => {
  const config = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname, '../next.config.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, { exports: config.exports, __dirname: path.resolve(__dirname, '..') });
  const allowed = config.exports.default.allowedDevOrigins;
  const { isCsrfOriginAllowed } = require('next/dist/server/app-render/csrf-protection');
  for (let host = 1; host <= 254; host++) assert.equal(isCsrfOriginAllowed(`192.168.1.${host}`, allowed), true);
  assert.equal(isCsrfOriginAllowed('dinhgiang1.xyz', allowed), true);
  for (const host of ['www.dinhgiang1.xyz', 'dinhgiang1.xyz.evil.test', '192.168.2.27', '192.168.10.27', '10.0.0.27', '192.168.1.27.evil.test', 'evil.test', '192.168.1']) assert.equal(isCsrfOriginAllowed(host, allowed), false);
});


test('only the requested public development domain uses same-origin HTTPS without port 2929',()=>{
  assert.equal(resolveApiOrigin('', 'development', {protocol:'https:',hostname:'dinhgiang1.xyz'}),'https://dinhgiang1.xyz');
  for(const hostname of ['www.dinhgiang1.xyz','dinhgiang1.xyz.evil.test','other.example.test'])assert.equal(resolveApiOrigin('', 'development', {protocol:'https:',hostname}),`https://${hostname}:2929`);
  assert.equal(resolveApiOrigin('https://custom-api.test/', 'development', {protocol:'https:',hostname:'dinhgiang1.xyz'}),'https://custom-api.test');
  assert.equal(resolveApiOrigin('', 'production', {protocol:'https:',hostname:'dinhgiang1.xyz'}),'http://localhost:2929');
});

test('the real auth refresh uses the public HTTPS /api path and includes cookies',async()=>{
  const calls=[];const client=lanAuth(async(url,init)=>{calls.push({url,init});return {ok:false,status:401,json:async()=>({detail:'No session'})};},'dinhgiang1.xyz','https:');
  assert.equal(await client.auth.refresh(),null);assert.equal(calls[0].url,'https://dinhgiang1.xyz/api/auth/refresh');assert.equal(calls[0].init.credentials,'include');
});

test('the actual catalog transport inherits the public HTTPS tunnel origin',async()=>{
  const calls=[],fetch=async(url,init)=>{calls.push({url,init});return {ok:true,json:async()=>[]};};const client=lanAuth(fetch,'dinhgiang1.xyz','https:'),exports={};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(__dirname,'../lib/vocabulary-api.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,AbortSignal,fetch,require:name=>{if(name==='./auth')return client;if(name==='./vocabulary-progress-events')return {notifyVocabularyProgressChanged(){}};if(name==='./review-events')return {notifyReviewsChanged(){}};throw Error(name);}});
  assert.equal((await exports.vocabularyRequest('/collections')).length,0);assert.equal(calls[0].url,'https://dinhgiang1.xyz/api/vocabulary/collections');assert.equal(calls[0].init.cache,'no-store');
});
