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
  paymentGroup
};`)();

const sleep = ms => new Promise(r => setTimeout(r, ms));
const assert = (c, msg) => { console.log((c ? 'PASS  ' : 'FAIL  ') + msg); if (!c) process.exitCode = 1; };
const cnt = (s, t) => s.split(t).length - 1;


(async () => {
  S.setSpeed(0.004);
  S.setScene(1); S.go('agent');
  S.setUpload('license', 'pass'); S.setUpload('auth', 'pass'); S.setLegal('610113197805120013');
  console.log('route', S.getRoute(), 'ready', S.ready());
  S.setPhase('filling'); S.renderCA();
  const showM = () => {
    const v = S.caView();
    const m1 = v.match(/<div class="ca-method[^"]*" id="caM1">/);
    const m2 = v.match(/<div class="ca-method[^"]*" id="caM2">/);
    console.log('M1:', m1 && m1[0], '| M2:', m2 && m2[0]);
  };
  showM();
  await S.runCAFill();
  await sleep(30);
  console.log('phase', S.getPhase());
  const v = S.caView();
  console.log('M1:', (v.match(/<div class="ca-method[^"]*" id="caM1">/) || [''])[0]);
  console.log('M2:', (v.match(/<div class="ca-method[^"]*" id="caM2">/) || [''])[0]);
  console.log('auth card:', v.includes('上传授权书'), '| agree:', v.includes('caAgree'));
  console.log('sum method:', (v.match(/id="caSumMethod">[^<]*/) || [''])[0]);
})();
