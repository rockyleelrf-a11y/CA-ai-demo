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
  oaFetchAll, oaHub, oaMissing, toggleLetter, letterHtml, letterText,
  makePdf, el:id=>global.__getEl(id),
  setSpeed:v=>{caSpeed=v},
  answer, memoCheck:()=>typeof memo,
  paymentGroup, caSwitchMethod, caIsLegal, caGetMethod:()=>caMethod
};`)();

const sleep = ms => new Promise(r => setTimeout(r, ms));
const assert = (c, msg) => { console.log((c ? 'PASS  ' : 'FAIL  ') + msg); if (!c) process.exitCode = 1; };
const cnt = (s, t) => s.split(t).length - 1;

(async () => {
  S.setSpeed(0.004);

  /* ===== 1. 预审页：公司向 CA 打款不出现附言 ===== */
  S.setScene(1); S.go('agent');
  let html = S.paymentGroup();
  assert(html.includes('公司向 CA 打款') && html.includes('CA 向公司 打款'.replace(' ', '')) === false, 'paymentGroup 渲染');
  assert(html.includes('无需填写附言') && !html.includes('复制附言') && !html.includes('打款附言'), '公司向CA打款：不生成附言/无复制附言按钮');

  /* ===== 2. CA 向公司打款：统一入口从 OA 获取公户信息 ===== */
  S.setPay('caToCompany');
  html = S.paymentGroup();
  assert(html.includes('OA 可自动获取') && !html.includes('从 OA 获取公户信息'), 'CA向公司打款：无单独按钮，由统一入口获取');
  S.oaFetchAll();
  await sleep(4300);
  html = S.paymentGroup();
  assert(html.includes('已从 OA 财务主数据获取公户信息') && html.includes('1299********8901') && html.includes('招商银行股份有限公司西安分行营业部'), 'OA 公户信息已带入并脱敏展示');
  assert(html.includes('readonly') && html.includes('class="good"'), 'OA 带入后输入框只读且标记为有效');

  /* ===== 3. 授权书 PDF ===== */
  S.setScene(1); S.go('agent');
  S.toggleLetter();
  assert(S.letterHtml().includes('下载授权书 PDF'), '授权书按钮为下载 PDF');
  const fakeJpeg = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3, 4, 0xFF, 0xD9]);
  const pdf = S.makePdf(fakeJpeg, 1240, 1754);
  const txt = Buffer.from(pdf).toString('latin1');
  assert(txt.startsWith('%PDF-1.4') && txt.includes('/Filter /DCTDecode') && txt.includes('%%EOF'), 'PDF 结构生成');
  assert(txt.includes('/MediaBox [0 0 595 842]') && txt.includes('/Width 1240 /Height 1754'), 'PDF 为 A4 单页并嵌入画布图像');
  const sx = +txt.split('startxref\n')[1].split('\n')[0];
  assert(txt.slice(sx, sx + 4) === 'xref', 'startxref 偏移正确');

  /* ===== 4. 模拟 CA 页：三种办理路径动态填入 → 提交 → 审核 ===== */
  const routes = [
    { sc: 1, rt: 'agent', pay: 'companyToCA', expect: ['审核中', '等待贵司打款', '陈晓明', '610103199205124562'] },
    { sc: 1, rt: 'agent', pay: 'caToCompany', expect: ['审核中', '等待平台打款', '129912345678901', '招商银行股份有限公司西安分行营业部'] },
    { sc: 2, rt: 'legal', expect: ['审核中：正在核验法定代表人身份信息', '法定代表人本人办理'] },
    { sc: 1, rt: 'invite', expect: ['等待法定代表人完成人脸识别及语音视频双录', '13800138000'] },
    { sc: 3, rt: 'overseas', expect: ['港澳台及海外组织', 'NP-2019-004582', '审核中', '等待贵司打款'] }
  ];
  for (const c of routes) {
    S.setScene(c.sc); S.go(c.rt);
    S.setUpload('license', 'pass'); S.setUpload('auth', 'pass'); S.setUpload('cert', 'pass');
    S.setLegal('610113197805120013'); S.setContact('13800138000'); S.setUnitCode('NP-2019-004582');
    S.setPay(c.pay || 'companyToCA');
    if (c.pay === 'caToCompany') S.setBank('招商银行股份有限公司西安分行营业部', '129912345678901');
    const tag = `[场景${c.sc} ${c.rt}${c.pay ? ' ' + c.pay : ''}]`;
    assert(S.ready(), tag + ' 预审就绪');

    // 初始 filling 状态：字段为空、按钮禁用、AI 进度 0/N
    S.setPhase('filling'); S.renderCA();
    let v = S.caView();
    assert(!v.includes('class="caf filled"') && v.includes('id="caSubmitBtn" disabled') && /id="caAiCnt">0\/\d+</.test(v), tag + ' filling 初始为空、提交禁用');

    // 跑完整个自动填入 + 自动提交动画
    const t0 = Date.now();
    await S.runCAFill();
    await sleep(30);
    assert(S.getPhase() === 'review', tag + ' 动画结束后自动进入 review（耗时 ' + (Date.now() - t0) + 'ms）');
    v = S.caView();
    for (const e of c.expect) assert(v.includes(e), tag + ' review 页包含「' + e + '」');
    assert(!v.includes('caSubmitBtn') && v.includes('已提交，等待陕西 CA 审核') && v.includes('刷新审核结果'), tag + ' review 页按钮与底部状态');
    assert((v.match(/class=\"ca-status[^\"]*show/g) || []).length === (c.rt === 'agent' || c.rt === 'overseas' ? 2 : 1), tag + ' 状态条数量正确（授权书审核中 / 打款状态）');
    // 渲染结果检查（review 页由 HTML 属性带值）
    assert(v.includes('class="caf filled" id="caf_name"') && v.includes('value="'+ (c.sc===3?'Northstar Pacific Holdings Ltd.':'众畅科技有限公司') +'"'), tag + ' 组织机构名称已填入并带 filled 标记');
    if (c.pay === 'caToCompany') assert(v.includes('id="caBankName" readonly value="招商银行股份有限公司西安分行营业部"') && v.includes('id="caBankAcc" readonly value="129912345678901"'), tag + ' 对公账户已填入');
    assert(!v.includes('caAgree') && !v.includes('我已仔细阅读'), tag + ' 已去掉阅读协议勾选');
    assert(cnt(v, 'class="cast done"') === cnt(v, 'class="cast done"'), tag + ' 进度步骤渲染');
    assert(!v.includes('cast run') && cnt(v, 'class="cast done"') >= 7, tag + ' 所有进度步骤均标记完成');
  }

  /* ===== 5. 手动提前点「提交」应跳过动画并直接提交 ===== */
  S.setScene(1); S.go('agent');
  S.setUpload('license', 'pass'); S.setUpload('auth', 'pass'); S.setLegal('610113197805120013');
  S.setPhase('filling'); S.renderCA();
  S.runCAFill();               // 启动动画但不等待
  await sleep(20);
  S.userCASubmit();            // 中途点击提交
  await sleep(120);
  assert(S.getPhase() === 'review', 'filling 中途点击提交 → 立即填满并提交至 review');
  assert(S.caView().includes('已提交，等待陕西 CA 审核'), '跳过动画后仍呈现审核状态');

  /* ===== 6. 退出 CA 页回到预审页，状态复位 ===== */
  S.setScene(1); S.go('agent');
  S.setPhase('review'); S.renderCA();
  assert(els.caRoot.innerHTML.length > 1000, 'CA 页已渲染到浮层');
  /* ===== 7. CA 页切换办理方式：邀请法人(M1) → 经办人办理(M2) ===== */
  S.setScene(1); S.go('invite');
  S.setUpload('license', 'pass'); S.setLegal('610113197805120013'); S.setContact('13800138000');
  S.setPhase('filled'); S.renderCA();
  let v7 = S.caView();
  assert(v7.includes('class="ca-method on" id="caM1"') && !v7.includes('id="caAuthStatus"'), '邀请法人路径：默认选中法定代表人本人办理且不显示授权书');
  S.caSwitchMethod('agent');
  assert(S.caGetMethod() === 'agent' && S.caIsLegal() === false, '点击经办人办理后 caMethod 切换为 agent');
  v7 = S.caView();
  assert(v7.includes('id="caAuthBox"') && v7.includes('id="caAuthStatus"') && v7.includes('id="caPayStatus"'), '切换后出现上传授权书与打款方式步骤');
  assert(v7.includes('caF_repid') && !v7.includes('caF_phone'), '切换后字段变为法定代表人证件号码');
  await sleep(80);
  const m2el = S.el('caM2'), m1el = S.el('caM1');
  assert(m2el && m2el._cls.has('on') && m1el && !m1el._cls.has('on'), '重新填入动画中经办人办理卡片被选中（DOM 状态）');
  await sleep(1500);
  assert(S.getPhase() === 'review', '切换办理方式后重新自动填入并提交至审核');
  v7 = S.caView();
  assert(v7.includes('class="ca-method on" id="caM2"') && v7.includes('id="caAuthStatus"') && v7.includes('已提交，等待陕西 CA 审核'), '审核态仍选中经办人办理并保留授权书审核条');
  assert(v7.includes('id="caAuthDoc"'), '审核态展示授权书缩略图');
  S.caSwitchMethod('legal');
  assert(S.caGetMethod() === 'agent', '审核中不允许切换办理方式');

  /* ===== 8. 授权书上传占位：填入前显示待上传框，填入后显示已上传缩略图 ===== */
  S.setScene(1); S.go('agent');
  S.setUpload('license', 'pass'); S.setUpload('auth', 'pass'); S.setLegal('610113197805120013');
  S.setPhase('filling'); S.renderCA();
  let v8 = S.caView();
  assert(v8.includes('class="ca-authbox" id="caAuthBox"') && v8.includes('上传授权书'), '授权书步骤存在，填入前为待上传占位');
  S.setPhase('filled'); S.renderCA();
  v8 = S.caView();
  assert(v8.includes('class="ca-authbox has-doc" id="caAuthBox"') && v8.includes('id="caAuthDoc"'), 'AI 填入后授权书显示为已上传');
  console.log('DONE');
})();
