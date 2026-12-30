const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const h = fs.readFileSync(path.join(root, 'demo', 'ca-ai-auth-demo-v2.html'), 'utf8');
const js = h.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1].replace('resetState();', '');

let els = {};
function mkEl(id) {
  const cls = new Set();
  const e = {
    id, value: '', checked: false, textContent: '', innerHTML: '', scrollTop: 0, scrollHeight: 999, clientHeight: 100,
    offsetWidth: 1, disabled: false, style: {}, _h: '',
    classList: {
      add: (...c) => c.forEach(x => cls.add(x)),
      remove: (...c) => c.forEach(x => cls.delete(x)),
      toggle: (c, on) => { if (on === undefined) on = !cls.has(c); on ? cls.add(c) : cls.delete(c); return on; },
      contains: c => cls.has(c)
    },
    closest: () => ({ classList: { add() {}, remove() {}, toggle() {} } }),
    _cls: cls
  };
  Object.defineProperty(e, 'innerHTML', { set(v) { this._h = v; parseIds(v); }, get() { return this._h || ''; } });
  return e;
}
function parseIds(html) { for (const m of String(html).matchAll(/<[^>]*?id="([^"]+)"[^>]*>/g)) { if (!els[m[1]]) els[m[1]] = mkEl(m[1]); if (/\sdisabled(?:="")?[\s>\/]/.test(m[0])) els[m[1]].disabled = true; } }
['panel','drawerbg','drawerTitle','drawerSub','chatlog','chips','chatFab','chatPop','toast','caToast','unitName','caRoot','chatIn','aiBanner','aiBannerText','agreeMask','letterMask','homeRoot','homeCertHint','homeCompanyName'].forEach(id => { els[id] = mkEl(id); });
global.document = {
  getElementById: id => (els[id] !== undefined ? els[id] : null),
  createElement: () => mkEl('tmp'),
  body: { appendChild() {}, removeChild() {} },
  querySelectorAll: () => []
};
global.navigator = {};
global.__getEl = id => (els[id] !== undefined ? els[id] : null);
const S = new Function(js + `;return {
  setScene:v=>{scene=v;resetState()}, go, render, ready, oaFetchAll, doUpload, goCA, closeCA, ask, answer,
  caView, renderCA, caPersonNext, caQrClick, caPickMethod, userCASubmit, caSubmitEnabled,
  caAgreeClick, openAgreement, caAgreeScroll, caAgreeAccept, closeAgreement, selectCA, openAI, closeAI, updateBanner,
  enterApp, showHome, openLetterView, closeLetterView, matBody, caLegalQrClick, caSetPay, changeScene,
  getPhase:()=>caPhase, getMethod:()=>caMethod, getFlow:()=>caLegalFlow, setSpeed:v=>{caSpeed=v},
  setPage:p=>{page=p}, setEditInfo:v=>{editInfo=v}, setUpload:(k,s,src)=>{uploads[k]={count:1,status:s,src:src||'upload'}},
  state:()=>({ca,page,route,caAgree,chatLog,contact,legalId,bankName,bankAccount,payment,homeCertified}),
  getEl:id=>global.__getEl(id), info:()=>infoView(), inv:()=>inviteView(), ag:()=>agentView(), lig:()=>legalView()
};`)();
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL  ' + m); } };

(async () => {
  S.setSpeed(0.004);
  /* 1. 前置首页 */
  ok(h.includes('id="homeRoot"') && h.includes('立即认证') && h.includes('认证法人单位'), '首页前置页面与立即认证入口存在');
  ok(!h.includes('众泰') && h.includes('id="homeCompanyName">众畅科技有限公司'), '首页公司名已修正为众畅科技有限公司');
  ok(h.includes('我的待办') && h.includes('系统帮助手册') && h.includes('ukey远程监控') && h.includes('常用功能') && h.includes('用户账号：100****0013') && h.includes('人事入员工档案信息更新'), '首页按 Figma 4:162 还原核心模块');
  const homeHtml = (h.match(/<div class="home-root" id="homeRoot">[\s\S]*?<header class="topbar">/) || [''])[0];
  ok((homeHtml.match(/onclick=/g) || []).length === 1 && homeHtml.includes('class="home-cert-btn" onclick="enterApp()">立即认证</button>'), '首页仅「立即认证」按钮可点击');
  S.changeScene(3);
  ok(els['homeCompanyName'].textContent === 'Northstar Pacific Holdings Ltd.', '切换场景后首页公司名同步更新');
  S.changeScene(1);
  ok(els['homeCompanyName'].textContent === '众畅科技有限公司', '切回经办人场景首页公司名恢复众畅科技有限公司');
  S.showHome();
  ok(!els['homeRoot']._cls.has('hidden'), '初始显示前置首页');
  S.enterApp();
  ok(els['homeRoot']._cls.has('hidden'), '点击立即认证进入证书申请页');

  /* 2. 三个 CA 内容一致、无 toast */
  const banner = '<b>AI 认证顾问已就绪</b><span>自动查询单位登记信息、推荐办理方式、预审材料，并把确认后的信息预填到认证页面，减少进入认证后的返工。</span>';
  for (const name of ['陕西CA','上海CA','亚数CA']) {
    S.selectCA({dataset:{ca:name},classList:{add(){},remove(){}}});
    ok(els['aiBannerText']._h === banner && !els['toast'].textContent.includes('仅供演示'), name + ' 展示相同内容且无 toast');
    S.openAI();
    ok(els['drawerbg']._cls.has('open') && els['drawerTitle']._h.includes('AI 认证顾问') && !els['drawerSub'].textContent, name + ' 打开同一套 AI 流程');
    ok(S.answer('介绍下陕西CA').includes('陕西省数字证书认证中心股份有限公司'), name + ' 介绍答案一致');
    S.closeAI();
  }

  /* 3. 跳转自动定位顶部 + 默认打款方式 */
  S.setScene(1); S.go('invite');
  els['panel'].scrollTop = 560;
  S.go('agent');
  ok(els['panel'].scrollTop === 0, '切换下一步页面自动滚动到顶部');
  ok(S.state().payment === 'caToCompany', '默认选中 CA 向公司打款');
  ok(S.ag().includes('class="radioOption on" onclick="setPayment(\'caToCompany\')"'), 'CA 向公司打款单选项为 on');

  /* 4. OA 进度展示在 OA 可自动获取卡片内且简洁 */
  const before = S.ag();
  S.oaFetchAll();
  const mid = S.ag();
  ok(mid.includes('调取中') && mid.includes('oa-chip run'), '获取中进度显示在 OA 可自动获取卡片');
  ok(!mid.includes('oa-hub-tools') && !mid.includes('oa.mcp.connect') && !mid.includes('调用中…'), '不再显示独立工具调用进度');
  await sleep(3200);
  const after = S.ag();
  ok(after.includes('✓ 已获取') && after.includes('已调取 · 预审未通过，需更新'), 'OA 获取后营业执照标记需更新（法人不一致）');
  ok(after.includes('OA 版本过旧 · 需重新上传'), '营业执照卡片显示 OA 版本过旧标签');
  ok(after.includes('法定代表人识别为') && after.includes('刘伟') && after.includes('与登记信息') && after.includes('王建国') && after.includes('不一致'), 'OA 营业执照预审不通过：法人不一致');
  ok(!S.ready(), 'OA 营业执照未通过时不可继续');
  S.doUpload('license', {files:[1], value:''});
  ok(S.ag().includes('AI 正在识别并逐项检查'), '手动上传最新营业执照进入 AI 识别');
  await sleep(1300);
  ok(S.ag().includes('预审通过，已提取单位名称、信用代码、法定代表人'), '手动重新上传后营业执照核验通过');
  ok(after.includes('需法定代表人签字并加盖公章，OA 无签章原件') && !after.includes('需您自行准备（1 项）'), '经办人：授权书提示移入第 3 项，OA 区不再重复展示需自备列');
  S.setScene(1); S.go('invite');
  ok(S.inv().includes('oa-plan one') && !S.inv().includes('需您自行准备'), '邀请：自备为 0 项时不显示自备列');

  /* 5. 预审问题与结果前置、成功项左对齐放下面 */
  S.setScene(1); S.go('agent'); S.setUpload('license','fail','upload');
  const agFail = S.ag();
  ok(agFail.includes('class="fail-box"') && !agFail.includes('<div class="checks">'), '预审失败仅展示精简错误信息，不显示绿色通过项');
  ok(agFail.includes('<b>预审未通过：</b>法定代表人识别为') && agFail.includes('刘伟'), '失败时突出法人不一致问题');
  ok(h.includes('.checks{display:flex;flex-direction:column;gap:5px'), '核验成功项左对齐纵向排列');

  /* 6. 授权书改为下载模板 + 查看弹窗，去掉三行说明 */
  S.setScene(1); S.go('agent');
  const ag2 = S.ag();
  ok(ag2.includes('查看并下载授权委托书') && !ag2.includes('下载AI预填授权书模板') && !ag2.includes('✦ AI 预填授权书'), '授权书入口合并为查看并下载授权委托书按钮');
  ok(!ag2.includes('class="letter"') && !ag2.includes('法定代表人姓名、证件号：已从'), '授权书不再内联展开，去掉三行说明');
  S.openLetterView();
  ok(els['letterMask']._cls.has('open') && els['letterMask']._h.includes('法定代表人授权委托书') && els['letterMask']._h.includes('下载授权书 PDF') && !els['letterMask']._h.includes('class="lt-bar"'), '点击查看弹出 A4 授权书预览弹窗且无重复内联按钮');
  S.closeLetterView();

  /* 7. 协议勾选弹窗全文阅读 + 退出关闭 AI 顾问弹窗 */
  S.setScene(1); S.go('invite'); S.oaFetchAll(); await sleep(3200);
  S.doUpload('license', {files:[1], value:''}); await sleep(1300);
  ok(S.ready(), '邀请法人预审就绪（OA 营业执照未过 → 手动上传最新后通过）');
  S.goCA(); await sleep(450);
  S.caPersonNext(); S.caQrClick(); S.caQrClick(); await sleep(950);
  ok(S.getPhase() === 'filled', '单位页填充完成');
  let v = S.caView();
  ok(v.includes('onclick="caAgreeClick(event)"'), '勾选协议触发弹窗而非直接勾选');
  S.caAgreeClick({preventDefault(){},target:{checked:false}});
  ok(els['agreeMask']._cls.has('open') && els['agreeMask']._h.includes('《云证书电子认证服务协议》等2份文件') && els['caAgreeOkBtn'].disabled, '点击勾选弹出全文阅读且需滚动到底');
  S.caAgreeScroll({scrollTop:9999,clientHeight:100,scrollHeight:1000});
  S.caAgreeAccept();
  ok(S.state().caAgree.checked === true && S.caSubmitEnabled(), '阅读全文同意后勾选并可提交');
  S.openAI();
  ok(els['drawerbg']._cls.has('open'), 'AI 顾问弹窗打开');
  S.closeCA();
  ok(!els['drawerbg']._cls.has('open') && !els['chatPop']._cls.has('open'), '退出认证页同时关闭 AI 顾问与小助手弹窗');

  /* 8. 法人本人办理：OA 营业执照法人不一致 → 手动上传最新通过 → 无法定代表人确认区 → 双录二次点击 → 停留在签发成功页 */
  S.setScene(2); S.go('legal'); S.oaFetchAll(); await sleep(3200);
  ok(!S.ready(), '法人本人：OA 营业执照未通过时不可继续');
  v = S.lig();
  ok(v.includes('OA 版本过旧'), '法人本人：OA 营业执照提示版本过旧需重新上传');
  S.doUpload('license', {files:[1], value:''}); await sleep(1300);
  ok(S.ready(), '法人本人：手动上传最新营业执照后核验通过，预审就绪');
  v = S.lig();
  ok(v.includes('预审通过，已提取单位名称'), '法人本人：上传最新营业执照后显示预审通过');
  S.goCA(); await sleep(450);
  S.caPersonNext(); S.caQrClick(); S.caQrClick(); await sleep(950);
  ok(S.getPhase() === 'filled' && S.getMethod() === 'legal', '法人本人单位页填充完成');
  ok(!S.caView().includes('class="ca-ai"') && !S.caView().includes('AI 认证顾问'), '认证页面不显示 AI 助手进度面板');
  v = S.caView();
  ok(!v.includes('法定代表人确认') && !v.includes('法定代表人确认方式'), '法人本人办理无法定代表人确认区域');
  S.openAgreement('all'); S.caAgreeScroll({scrollTop:9999,clientHeight:100,scrollHeight:1000}); S.caAgreeAccept();
  S.setSpeed(0.25);
  S.userCASubmit();
  ok(S.getFlow() === 'qr' && S.caView().includes('用户意愿确认') && S.caView().includes('打开手机扫一扫'), '提交后显示意愿确认二维码');
  S.caLegalQrClick();
  ok(S.getFlow() === 'scanned' && S.caView().includes('已扫码，请完成双录'), '点击二维码显示已扫码（尚未完成双录）');
  await sleep(300);
  ok(S.getFlow() === 'scanned', '扫码后不自动完成双录，需再次点击页面');
  S.caLegalQrClick();
  ok(S.getFlow() === 'applying' && S.caView().includes('认证成功，证书申请中…') && S.caView().includes('认证ID：293810982932938293'), '再次点击后双录成功，显示认证成功、证书申请中');
  await sleep(420);
  ok(S.getFlow() === 'success' && S.caView().includes('证书申请成功') && S.caView().includes('证书已签发'), '随后显示证书申请成功');
  await sleep(500);
  ok(S.getFlow() === 'success' && els['caRoot']._cls.has('open') && els['homeRoot']._cls.has('hidden'), '证书签发成功后停留在签发成功页面，不自动跳转首页');
  ok(S.state().homeCertified === true && els['homeCertHint'].textContent.includes('待认证 0'), '成功后首页待认证更新为 0');
  ok(S.caView().indexOf('等待法定代表人确认') < 0, '法人本人办理不出现等待法人确认状态');

  /* 9. 经办人办理：提交后增加意愿校验双录，默认 caToCompany 停在等待平台打款；切换 companyToCA 停在请向平台打款 */
  S.setScene(1); S.go('agent'); S.oaFetchAll(); await sleep(3200);
  S.doUpload('license', {files:[1], value:''}); await sleep(1300);
  S.setUpload('auth','pass','upload');
  ok(S.ready(), '经办人预审就绪');
  S.goCA(); await sleep(900);
  S.caPersonNext(); S.caQrClick(); S.caQrClick(); await sleep(1200);
  ok(S.getPhase() === 'filled' && S.getMethod() === 'agent', '经办人单位页填充完成');
  ok(S.caView().includes('129912345678901') && S.caView().includes('AI助手已自动带入以下信息'), '认证页默认带入 OA 对公收款账户');
  S.openAgreement('all'); S.caAgreeScroll({scrollTop:9999,clientHeight:100,scrollHeight:1000}); S.caAgreeAccept();
  S.userCASubmit();
  ok(S.getFlow() === 'qr' && S.caView().includes('意愿校验双录') && S.caView().includes('打开手机扫一扫'), '经办人提交后弹出意愿校验双录二维码');
  S.caLegalQrClick();
  ok(S.getFlow() === 'scanned' && S.caView().includes('已扫码，请完成双录'), '经办人点击二维码显示已扫码（双录未完成）');
  await sleep(350);
  ok(S.getFlow() === 'scanned' && S.getPhase() !== 'review', '经办人扫码后停留在已扫码，需再点击页面完成双录');
  S.caLegalQrClick();
  ok(S.getPhase() === 'submitting' && S.getFlow() === '', '经办人再次点击后完成双录，进入提交审核');
  await sleep(350);
  ok(S.getPhase() === 'review' && S.caView().includes('等待平台打款') && S.caView().includes('129912345678901'), '经办人 caToCompany 停留在等待平台打款状态并显示公户');
  S.closeCA(); S.setScene(1); S.go('agent'); S.oaFetchAll(); await sleep(3200);
  S.doUpload('license', {files:[1], value:''}); await sleep(1300);
  S.setUpload('auth','pass','upload');
  S.goCA(); await sleep(900);
  S.caPersonNext(); S.caQrClick(); S.caQrClick(); await sleep(1200);
  S.caSetPay('companyToCA');
  ok(S.caView().includes('0.01') && S.state().payment === 'companyToCA', '认证页内切换为我司向平台打款后展示 ¥0.01');
  S.openAgreement('all'); S.caAgreeScroll({scrollTop:9999,clientHeight:100,scrollHeight:1000}); S.caAgreeAccept();
  S.userCASubmit(); S.caLegalQrClick(); S.caLegalQrClick(); await sleep(350);
  ok(S.getPhase() === 'review' && S.caView().includes('请向平台打款') && S.caView().includes('0.01'), '经办人 companyToCA 停留在请向平台打款状态并显示 ¥0.01');

  console.log('pass=' + pass + ' fail=' + fail);
  process.exit(fail ? 1 : 0);
})();
