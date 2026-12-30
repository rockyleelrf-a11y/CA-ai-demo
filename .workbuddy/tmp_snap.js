const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const h = fs.readFileSync(path.join(root, 'ca-ai-auth-demo-v2.html'), 'utf8');
const js = h.match(/<script>([\s\S]*)<\/script>/)[1].replace('resetState();', '');

/* ---------- fake DOM ---------- */
let els = {};
function mkEl(id) {
  const cls = new Set();
  return {
    id, value: '', checked: false, textContent: '', innerHTML: '', scrollTop: 0, offsetWidth: 1, disabled: false, style: {},
    classList: {
      add: (...c) => c.forEach(x => cls.add(x)),
      remove: (...c) => c.forEach(x => cls.delete(x)),
      toggle: (c, on) => { if (on === undefined) on = !cls.has(c); on ? cls.add(c) : cls.delete(c); return on; },
      contains: c => cls.has(c)
    },
    closest: () => ({ classList: { add() {}, remove() {} } }),
    _cls: cls
  };
}
function parseIds(html) { for (const m of String(html).matchAll(/id="([^"]+)"/g)) { if (!els[m[1]]) els[m[1]] = mkEl(m[1]); } }
const rootEl = {
  classList: { add() {}, remove() {}, contains: () => false }, scrollTop: 0, _h: '',
  set innerHTML(v) { this._h = v; els = {}; els.caRoot = rootEl; parseIds(v); },
  get innerHTML() { return this._h || ''; }
};
els.caRoot = rootEl;
['panel', 'drawerbg', 'drawerTitle', 'drawerSub', 'chatlog', 'chips', 'chatFab', 'chatPop', 'toast', 'caToast', 'unitName', 'tool0'].forEach(id => { els[id] = mkEl(id); });
els.panel.innerHTML = '';
const baseEls = Object.assign({}, els);
Object.defineProperty(rootEl, 'innerHTML', {
  set(v) { this._h = v; els = Object.assign({}, baseEls); els.caRoot = rootEl; parseIds(v); },
  get() { return this._h || ''; }
});
global.document = {
  getElementById: id => (els[id] !== undefined ? els[id] : null),
  createElement: () => ({ style: {}, click() {} }),
  body: { appendChild() {}, removeChild() {} },
  querySelectorAll: () => []
};
global.navigator = {};
global.__getEl = id => (els[id] !== undefined ? els[id] : null);

const S = new Function(js + `;return {
  setScene:v=>{scene=v;resetState()},
  go, ready, caView, renderCA, runCAFill, userCASubmit,
  getPhase:()=>caPhase, setPhase:p=>{caPhase=p},
  getRoute:()=>route,
  setUpload:(k,s)=>{uploads[k].status=s},
  setLegal:v=>{legalId=v}, setContact:v=>{contact=v}, setUnitCode:v=>{unitCode=v},
  setPay:v=>{payment=v}, setBank:(n,a)=>{bankName=n;bankAccount=a},
  fetchCompanyBank, fetchLicense, fetchOA, toggleLetter, letterHtml, letterText,
  makePdf, el:id=>global.__getEl(id),
  setSpeed:v=>{caSpeed=v},
  answer, memoCheck:()=>typeof memo,
  paymentGroup, caSwitchMethod, caIsLegal, caGetMethod:()=>caMethod
};`)();

const sleep = ms => new Promise(r => setTimeout(r, ms));
const assert = (c, msg) => { console.log((c ? 'PASS  ' : 'FAIL  ') + msg); if (!c) process.exitCode = 1; };
const cnt = (s, t) => s.split(t).length - 1;


const style = h.match(/<style>([\s\S]*)<\/style>/)[1];
(async () => {
  S.setSpeed(0.004);
  S.setScene(1); S.go('agent');
  S.setUpload('license', 'pass'); S.setUpload('auth', 'pass'); S.setLegal('610113197805120013');
  S.setPhase('filling'); S.renderCA();
  const filling = S.caView();
  await S.runCAFill(); await sleep(30);
  const review = S.caView();
  const mk = (name, body) => {
    const html = '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>' + style + '</style></head><body style="margin:0"><div class="ca-root open" style="display:block"><div style="position:static">' + body + '</div></div></body></html>';
    fs.writeFileSync(path.join(__dirname, name), html);
  };
  mk('snap_agent_review.html', review); S.setScene(2); S.go('legal'); S.setUpload('license','pass'); S.setLegal('610113197805120013'); S.setPhase('review'); S.renderCA(); mk('snap_legal_review.html', S.caView());
  mk('snap_agent_filled.html', filling);
  console.log('written');
})();
