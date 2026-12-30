const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const h = fs.readFileSync(path.join(root, 'demo', 'ca-ai-auth-demo-v2.html'), 'utf8');
const js = h.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1].replace('resetState();', '');

let els = {};
function mkEl(id) {
  const cls = new Set();
  const e = {
    id, value: '', checked: false, textContent: '', innerHTML: '', scrollTop: 0, offsetWidth: 1, disabled: false, style: {}, _h: '',
    classList: {
      add: (...c) => c.forEach(x => cls.add(x)),
      remove: (...c) => c.forEach(x => cls.delete(x)),
      toggle: (c, on) => { if (on === undefined) on = !cls.has(c); on ? cls.add(c) : cls.delete(c); return on; },
      contains: c => cls.has(c)
    },
    closest: () => ({ classList: { add() {}, remove() {} } }),
    _cls: cls
  };
  Object.defineProperty(e, 'innerHTML', {
    set(v) { this._h = v; parseIds(v); },
    get() { return this._h || ''; }
  });
  return e;
}
function parseIds(html) { for (const m of String(html).matchAll(/id="([^"]+)"/g)) { if (!els[m[1]]) els[m[1]] = mkEl(m[1]); } }
['panel', 'drawerbg', 'drawerTitle', 'drawerSub', 'chatlog', 'chips', 'chatFab', 'chatPop', 'toast', 'caToast', 'unitName', 'caRoot', 'chatIn'].forEach(id => { els[id] = mkEl(id); });
global.document = {
  getElementById: id => (els[id] !== undefined ? els[id] : null),
  createElement: () => mkEl('tmp'),
  body: { appendChild() {}, removeChild() {} },
  querySelectorAll: () => []
};
global.navigator = {};
global.__getEl = id => (els[id] !== undefined ? els[id] : null);

const S = new Function(js + `;return {
  setScene:v=>{scene=v;resetState()},
  go, goCA, closeCA, ready, caView, renderCA, userCASubmit, caPersonNext, caQrClick,
  getPhase:()=>caPhase, setPhase:p=>{caPhase=p}, getPage:()=>page,
  views:()=>({infoView,inviteView,agentView,legalView,overseasView}),
  setUpload:(k,s)=>{uploads[k].status=s}, oaFetchAll, doUpload, setPay:v=>{payment=v},
  toggleLetter, letterText, answer, resetState,
  setSpeed:v=>{caSpeed=v}, getEl:id=>global.__getEl(id), state:()=>({oa,bankOa,payment,legalId,contact,bankName,bankAccount,lic:uploads.license.status}),
  chips:()=>CHIPS, paymentGroup, preflightRows
};`)();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const assert = (c, msg) => { console.log((c ? 'PASS  ' : 'FAIL  ') + msg); if (!c) process.exitCode = 1; };

(async () => {
  S.setSpeed(0.004);
  /* 1. 场景切换 + 所有预审页面渲染 */
  for (const [sc, routes] of [[1, ['invite', 'agent']], [2, ['legal', 'agent']], [3, ['overseas']]]) {
    S.setScene(sc);
    const info = S.views().infoView();
    assert(info.length > 800, `场景${sc} infoView 渲染 (${info.length})`);
    for (const rt of routes) {
      S.go(rt);
      const v = S.views()[rt + 'View']();
      assert(v.length > 600 && v.includes('AI 进入 CA 前自检'), `场景${sc}/${rt} 预审页渲染 (${v.length})`);
      S.resetState(); S.setScene(sc); S.go(rt);
    }
  }
  /* 2. 统一 OA 获取：营业执照 + 法人证件号 + 公户（默认 CA 向公司打款） */
  S.setScene(1); S.go('agent');
  assert(S.state().payment === 'caToCompany', '默认选中 CA 向公司打款');
  S.oaFetchAll(); await sleep(3500);
  assert(S.views().agentView().includes('OA 版本过旧 · 需重新上传') && S.views().agentView().includes('刘伟'), 'OA 获取营业执照后预审不通过：法人不一致');
  assert(S.state().legalId === '610113197805120013', 'OA 获取法人证件号');
  S.doUpload('license', {files:[1], value:''}); await sleep(1300);
  assert(S.state().lic === 'pass', '手动重新上传后营业执照核验通过');
  S.setUpload('auth','pass');
  assert(S.state().bankName === '招商银行股份有限公司西安分行营业部' && S.state().bankAccount === '129912345678901', 'OA 获取公户信息');
  assert(S.ready(), '经办人办理（含 OA 公户）就绪');
  /* 3. 所有页面上的快捷问题都能回答 */
  let okAll = true;
  for (const pg of Object.keys(S.chips())) { S.setScene(1); S.go('agent'); S.setPhase(''); for (const q of S.chips()[pg]) { try { S.answer(q); } catch (e) { okAll = false; console.log('ERR', pg, q, e.message); } } }
  assert(okAll, '所有快捷问题回答无异常');
  /* 4. goCA 打开模拟 CA 页并自动运行；closeCA 复位 */
  S.setScene(1); S.go('agent'); S.setUpload('auth', 'pass');
  S.oaFetchAll(); await sleep(3500);
  S.doUpload('license', {files:[1], value:''}); await sleep(1300);
  assert(S.ready(), '资料齐备，可前往 CA');
  S.goCA();
  assert(S.getPhase() === 'person', 'goCA 后进入个人身份认证阶段');
  assert(S.getEl('caRoot')._cls.has('open'), '认证浮层已打开');
  assert(S.getEl('caRoot').innerHTML.includes('您正在访问数字证书办理页面'), '认证页面已渲染');
  await sleep(60);
  S.closeCA();
  assert(S.getPhase() === '' && !S.getEl('caRoot')._cls.has('open'), 'closeCA 关闭浮层并复位阶段');
  assert(S.getPage() === 'agent' && S.getEl('panel')._h.includes('AI 进入 CA 前自检'), '退出 CA 后回到材料预审页');
  await sleep(200);
  assert(S.getPhase() === '', '关闭后动画不会再推进阶段');
  /* 5. 预审页文本不再出现附言流程 */
  S.setScene(1); S.go('agent');
  const ag = S.views().agentView();
  assert(!ag.includes('复制附言') && !ag.includes('打款附言'), '经办人预审页不含附言流程');
  S.setPay('companyToCA');
  assert(S.views().agentView().includes('无需填写附言'), '公司向 CA 打款提示无需填写附言');
  console.log('DONE');
})();
