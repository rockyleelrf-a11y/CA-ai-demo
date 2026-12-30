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
['panel','drawerbg','drawerTitle','drawerSub','chatlog','chips','chatFab','chatPop','toast','caToast','unitName','caRoot','chatIn','aiBanner','aiBannerText','agreeMask'].forEach(id => { els[id] = mkEl(id); });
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
  caView, renderCA, caPersonNext, caQrClick, caPickMethod, caSwitchMethod, userCASubmit, caSubmitEnabled,
  openAgreement, caAgreeScroll, caAgreeAccept, closeAgreement, selectCA, openAI, updateBanner,
  getPhase:()=>caPhase, getMethod:()=>caMethod, getFlow:()=>caLegalFlow, caLegalQrClick, setPhase:p=>{caPhase=p}, setPage:p=>{page=p}, setEditInfo:v=>{editInfo=v}, setSpeed:v=>{caSpeed=v},
  getEl:id=>global.__getEl(id), info:()=>infoView(), inv:()=>inviteView(), ag:()=>agentView(),
  lig:()=>legalView(), os:()=>overseasView(), pf:()=>preflightRows(), failInfo, uploads,
  setUpload:(k,s,src)=>{uploads[k]={count:1,status:s,src:src||'upload'}},
  state:()=>({ca,page,route,caAgree,chatLog,contact,legalId,bankName,bankAccount}),
  setPay:v=>{payment=v}, getCaName:()=>ca
};`)();
const sleep = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL  ' + m); } };

(async () => {
  S.setSpeed(0.004);
  /* 1. 入口与弹窗 */
  ok(!h.includes('class="ai-pill"'), 'CA 卡片上的 AI认证顾问按钮已去掉');
  ok(h.includes('开始智能准备') && !h.includes('开始智能办理'), '入口文案为开始智能准备');
  ok(h.includes('width:min(1060px,100%);height:min(92vh,900px)'), 'AI 弹窗已放大');
  S.setScene(1);
  S.updateBanner();
  ok(els['aiBanner']._cls.has('on') && els['aiBannerText']._h.includes('AI 认证顾问已就绪'), '默认陕西CA 有智能准备入口');
  const bannerBefore=els['aiBannerText']._h;
  S.selectCA({dataset:{ca:'上海CA'},classList:{add(){},remove(){}}});
  ok(els['aiBanner']._cls.has('on') && els['aiBannerText']._h===bannerBefore, '切换上海CA 展示与陕西CA 相同内容');
  S.openAI();
  ok(els['drawerbg']._cls.has('open') && !els['toast'].textContent.includes('仅供演示'), '其他 CA 正常打开且无仅供演示 toast');
  S.selectCA({dataset:{ca:'亚数CA'},classList:{add(){},remove(){}}});
  ok(els['aiBannerText']._h===bannerBefore && !els['toast'].textContent.includes('仅供演示'), '切换亚数CA 同样展示一致内容且无 toast');
  S.selectCA({dataset:{ca:'陕西CA'},classList:{add(){},remove(){}}});
  S.openAI();
  ok(els['drawerbg']._cls.has('open'), '陕西CA 正常打开 AI 弹窗');
  S.setPage('info');

  /* 2. 小助手常见问题与思考态 */
  ok(JSON.stringify(S.state().chatLog) === '[]', '初始对话为空');
  S.ask('介绍下陕西CA');
  ok(S.state().chatLog.length === 2 && S.state().chatLog[1].thinking === true, '提问后先进入 AI 思考中状态');
  ok(els['chatlog']._h.includes('AI 正在思考中'), '思考中气泡已渲染');
  await sleep(1200);
  ok(S.state().chatLog[1].thinking === false && els['chatlog']._h.includes('陕西省数字证书认证中心股份有限公司'), '思考后返回介绍答案');
  for (const q of ['为什么要做认证','法定代表人需要做什么','认证审核需要多久','对公打款会退回吗']) {
    S.ask(q); await sleep(1200);
    ok(!S.state().chatLog[S.state().chatLog.length-1].thinking, '回答完成：' + q);
  }
  ok(els['chips']._h.includes('介绍下陕西CA') && els['chips']._h.includes('为什么要做认证')
    && els['chips']._h.includes('法定代表人需要做什么') && els['chips']._h.includes('认证审核需要多久')
    && els['chips']._h.includes('对公打款会退回吗'), '常见问题恰好为指定的 5 条');
  ok((els['chips']._h.match(/class="chip"/g)||[]).length === 5, '常见问题数量=5');

  /* 3. 预审页文案与高亮 */
  const info = S.info();
  ok(!info.includes('需邀请法人或走经办人'), '去掉需邀请法人或走经办人标签');
  ok(info.includes('统一社会信用代码</label><strong>91610113MA7K8X2Q3A<span class="src hi">公开登记</span>'), '信用代码只保留公开登记');
  ok(!info.includes('置信度高') && !info.includes('营业执照有效期至'), '去掉置信度与有效期说明');
  S.setEditInfo(true); ok(S.info().includes('id="editCode"'), '信息有误编辑的是统一社会信用代码'); S.setEditInfo(false);
  S.go('invite');
  const inv = S.inv();
  ok(inv.includes('当前认证方式：邀请法定代表人办理') && !inv.includes('点下方「✦ 从 OA 获取已有信息」'), '预审页只保留当前认证方式，去掉 AI 图标与描述文字');
  ok(inv.includes('您可以使用AI一键查询OA数据获取组织证照、法定代表人档案与财务主数据，获取不到的材料需您自行提供。'), 'oaHub 描述已替换');
  ok(S.pf().includes('营业执照未上传，请准备材料') && S.pf().includes('请完善法定代表人联系方式'), '未上传时预检提示已修改');
  ok(inv.includes('带入信息并前往认证') && !inv.includes('带入信息并前往 CA'), '按钮文案已修改');
  S.oaFetchAll(); await sleep(3600);
  ok(S.inv().includes('value="13800138000"'), 'OA 带入手机号不掩码');
  S.setPage('invite'); const f = S.failInfo('license');
  ok(f.bad.length === 1 && f.bad[0] === '信息一致性', '失败时只保留信息一致性问题');
  S.setUpload('license','fail','upload');
  const invFail = S.inv();
  ok(invFail.includes('刘伟'), '失败文案保留');
  ok(invFail.includes('fail-box') && invFail.indexOf('AI 建议') > invFail.indexOf('预审未通过'), 'AI建议与预审未通过放到一起');
  ok(h.includes('.chk.bad{grid-column:1/-1;color:#b52c24;font-size:14px'), '失败项放大突出显示');
  S.setUpload('license','pass','oa');
  S.go('agent'); S.oaFetchAll(); await sleep(3600);
  ok(S.ag().includes('value="610113197805120013"'), 'OA 带入法人证件号不掩码');
  ok(S.ag().includes('value="129912345678901"'), '默认 CA 向公司打款，OA 带入公户账号不掩码');

  /* 4. 个人身份认证 → 二维码 → 单位认证 → 手动提交 → 审核 */
  S.setScene(1); S.go('invite'); S.oaFetchAll(); await sleep(3600);
  ok(!S.ready() && S.inv().includes('刘伟'), 'OA 营业执照法人不一致，预审不通过');
  S.doUpload('license', {files:[1], value:''}); await sleep(1300);
  ok(S.ready(), '手动上传最新营业执照后预审就绪');
  S.goCA();
  ok(S.getPhase() === 'person', '先进入个人身份认证页');
  let v = S.caView();
  ok(v.includes('请先完成个人身份认证') && v.includes('腾讯云人脸识别认证') && v.includes('炫彩人脸识别认证'), '个人身份认证页复刻要点');
  ok(!v.includes('陕西CA'), '个人页无陕西CA文案');
  await sleep(450);
  ok(els['caPName'].value === '陈晓明' && els['caPId'].value === '610103199205124562', '自动填入操作人姓名与证件号');
  ok(els['caNextBtn'].disabled === false, '填入后下一步可点击');
  S.caPersonNext();
  ok(S.getPhase() === 'qr' && S.caView().includes('演示：点击二维码模拟已扫码'), '点击确认后显示二维码');
  S.caQrClick();
  ok(S.getPhase() === 'scanned' && S.caView().includes('已扫码，请在手机上完成人脸识别'), '点击二维码显示已扫码');
  S.caQrClick();
  ok(S.getPhase() === 'personDone' && S.caView().includes('身份核验成功'), '再次点击显示认证成功');
  await sleep(300);
  ok(['filling', 'filled'].includes(S.getPhase()), '随后跳转单位认证页并开始填充');
  await sleep(900);
  ok(S.getPhase() === 'filled', 'AI 填充完成后停在 filled，不会自动提交');
  v = S.caView();
  ok(!v.includes('陕西CA'), '单位认证页无陕西CA文案');
  ok(v.includes('您正在访问数字证书办理页面') && v.includes('组织类型') && v.includes('邀请法定代表人办理'), '单位认证页蓝色风格与办理方式');
  ok(v.includes('我已仔细阅读并充分理解') && v.includes('云证书电子认证服务协议'), '协议阅读保留');
  ok(v.includes('caAgreeCb') && v.includes('caSubmitBtn'), '手动勾选与提交按钮存在');
  S.userCASubmit();
  ok(S.getPhase() === 'filled', '未勾选协议时点击提交不会提交');
  S.openAgreement('service');
  ok(els['agreeMask']._cls.has('open') && els['caAgreeOkBtn'].disabled === true, '全文阅读弹窗打开且未读到底不可同意');
  S.caAgreeScroll({scrollTop:9999,clientHeight:100,scrollHeight:1000});
  ok(els['caAgreeOkBtn'].disabled === false, '滚动到底部后可同意');
  S.caAgreeAccept();
  ok(S.state().caAgree.checked === true && S.caSubmitEnabled(), '阅读后自动勾选且提交按钮启用');
  S.userCASubmit();
  await sleep(60);
  ok(S.getPhase() === 'review', '手动提交后进入审核态');
  v = S.caView();
  ok(v.includes('审核通过') && v.includes('等待法定代表人确认') && v.includes('基本信息已审核通过，需法定代表人同意本次证书申请'), '邀请法人：单位基本信息自动审核通过，停在等待法人确认');
  ok(!v.includes('陕西CA'), '审核态无陕西CA文案');

  /* 5. 经办人办理 → 审核态：默认 caToCompany 停在等待平台打款，切换 companyToCA 停在请向平台打款 */
  S.closeCA();
  S.setScene(1); S.go('agent');
  S.setUpload('auth','pass','upload'); S.oaFetchAll(); await sleep(3600);
  S.doUpload('license', {files:[1], value:''}); await sleep(1300);
  ok(S.ready(), '经办人预审就绪');
  S.goCA(); await sleep(450);
  S.caPersonNext(); S.caQrClick(); S.caQrClick(); await sleep(950);
  S.openAgreement('privacy'); S.caAgreeScroll({scrollTop:9999,clientHeight:100,scrollHeight:1000}); S.caAgreeAccept();
  ok(S.getPhase() === 'filled' && S.getMethod() === 'agent', '经办人单位页填充完成');
  ok(S.caView().includes('129912345678901') && S.caView().includes('AI助手已自动带入以下信息'), '经办人默认 caToCompany：认证页带入公司对公账户');
  S.userCASubmit();
  ok(S.getFlow() === 'qr' && S.caView().includes('意愿校验双录'), '经办人提交后弹出意愿校验双录二维码');
  S.caLegalQrClick();
  ok(S.getFlow() === 'scanned', '经办人点击二维码显示已扫码（双录未完成）');
  await sleep(600);
  ok(S.getFlow() === 'scanned' && S.getPhase() !== 'review', '经办人扫码后停留在已扫码，需再点击页面完成双录');
  S.caLegalQrClick();
  ok(S.getPhase() === 'submitting', '经办人再次点击后开始提交审核');
  await sleep(600);
  ok(S.getPhase() === 'review', '经办人双录成功后进入审核态');
  v = S.caView();
  ok(v.includes('审核通过') && v.includes('等待平台打款') && v.includes('129912345678901'), '经办人默认 caToCompany：单位信息与授权书自动通过，停在等待平台打款并展示公户');
  ok(!v.includes('陕西CA'), '经办人审核态无陕西CA文案');
  /* 5b. companyToCA：停在请向平台打款并含 ¥0.01 */
  S.closeCA();
  S.setScene(1); S.go('agent'); S.setPay('companyToCA');
  S.setUpload('auth','pass','upload'); S.oaFetchAll(); await sleep(3600);
  S.doUpload('license', {files:[1], value:''}); await sleep(1300);
  S.goCA(); await sleep(450);
  S.caPersonNext(); S.caQrClick(); S.caQrClick(); await sleep(950);
  S.openAgreement('privacy'); S.caAgreeScroll({scrollTop:9999,clientHeight:100,scrollHeight:1000}); S.caAgreeAccept();
  S.userCASubmit(); S.caLegalQrClick(); S.caLegalQrClick(); await sleep(600);
  v = S.caView();
  ok(v.includes('审核通过') && v.includes('请向平台打款') && v.includes('打款预计15分钟内自动完成'), '经办人 companyToCA：单位信息与授权书自动通过，停在请向平台打款');
  ok(v.includes('授权书') && v.includes('账户名称：') && v.includes('0.01'), '请向平台打款页含授权书与平台打款账户');
  ok(!v.includes('陕西CA'), '经办人 companyToCA 审核态无陕西CA文案');

  console.log('pass=' + pass + ' fail=' + fail);
  process.exit(fail ? 1 : 0);
})();
