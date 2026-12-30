const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const h = fs.readFileSync(path.join(root, 'demo', 'ca-ai-auth-demo-v2.html'), 'utf8');
const js = h.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1].replace('resetState();', '');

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
    closest: () => ({ classList: { add() {}, remove() {}, toggle() {} } }),
    _cls: cls
  };
}
['panel', 'drawerbg', 'drawerTitle', 'drawerSub', 'chatlog', 'chips', 'chatFab', 'chatPop', 'toast', 'caToast', 'unitName', 'caRoot'].forEach(id => { els[id] = mkEl(id); });
global.document = {
  getElementById: id => (els[id] !== undefined ? els[id] : null),
  createElement: () => ({ style: {}, click() {}, getContext: () => null }),
  body: { appendChild() {}, removeChild() {} },
  querySelectorAll: () => []
};
global.navigator = {};
global.setTimeout = fn => { setImmediate(fn); return 0; };

const S = new Function(js + `;return {
  setScene:v=>{scene=v;resetState()},
  go, render, ready, oaFetchAll, oaHub, oaSteps, oaMissing, hubReady,
  getState:()=>({oa:oa.status,bankOa,hub:hub.status,lic:uploads.license,legalId,contact,bankName,bankAccount,payment,route}),
  setPay:v=>{payment=v},
  setUpload:(k,s)=>{uploads[k].status=s}, doUpload,
  setLetter:()=>{letterOpen=true},
  answer, inv:()=>inviteView(), ag:()=>agentView(), lg:()=>legalView(), os:()=>overseasView()
};`)();

const sleep = ms => new Promise(r => setTimeout(r, ms));
const settle = async () => { for (let k = 0; k < 14; k++) await sleep(5); };
let fail = 0;
const assert = (c, msg) => { if (!c) fail++; console.log((c ? 'PASS  ' : 'FAIL  ') + msg); };
const cnt = (s, t) => s.split(t).length - 1;

(async () => {
  // ---- 1. 经办人办理（公司向 CA 打款）----
  S.setScene(1); S.go('agent');
  let v = S.ag();
  assert(v.includes('从 OA 获取已有信息'), '经办人：顶部有统一 OA 获取按钮');
  assert(!v.includes('从资质库获取') && !v.includes('从 OA 系统获取') && !v.includes('从 OA 获取公户信息'), '经办人：各材料上的单独获取按钮已去掉');
  assert(cnt(v, 'id="oaHub"') === 1, '经办人：只有一个统一入口');
  assert(v.includes('OA 可自动获取') && v.includes('oa-plan one') && !v.includes('需您自行准备（1 项）'), '经办人：OA 区仅展示可自动获取列，不再重复需自备列');
  assert(v.includes('prep-group ok') === false && (v.match(/prep-group[^"]*need/g) || []).length === 1, '经办人：仅授权书分组高亮 need');
  assert(v.includes('查看并下载授权委托书') && v.includes('OA 可自动获取</span>'), '经办人：标签提示（授权书保留查看按钮，营业执照/证件号 OA 可取）');
  assert(v.includes('data-tip="') && !v.includes('prep-desc') && !v.includes('oa-hub-d'), '辅助标题改为悬停 tooltip');
  S.oaFetchAll();
  let mid = S.ag();
  assert(mid.includes('AI 正在从 OA 获取') && mid.includes('oa-chip run'), '经办人：获取进度显示在 OA 可自动获取卡片内');
  assert(!mid.includes('oa-hub-tools') && !mid.includes('oa.mcp.connect'), '经办人：不再展示独立 OA 工具调用列表');
  await settle();
  let st = S.getState();
  assert(st.hub === 'ok' && st.oa === 'ok' && st.lic.src === 'oa' && st.lic.status === 'fail', '经办人：OA 获取完成，但营业执照预审不通过（法人不一致）');
  assert(st.legalId === '610113197805120013', '经办人：法定代表人证件号已带入');
  v = S.ag();
  assert(v.includes('oa-plan-col') && v.includes('oa-chip done') && v.includes('重新从 OA 获取'), '经办人：OA 可自动获取卡片显示完成状态');
  assert(v.includes('已调取 · 预审未通过，需更新') && v.includes('法定代表人识别为'), '经办人：营业执照标注 OA 历史版本、法人不一致');
  assert(!v.includes('以下材料 OA 中没有，需您自行准备') && v.includes('需法定代表人签字并加盖公章，OA 无签章原件'), '经办人：授权书签章提示已移至第 3 项，OA 区无重复清单');
  assert(v.includes('已由 OA 获取') && /prep-group[^"]*need/.test(v), '经办人：已获取标记 + 授权书仍高亮');
  assert(S.ready() === false, '经办人：仅 OA 获取后仍缺授权书且营业执照未过，不可直接继续');
  // 手动上传最新营业执照 + 授权书后
  S.doUpload('license', {files:[1], value:''}); await settle();
  assert(S.getState().lic.status === 'pass' && S.ag().includes('预审通过，已提取单位名称、信用代码、法定代表人'), '经办人：手动重新上传最新营业执照后核验通过');
  S.setUpload('auth', 'pass');
  v = S.ag();
  assert(!/prep-group[^"]*need/.test(v), '经办人：授权书预审通过后高亮消失');
  assert(S.ready() === true, '经办人：授权书上传后 ready');

  // ---- 1b. 经办人：默认 CA 向公司打款，公户由统一入口获取 ----
  S.setScene(1); S.go('agent');
  assert(S.getState().payment === 'caToCompany', '经办人：默认选中 CA 向公司打款');
  v = S.ag();
  assert(v.includes('公司对公收款账户') && v.includes('oa-plan one'), '经办人 caToCompany：计划含对公账户且无重复自备列');
  S.oaFetchAll(); await settle();
  S.doUpload('license', {files:[1], value:''}); await settle();
  st = S.getState();
  assert(st.bankOa === 'ok' && st.bankName === '招商银行股份有限公司西安分行营业部', '经办人 caToCompany：对公账户已从 OA 带入');
  v = S.ag();
  assert(v.includes('129912345678901') && v.includes('oa-chip done'), '经办人 caToCompany：公户完整展示且标记已获取');
  // 先获取（companyToCA）再切换 caToCompany → 剩余信息按钮
  S.setScene(1); S.go('agent'); S.setPay('companyToCA'); S.oaFetchAll(); await settle();
  S.setPay('caToCompany'); v = S.ag();
  assert(v.includes('重新从 OA 获取'), '切换打款方式后：按钮变为重新从 OA 获取');
  S.oaFetchAll(); await settle();
  assert(S.getState().bankOa === 'ok', '剩余信息获取后：公户已带入');

  // ---- 2. 邀请法人 ----
  S.setScene(1); S.go('invite');
  v = S.inv();
  assert(!v.includes('需您自行准备') && !v.includes('全部可由 OA 自动带入') && v.includes('oa-plan one'), '邀请：自备为 0 项时不显示自备列');
  assert(!/prep-group[^"]*need/.test(v), '邀请：无高亮项');
  S.oaFetchAll(); await settle();
  st = S.getState();
  assert(st.lic.src === 'oa' && st.oa === 'ok' && st.contact === '13800138000', '邀请：执照与手机号已获取');
  v = S.inv();
  assert(v.includes('13800138000') && v.includes('已由 OA 获取'), '邀请：手机号完整展示且标记来源');
  assert(S.ready() === false && v.includes('刘伟'), '邀请：OA 营业执照法人不一致，需手动上传');
  S.doUpload('license', {files:[1], value:''}); await settle();
  assert(S.ready() === true, '邀请：手动上传最新营业执照后即可继续');

  // ---- 3. 法人本人 ----
  S.setScene(2); S.go('legal'); S.oaFetchAll(); await settle();
  v = S.lg();
  assert(S.ready() === false, '法人本人：OA 营业执照法人不一致时不可直接继续');
  assert(v.includes('OA 版本过旧') && v.includes('刘伟'), '法人本人：OA 营业执照提示版本过旧及法人不一致');
  S.doUpload('license', {files:[1], value:''}); await settle();
  v = S.lg();
  assert(S.ready() === true, '法人本人：手动上传最新营业执照后即可继续');
  assert(v.includes('预审通过，已提取单位名称'), '法人本人：营业执照重新上传后预审通过');
  assert(!/prep-group[^"]*need/.test(v), '法人本人：无高亮项');

  // ---- 4. 境外单位 ----
  S.setScene(3); S.go('overseas');
  v = S.os();
  assert(v.includes('需您自行准备（3 项）') && v.includes('该主体在 OA 中无可调取材料'), '境外：计划显示 3 项需自备、OA 无可取');
  assert((v.match(/prep-group[^"]*need/g) || []).length === 3, '境外：注册证书/单位代码/授权书 3 组高亮');
  S.oaFetchAll(); await settle();
  st = S.getState();
  assert(st.hub === 'ok' && st.lic.src === '' && st.oa === 'idle', '境外：OA 未带出任何材料');
  v = S.os();
  assert(v.includes('该主体在 OA 中无可调取材料') && v.includes('以下材料 OA 中没有'), '境外：展示 OA 无可调取材料与自备清单');
  assert(cnt(v, 'oa-plan-col need') === 1, '境外：自备分组仍显示');
  assert(S.ready() === false, '境外：仍需用户提供材料');

  // ---- 5. 对话分支 ----
  const qa = [['哪些信息能从 OA 获取', '从 OA 获取已有信息'], ['为什么授权书要自己准备', '签章原件'], ['打款怎么操作', '从 OA 获取已有信息']];
  S.setScene(1); S.go('agent');
  for (const [q, kw] of qa) assert(S.answer(q).includes(kw), '对话：' + q);
  S.setScene(3); S.go('overseas'); assert(S.answer('为什么 OA 获取不到').includes('OA 证照库'), '对话：为什么 OA 获取不到（境外）');

  console.log(fail ? 'FAILED ' + fail : 'ALL OK');
})();
