/* ================= 认证流程：个人身份认证（二维码） → 单位认证（蓝色，手动提交） → 审核状态 ================= */
let caToastT=0;
function caToast(s){const t=$('caToast');if(!t)return;t.textContent=s;t.style.display='block';clearTimeout(caToastT);caToastT=setTimeout(()=>{t.style.display='none'},2400)}
const caSleep=ms=>new Promise(r=>setTimeout(r,Math.max(0,ms*caSpeed)));
const caEl=id=>document.getElementById(id);
function caCls(id,c,on){const el=caEl(id);if(el)el.classList.toggle(c,on!==false)}
function caSetText(id,v){const el=caEl(id);if(el)el.textContent=v}
function caFlash(id){const el=caEl(id);if(!el)return;el.classList.remove('flash');void el.offsetWidth;el.classList.add('flash')}
let caMethod='';      /* 单位认证办理方式：'legal' | 'invite' | 'agent' */
let caPersonFilled=false,caPersonMethodIdx=0;
let caAgree={open:false,doc:'',read:false,checked:false};
function caMethodName(m){return {legal:'法定代表人本人办理',invite:'邀请法定代表人办理',agent:'经办人办理'}[m]||'经办人办理'}
function caNotice(){return '<div class="ca-notice"><span class="ca-warn-ic">!</span><div><b>重要提示：</b>您正在办理数字证书，该证书用于电子签名，其电子签名与手写签名具有同等法律效力。基础级证书，不得用于涉及生命健康、财产权益等高风险活动。</div></div>'}
function caAiPanel(msg,steps,doneCnt){
  const casts=steps.map((l,i)=>'<div class="cast'+(i<doneCnt?' done':i===doneCnt?' run':'')+'" id="cast'+i+'"><i></i><span>'+l+'</span></div>').join('');
  return '<aside class="ca-ai"><div class="ca-ai-h"><span class="ca-ai-ic">✦</span><b>AI 认证顾问</b><span class="ca-ai-n" id="caAiCnt">'+doneCnt+'/'+steps.length+'</span></div><div class="ca-ai-msg" id="caAiMsg">'+msg+'</div><div class="ca-ai-steps">'+casts+'</div><div class="ca-ai-foot">信息来自预审结果 · 模拟认证页面</div></aside>';
}
function caSvgQr(){
  const N=21,cell=8,size=N*cell;let rects='';
  const finder=(x,y)=>{let s='';for(let i=0;i<7;i++)for(let j=0;j<7;j++){const on=(i===0||i===6||j===0||j===6||(i>=2&&i<=4&&j>=2&&j<=4));if(on)s+='<rect x="'+((x+j)*cell)+'" y="'+((y+i)*cell)+'" width="'+cell+'" height="'+cell+'"/>';}return s};
  rects+=finder(0,0)+finder(14,0)+finder(0,14);
  let seed=1337;const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed%100};
  for(let i=0;i<N;i++)for(let j=0;j<N;j++){
    if((i<8&&j<8)||(i<8&&j>12)||(i>12&&j<8))continue;
    if(rnd()<48)rects+='<rect x="'+(j*cell)+'" y="'+(i*cell)+'" width="'+cell+'" height="'+cell+'"/>';
  }
  return '<svg viewBox="0 0 '+size+' '+size+'" xmlns="http://www.w3.org/2000/svg"><rect width="'+size+'" height="'+size+'" fill="#fff"/><g fill="#1b2738">'+rects+'</g></svg>';
}
async function typeSimple(id,text,run){
  const el=caEl(id);if(!el)return;
  const wrap=el.closest?el.closest('.person-field'):null;
  if(wrap)wrap.classList.add('typing');
  el.value='';
  for(const ch of String(text||'')){if(run!==caRun)return;el.value+=ch;await caSleep(24)}
  if(wrap)wrap.classList.remove('typing');
  await caSleep(120);
}
function goCA(){
  if(!ready())return;
  caMethod=(route==='invite')?'invite':(route==='legal'?'legal':'agent');
  caPersonFilled=false;caPersonMethodIdx=0;caAgree={open:false,doc:'',read:false,checked:false};
  caPhase='person';renderCA();const root=$('caRoot');if(root)root.scrollTop=0;runPersonFill();
}
function closeCA(){
  caRun++;caPhase='';caMethod='';caPersonFilled=false;caAgree={open:false,doc:'',read:false,checked:false};
  const am=$('agreeMask');if(am){am.classList.remove('open');am.innerHTML=''}
  const root=$('caRoot');if(root){root.classList.remove('open');root.innerHTML=''}
  if(page&&page!=='loading'&&page!=='unavailable')render();
}
function renderCA(){
  const root=$('caRoot');if(!root)return;
  const sc=root.scrollTop||0;
  root.classList.add('open');
  root.innerHTML=caView();
  root.scrollTop=(caPhase==='person'||caPhase==='filling'||caPhase==='review')?0:Math.min(sc,140);
}
function caView(){
  if(caPhase==='person'||caPhase==='qr'||caPhase==='scanned'||caPhase==='personDone')return caPersonView();
  return caUnitView();
}
/* ---------- 个人身份认证页 ---------- */
function caPersonView(){
  const top='<div class="ca-top"><div class="ca-top-l"><span class="ca-link" onclick="closeCA()" style="margin-left:0">‹ 关闭</span></div><div class="ca-top-c">您正在访问数字证书办理页面</div><div class="ca-top-r"><span class="ca-globe">🌐</span>简体中文</div></div>';
  const steps=['自动带入操作人姓名与证件号','人脸识别确认','进入单位认证'];
  let body='',done=0,msg='';
  if(caPhase==='person'){
    body='<div class="person-card">'
      +'<div class="person-hero"><div><b>请先完成个人身份认证，认证过程中将收集您的如下信息：</b><ul><li>姓名、证件号</li><li>人像图像或视频（仅人脸识别获取）</li></ul></div><div class="person-avatar"></div></div>'
      +'<div class="person-label">认证方式（任选一种方式认证成功即可）：</div>'
      +'<div class="person-methods">'
      +'<div class="person-method'+(caPersonMethodIdx===0?' on':'')+'" id="caPM0" onclick="caPersonMethod(0)">'+(caPersonMethodIdx===0?'<span class="pm-dot">✓</span>':'')+'腾讯云人脸识别认证</div>'
      +'<div class="person-method'+(caPersonMethodIdx===1?' on':'')+'" id="caPM1" onclick="caPersonMethod(1)">'+(caPersonMethodIdx===1?'<span class="pm-dot">✓</span>':'')+'炫彩人脸识别认证</div>'
      +'</div>'
      +'<div class="person-fields">'
      +'<div class="person-field"><label>真实姓名：</label><input id="caPName" value="" readonly></div>'
      +'<div class="person-field"><label>证件号：</label><input id="caPId" value="" readonly></div>'
      +'<button class="person-next'+(caPersonFilled?' pulse':'')+'" id="caNextBtn" '+(caPersonFilled?'':'disabled')+' onclick="caPersonNext()">下一步</button>'
      +'<span class="person-overseas" onclick="caToast(\'港澳台及海外用户认证为演示入口，请按当前流程继续\')">港澳台及海外用户，点击此处认证</span>'
      +'</div></div>';
    done=caPersonFilled?1:0;
    msg=caPersonFilled?'<b>已自动带入操作人姓名与证件号</b>，请核对无误后点击「下一步」生成认证二维码。':'正在自动带入操作人姓名与证件号…';
  }else if(caPhase==='qr'||caPhase==='scanned'){
    const scanned=caPhase==='scanned';
    body='<div class="person-card"><div class="qr-box">'
      +'<div style="font-size:15px;font-weight:700;color:#1f2733;margin-bottom:6px">请完成人脸识别认证</div>'
      +'<div class="qr-sub" style="margin-top:0">请使用微信或支付宝扫一扫，完成本人人脸识别</div>'
      +'<div class="qr-frame'+(scanned?' scanned':'')+'" id="caQr" onclick="caQrClick()">'+caSvgQr()+'</div>'
      +'<div class="qr-tip">'+(scanned?'已扫码，请在手机上完成人脸识别':'演示：点击二维码模拟已扫码')+'</div>'
      +'<div class="qr-sub">'+(scanned?'演示：再次点击二维码模拟认证成功':'真实环境下扫码后由手机端采集人脸识别信息')+'</div>'
      +'</div></div>';
    done=2;msg=scanned?'<b>已扫码</b>，等待手机端完成人脸识别（演示：再次点击二维码）。':'二维码已生成，点击二维码可模拟扫码与认证成功。';
  }else{
    body='<div class="person-card"><div class="qr-done"><div class="ic">✓</div><div style="font-size:18px;font-weight:700">个人身份认证成功</div><p style="font-size:12px;color:#718096">正在进入单位认证页面…</p></div></div>';
    done=3;msg='<b>个人身份认证成功</b>，正在进入单位认证页面并自动填充单位信息…';
  }
  return '<div class="ca-page">'+top+'<div class="person-wrap">'+caNotice()+body+'</div>'+caAiPanel(msg,steps,done)+'</div>';
}
async function runPersonFill(){
  const run=++caRun,r=cur();
  await typeSimple('caPName',r.applicant,run);
  if(run!==caRun||caPhase!=='person')return;
  await typeSimple('caPId',sysId(),run);
  if(run!==caRun||caPhase!=='person')return;
  caPersonFilled=true;
  const btn=caEl('caNextBtn');if(btn){btn.disabled=false;btn.classList.add('pulse')}
  const msg=caEl('caAiMsg');if(msg)msg.innerHTML='<b>已自动带入操作人姓名与证件号</b>，请核对无误后点击「下一步」生成认证二维码。';
  const cnt=caEl('caAiCnt');if(cnt)cnt.textContent='1/3';
  const cast=caEl('cast0');if(cast)cast.classList.add('done');
  const c1=caEl('cast1');if(c1)c1.classList.add('run');
}
function caPersonMethod(i){
  if(caPhase!=='person')return;
  caPersonMethodIdx=i;
  caCls('caPM0','on',i===0);caCls('caPM1','on',i===1);
  const d0=caEl('caPM0'),d1=caEl('caPM1');
  if(d0)d0.innerHTML=(i===0?'<span class="pm-dot">✓</span>':'')+'腾讯云人脸识别认证';
  if(d1)d1.innerHTML=(i===1?'<span class="pm-dot">✓</span>':'')+'炫彩人脸识别认证';
}
function caPersonNext(){
  if(!caPersonFilled)return caToast('正在自动带入操作人信息，请稍候');
  caPhase='qr';renderCA();caToast('认证二维码已生成');
}
function caQrClick(){
  if(caPhase==='qr'){
    caPhase='scanned';renderCA();
    caToast('已扫码，请在手机上完成人脸识别（演示：再次点击二维码）');
  }else if(caPhase==='scanned'){
    caPhase='personDone';renderCA();caToast('个人身份认证成功，正在进入单位认证…');
    setTimeout(()=>{
      if(caPhase!=='personDone')return;
      caPhase='filling';renderCA();runUnitFill();
    },1100*caSpeed);
  }
}
/* ---------- 单位认证页 ---------- */
function caFields(){
  const r=cur(),ovs=route==='overseas';
  const out=[['caF_name','组织名称',r.unit]];
  if(ovs)out.push(['caF_regcode','单位注册代码',unitCode]);
  else out.push(['caF_code','统一社会信用代码',r.code]);
  out.push(['caF_rep','法定代表人',r.rep]);
  return out;
}
function caFieldsHtml(filled){
  return caFields().map(f=>'<div class="caf'+(filled?' filled':'')+'" id="caf_'+f[0].slice(4)+'"><label><i>*</i>'+f[1]+'</label><input id="'+f[0]+'" readonly value="'+(filled?esc(f[2]):'')+'"><span class="caf-ok">✓</span></div>').join('');
}
function caCopyPay(){
  const t='对公收款账户\n账户名称：'+CA_BANK.name+'\n银行账号：'+CA_BANK.account+'\n开户银行：'+CA_BANK.bank+'\n联行号：'+CA_BANK.cnaps+'\n汇款备注：'+CA_BANK.memo+'\n汇款金额：'+CA_BANK.amount;
  const done=()=>caToast('打款信息已复制，可发送给财务');
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(done,()=>fallbackCopy(t,done))}else fallbackCopy(t,done);
}
function caSwitchMethod(){
  if(caPhase==='review')return caToast('审核中，暂不可切换办理方式');
  if(caPhase==='submitting')return;
  const order=['legal','invite','agent'],next=order[(order.indexOf(caMethod)+1)%order.length];
  caPickMethod(next);
}
function caPickMethod(m){
  if(caPhase==='review'||caPhase==='submitting')return;
  if(caMethod===m)return;
  caMethod=m;caRun++;caPhase='filling';caAgree.checked=false;
  renderCA();runUnitFill();
  caToast('已切换为「'+caMethodName(m)+'」');
}
function caUnitTop(review){
  const right=review
    ?'<button class="ca-btn blue" onclick="caRefresh()">'+(caMethod==='agent'?'确认认证进度':'确认审核进度')+'</button><button class="ca-btn" onclick="closeCA()">退出</button>'
    :'<button class="ca-btn blue" id="caTopSubmit" onclick="userCASubmit()" disabled>提交</button><button class="ca-btn" onclick="caSave()">保存</button><button class="ca-btn" onclick="closeCA()">退出</button>';
  return '<div class="ca-top"><div class="ca-top-l"><span class="ca-globe">🌐</span>简体中文</div><div class="ca-top-c">您正在访问数字证书办理页面</div><div class="ca-top-r">'+right+'</div></div>';
}
function caSumBar(filled){
  const org=route==='overseas'?'港澳台及海外组织':'企业';
  return '<div class="ca-sum"><span>组织类型</span><b id="caSumOrg">'+(filled?org:'—')+'</b><i></i><span>办理方式</span><b id="caSumMethod">'+(filled?caMethodName(caMethod):'—')+'</b><button class="ca-switch" onclick="caSwitchMethod()">切换办理方式</button></div>';
}
const CA_ORGS=['企业','个体工商户','政府','事业单位','其他大陆组织','港澳台及海外组织','项目组'];
function caOrgTabs(active){
  return '<div class="ca-tabs">'+CA_ORGS.map((t,i)=>'<span class="ca-tab'+(i===active?' on':'')+'" id="caOrg'+i+'">'+t+'</span>').join('')+'</div>';
}
const CA_METHOD_CARDS=[
  ['legal','法定代表人本人办理','仅限法定代表人/负责人本人认证时可以使用，验证法人身份后在线确认授权书即可通过认证'],
  ['invite','邀请法定代表人办理','需邀请法定代表人在线确认本次证书申请，基本信息审核通过后由法人完成人脸与双录'],
  ['agent','经办人办理','经办人线下签署组织机构认证授权书并使用对公账户完成打款校验']
];
function caMethodCards(active){
  return '<div class="ca-sec-t">办理方式<span class="ca-sec-sub">选择一种方式认证成功即可</span></div><div class="ca-methods">'
    +CA_METHOD_CARDS.map((m,i)=>'<div class="ca-method'+(m[0]===active?' on':'')+'" id="caM'+i+'" onclick="caPickMethod(\''+m[0]+'\')"><span class="ca-mic">'+(i===0?'👤':i===1?'✉':'💼')+'</span><div><b>'+m[1]+'</b><p>'+m[2]+'</p></div></div>').join('')
    +'</div>';
}
function caAuthTips(){
  return '<div class="ca-auth-tips"><ol>'
    +'<li>授权主体不能为填写的经办人，请为最新审核有效版本</li>'
    +'<li>法定代表人/负责人签字需与法人身份证件姓名一致，如需授权请签字，如加盖公章请保证清晰可辨</li>'
    +'<li>单位加盖公章，请保证公章清晰可见，不得遮挡关键文字</li>'
    +'<li>请确保填写的信息与提交信息一致，手签盖章需清晰可辨认</li>'
    +'</ol></div>';
}
function caPayInfo(){
  return '<div class="ca-payinfo"><div class="ca-payinfo-h"><span>请使用认证主体的对公账户向平台账户打款，检测到打款流水后将自动通过认证</span><span class="ca-pay-links"><a onclick="caToast(\'打款要求：使用认证主体对公账户转账 ¥0.01，到账后系统自动核验（模拟）\')">查看打款要求</a><a onclick="caCopyPay()">复制打款信息</a></span></div>'
    +'<div class="ca-dl"><div><label>账户名称：</label><b>'+CA_BANK.name+'</b></div><div><label>银行账号：</label><b>'+CA_BANK.account+'</b></div><div><label>开户银行：</label><b>'+CA_BANK.bank+'</b></div><div><label>联行号：</label><b>'+CA_BANK.cnaps+'</b></div><div><label>汇款备注：</label><b>'+CA_BANK.memo+'</b></div><div><label>汇款金额：</label><b class="amt">'+CA_BANK.amount+'</b></div></div></div>';
}
function caAgreeBar(){
  const checked=caAgree.checked,enabled=caPhase==='filled'&&checked;
  return '<div class="ca-agree-bar">'
    +'<input type="checkbox" id="caAgreeCb" '+(checked?'checked':'')+' onchange="caAgreeChanged(this.checked)">'
    +'<span>我已仔细阅读并充分理解 <a onclick="openAgreement(\'service\')">《数字证书认证服务协议》</a>、<a onclick="openAgreement(\'privacy\')">《隐私政策》</a>，并同意申请数字证书</span>'
    +'<span class="ca-foot-btns"><button class="ca-btn" onclick="caSave()">保存</button><button class="ca-btn blue'+(enabled?' pulse':'')+'" id="caSubmitBtn" '+(enabled?'':'disabled')+' onclick="userCASubmit()">'+(caPhase==='submitting'?'提交中…':'提交')+'</button></span>'
    +'</div>';
}
function caUnitFormView(){
  const r=cur(),filled=caPhase==='filled'||caPhase==='submitting',ovs=route==='overseas';
  const methodIdx={legal:0,invite:1,agent:2}[caMethod]??2;
  const orgIdx=ovs?5:0;
  const steps=['带入组织类型与办理方式','填入单位基本信息',caMethod==='agent'?'带入授权书与打款信息':'带入法定代表人确认方式','核对并勾选协议，手动提交'];
  const doneCnt=caPhase==='submitting'?4:(filled?3:0);
  const aiMsg=caPhase==='submitting'?'正在提交单位认证申请…':filled?'<b>'+caFields().length+' 项单位信息已填入</b>，请核对页面内容，<b>阅读并勾选协议后手动点击「提交」</b>（不会自动提交）。':'正在把预审通过的信息写入单位认证页面…';
  let extra='';
  if(caMethod==='invite'||caMethod==='legal'){
    extra='<div class="ca-card"><div class="ca-sec-t">法定代表人确认</div><div class="ca-org-note">为确保组织真实意愿，需法定代表人同意本次数字证书申请</div>'
      +'<div class="ca-row"><label><i>*</i>法定代表人确认方式</label><div class="ca-fld"><input class="ca-confirm-input" id="caConfirmInput" readonly value="'+(filled?esc(caMethod==='invite'?(contact||OA_INFO.phone):(OA_INFO.phone+'（人脸 + 双录）')):'')+'" placeholder="请输入法定代表人确认方式"></div></div></div>';
  }else{
    extra='<div class="ca-card"><div class="ca-sec-t">上传授权书</div>'
      +caAuthTips()
      +'<div class="ca-row"><label><i>*</i>授权书</label><div class="ca-fld"><div class="ca-org-note">同意 <b>'+esc(r.applicant)+' '+sysId()+'</b> 的认证授权申请 <a onclick="downloadLetter()">⤓ 下载授权书模版</a><span class="ca-fhint2">（支持JPG/JPEG/PNG/PDF格式，不超过10M）</span></div>'
      +'<div class="ca-authbox'+(filled?' has-doc':'')+'" id="caAuthBox"><div class="ca-doc-empty"><span>⤒</span><em>上传授权书</em></div>'
      +'<div class="ca-doc" id="caAuthDoc"><div class="ca-doc-in"><span class="ca-doc-lines"></span><span class="ca-doc-seal"></span></div><div class="ca-doc-mod" onclick="caToast(\'演示环境：授权书已由 AI 带入\')">修改</div></div></div>'
      +'</div></div></div>'
      +'<div class="ca-card"><div class="ca-sec-t">请选择打款方式</div>'
      +'<div class="ca-radios"><span class="ca-radio on" id="caPayR1"><span class="rd"></span>我司向平台打款</span><span class="ca-radio" id="caPayR2"><span class="rd"></span>平台向我司打款</span></div>'
      +'<div class="ca-payblock show" id="caPayA">'+caPayInfo()+'</div></div>';
  }
  return '<div class="ca-page">'+caUnitTop(false)+'<div class="ca-wrap">'
    +caNotice()+caSumBar(filled)
    +'<div class="ca-card"><div class="ca-sec-t">组织类型</div>'+caOrgTabs(orgIdx)+'</div>'
    +'<div class="ca-card">'+caMethodCards(caMethod)+'</div>'
    +'<div class="ca-card"><div class="ca-org-note"><b>填写组织信息</b></div>'
    +'<div class="ca-row"><label><i>*</i>'+(ovs?'公司注册证书':'营业执照')+'</label><div class="ca-fld"><div class="ca-org-note">请上传彩色原件或加盖公司公章的复印件 <a onclick="caToast(\'示例：清晰、四角完整、无遮挡的证照扫描件\')">查看示例</a><span class="ca-fhint2">（支持JPG/JPEG/PNG/PDF格式，不超过10M）</span></div>'
    +'<div class="ca-upload'+(filled?' has-file':'')+'" id="caLicBox"><div class="ca-up-empty"><span>⤒</span><em>上传文件</em></div><div class="ca-up-done"><span class="fi">▤</span><b>'+(ovs?'公司注册证书':'营业执照')+'_'+esc(r.unit)+'.pdf</b><span class="ai-tag">AI 已带入</span></div></div>'
    +'</div></div>'
    +caFieldsHtml(filled)+'</div>'
    +extra
    +caAgreeBar()
    +'</div>'
    +caAiPanel(aiMsg,steps,doneCnt)
    +'<div class="ca-mask'+(caPhase==='submitting'?' on':'')+'" id="caMask"><div class="ca-mask-in"><span class="ca-spin"></span>正在提交审核，请稍候…</div></div>'
    +'</div>';
}
function caReviewLegalView(){
  const r=cur(),isInvite=caMethod==='invite';
  return '<div class="ca-page is-review">'+caUnitTop(true)+'<div class="ca-wrap">'+caSumBar(true)
    +'<div class="ca-card"><div class="ca-sec-t">填写组织信息</div>'
    +'<div class="ca-pass"><span class="ic">✓</span>审核通过</div>'
    +'<div class="ca-row"><label><i>*</i>'+(route==='overseas'?'公司注册证书':'营业执照')+'</label><div class="ca-fld"><div class="ca-thumb"></div></div></div>'
    +caFieldsHtml(true)
    +'</div>'
    +'<div class="ca-card"><div class="ca-sec-t">法定代表人确认<span style="margin-left:auto;font-size:12px;font-weight:400;color:#909399">授权人有误？<a class="ca-link" onclick="caToast(\'演示环境：可联系平台修改法人联系方式\')">修改</a></span></div>'
    +'<div class="ca-status show invite"><span class="dot"></span>'+(isInvite?'等待法定代表人确认':'等待法定代表人完成人脸识别及语音视频双录')+'<small>'+(isInvite?'基本信息已审核通过，需法定代表人同意本次证书申请':'基本信息已审核通过，请法人完成人脸与双录')+'</small></div>'
    +'<ul class="ca-bullets">'
    +'<li>法定代表人收不到短信，您可以 <a onclick="caToast(\'已重新发送短信通知（模拟）\')">重新发送短信通知</a> 或 <a onclick="caToast(\'认证链接已复制（模拟）\')">复制链接</a> 发送链接给法定代表人</li>'
    +'<li>若法定代表人联系方式填写有误，可点击此处 <a onclick="caToast(\'演示环境：已进入修改联系方式\')">修改</a></li>'
    +'</ul></div>'
    +'</div>'
    +caAiPanel('单位基本信息<b>已自动审核通过</b>，页面停留在「'+(isInvite?'等待法定代表人确认':'等待法人人脸与双录')+'」状态，无需其他操作。',['带入单位基本信息','单位基本信息自动审核','等待法定代表人确认'],3)
    +'</div>';
}
function caReviewAgentView(){
  const r=cur(),ovs=route==='overseas';
  return '<div class="ca-page is-review">'+caUnitTop(true)+'<div class="ca-wrap">'+caSumBar(true)
    +'<div class="ca-card"><div class="ca-row" style="margin:0"><label><i>*</i>法定代表人</label><div class="ca-fld"><input class="ca-confirm-input" readonly value="'+esc(r.rep)+'"></div></div></div>'
    +'<div class="ca-card"><div class="ca-sec-t">上传授权书<span style="margin-left:auto;font-size:12px;font-weight:400;color:#909399">授权人有误？<a class="ca-link" onclick="caToast(\'演示环境：可联系平台修改\')">修改</a></span></div>'
    +'<div class="ca-pass"><span class="ic">✓</span>审核通过</div>'
    +caAuthTips()
    +'<div class="ca-row"><label><i>*</i>授权书</label><div class="ca-fld"><div class="ca-authbox has-doc"><div class="ca-doc"><div class="ca-doc-in"><span class="ca-doc-lines"></span><span class="ca-doc-seal"></span></div></div></div></div></div></div>'
    +'<div class="ca-card"><div class="ca-sec-t">请选择打款方式</div>'
    +'<div class="ca-status show invite"><span class="dot"></span>请向平台打款<small>打款预计15分钟内自动完成，请留意页面刷新或者微信短信通知，查看认证结果</small></div>'
    +'<div class="ca-radios"><span class="ca-radio on"><span class="rd"></span>我司向平台打款</span><span class="ca-radio"><span class="rd"></span>平台向我司打款</span></div>'
    +caPayInfo()
    +'</div>'
    +'</div>'
    +caAiPanel('单位基本信息与'+(ovs?'注册证书、':'')+'授权书<b>已自动审核通过</b>，页面停留在「待打款」状态；按页面账户完成对公打款即可。',['带入单位基本信息','授权书自动审核通过','等待对公打款核验'],3)
    +'</div>';
}
function caUnitView(){
  if(caPhase==='review')return caMethod==='agent'?caReviewAgentView():caReviewLegalView();
  return caUnitFormView();
}
async function runUnitFill(){
  const run=++caRun,r=cur(),ovs=route==='overseas';
  caCls(ovs?'caOrg5':'caOrg0','on');
  caSetText('caSumOrg',ovs?'港澳台及海外组织':'企业');
  const mIdx={legal:0,invite:1,agent:2}[caMethod]??2;
  caCls('caM'+mIdx,'on');
  caSetText('caSumMethod',caMethodName(caMethod));
  await caSleep(300);
  caCls('caLicBox','has-file');caFlash('caLicBox');
  await caSleep(360);
  for(const f of caFields()){await typeSimple(f[0],f[2],run);if(run!==caRun||caPhase!=='filling')return}
  if(caMethod==='agent'){
    caCls('caAuthBox','has-doc');caFlash('caAuthBox');await caSleep(360);
    caCls('caPayR1','on');caCls('caPayA','show');caFlash('caPayA');await caSleep(260);
  }else{
    const ci=caEl('caConfirmInput');
    if(ci)ci.value=caMethod==='invite'?(contact||OA_INFO.phone):(OA_INFO.phone+'（人脸 + 双录）');
    await caSleep(220);
  }
  if(run!==caRun||caPhase!=='filling')return;
  caPhase='filled';renderCA();
}
function caAgreeChanged(v){caAgree.checked=v;const b=caEl('caSubmitBtn'),tb=caEl('caTopSubmit'),ok=caPhase==='filled'&&v;if(b){b.disabled=!ok;b.classList.toggle('pulse',ok)}if(tb)tb.disabled=!ok}
function caSubmitEnabled(){return caPhase==='filled'&&caAgree.checked}
function userCASubmit(){
  if(caPhase==='review'||caPhase==='submitting')return;
  if(!caSubmitEnabled())return caToast('请先阅读并勾选协议，再手动点击「提交」完成认证');
  caSubmit();
}
async function caSubmit(){
  const run=++caRun;
  caPhase='submitting';renderCA();
  await caSleep(900);
  if(run!==caRun)return;
  caPhase='review';renderCA();
  caToast('已提交，单位基本信息自动审核通过');
}
function caSave(){caToast('草稿已保存（模拟）')}
function caRefresh(){
  caToast(caMethod==='agent'?'待打款：请按页面账户完成对公打款（演示环境不返回真实结果）':'待法定代表人确认：请提醒法人点击短信链接完成认证（演示环境）');
}
/* ---------- 协议全文阅读弹窗 ---------- */
const AGREEMENTS={
  service:{title:'数字证书认证服务协议',sections:[
    ['一、协议范围','本协议由申请数字证书的组织机构（以下简称"用户"）与电子认证服务机构共同订立，适用于用户通过本平台申请、使用、更新、撤销数字证书及相关电子认证服务的全过程。用户勾选同意并提交认证申请，即表示已充分阅读、理解并接受本协议全部条款。'],
    ['二、身份核验与资料真实性','用户应提供真实、准确、完整且合法有效的单位登记信息、证照材料、法定代表人及经办人身份信息和对公账户信息。电子认证服务机构将依据《中华人民共和国电子签名法》第二十条对申请人身份进行查验并对有关材料进行审查。因用户提供虚假、失效或不完整资料导致签发错误、认证退回或产生损失的，由用户承担相应责任。'],
    ['三、证书签发与使用','数字证书用于在网络环境中标识用户身份、保障电子数据保密性、完整性和不可抵赖性。用户应在申请时载明的用途范围内使用证书，不得超范围使用，不得转借、转让、出租或以其他方式许可第三方使用。用户应妥善保管签名私钥及证书介质，发现失密或可能失密时应及时通知服务机构并终止使用。'],
    ['四、电子签名效力','符合《中华人民共和国电子签名法》第十三条规定条件的可靠电子签名，与手写签名或者盖章具有同等法律效力。用户使用数字证书对电子文件实施签名、签章的行为，视为用户本人或本单位真实意思表示，对单位具有法律约束力。'],
    ['五、对公验证与授权书','采用经办人办理方式时，用户须提交由法定代表人签字并加盖单位公章的授权委托书，并完成对公账户打款验证。打款验证用于确认单位账户真实性，公司向平台打款时无需填写附言，应以认证页面展示的账户、金额与汇款备注为准。'],
    ['六、证书有效期与更新','数字证书有效期以证书载明的起止时间为准。用户需在证书到期前及时提出更新申请；证书到期后自动失效，继续使用失效、被中止或被撤销的证书所产生的一切后果由用户自行承担。'],
    ['七、服务变更与终止','因法律法规调整、监管要求或业务安排变化，服务机构可依法调整服务内容，并提前通过平台公告告知用户。服务机构暂停或终止电子认证服务的，将按《电子签名法》第二十三条等规定履行通知及业务承接义务。'],
    ['八、责任与争议解决','用户应遵守国家密码管理、网络安全、数据安全及个人信息保护等法律法规。因不可抗力、用户自身过错或第三方原因导致的损失，各方按法律规定承担相应责任；本协议履行发生争议的，双方应友好协商，协商不成的依法向有管辖权的人民法院提起诉讼。']
  ]},
  privacy:{title:'隐私政策',sections:[
    ['一、我们收集的信息','为完成数字证书申请与身份核验，我们会收集单位名称、统一社会信用代码、营业执照、法定代表人姓名及身份证件号码与联系方式、经办人姓名及身份证件号码、对公账户信息以及人脸识别过程中采集的人像图像或视频。上述信息仅用于本次认证审核及法定留存目的。'],
    ['二、信息来源与自动获取','在您授权的前提下，AI 可通过 OA 系统的开放能力（MCP / Skill）自动调取组织证照、人员档案及财务主数据，以减少手工录入；获取不到的材料会明确提示由您自行提供。自动获取遵循最小必要、只读不回写原则。'],
    ['三、信息的使用','我们依据《中华人民共和国电子签名法》及相关业务规则，将所收集信息用于申请人身份查验、证书签发与管理、对公打款核验、风险预审、审核结果通知及法律法规要求的认证信息保存。未经您单独同意，不会将上述信息用于与本次认证无关的其他用途。'],
    ['四、信息共享与披露','除依法向监管部门提供、应司法机关或行政机关依法要求披露、或为完成电子认证所必需向合作 CA 机构与数据核验服务商提供外，我们不会向第三方共享您的个人信息。合作方须承担不低于本政策的保密与安全义务。'],
    ['五、信息保存与保护','依据《电子签名法》第二十四条，与认证相关的信息保存期限至少为电子签名认证证书失效后五年。我们采用加密传输、访问控制、日志审计等措施保护信息安全；演示环境中所有数据均为虚构占位，不产生真实认证效力。'],
    ['六、您的权利','您有权查询、更正与本单位及本人相关的认证信息，并可在符合法律法规与业务规则的前提下申请撤回授权、注销证书或提出投诉。行使上述权利不影响撤回前基于授权已进行的处理及法定留存义务。'],
    ['七、政策更新','本政策可能因法律法规或产品功能变化而更新。更新后的政策将在平台公布，重大变更将以显著方式提示，您可随时查阅最新版本。']
  ]}
};
function openAgreement(k){
  const a=AGREEMENTS[k];if(!a)return;
  caAgree={open:true,doc:k,read:false,checked:caAgree.checked};
  const m=$('agreeMask');if(!m)return;
  m.innerHTML='<div class="agree-dialog"><div class="agree-h">'+a.title+'<button onclick="closeAgreement()">×</button></div>'
    +'<div class="agree-body" id="agreeBody" onscroll="caAgreeScroll(this)">'
    +a.sections.map(s=>'<h4>'+s[0]+'</h4><p>'+s[1]+'</p>').join('')
    +'<div style="height:40px"></div></div>'
    +'<div class="agree-foot"><span id="agreeHint">请向下滚动阅读全文，阅读至底部后可勾选同意</span><button class="btn blue" id="caAgreeOkBtn" disabled onclick="caAgreeAccept()">我已阅读完毕并同意</button></div></div>';
  m.classList.add('open');
}
function caAgreeScroll(el){
  if(caAgree.read)return;
  if(el.scrollTop+el.clientHeight>=el.scrollHeight-24){
    caAgree.read=true;
    const b=caEl('caAgreeOkBtn'),hint=caEl('agreeHint');
    if(b)b.disabled=false;
    if(hint)hint.textContent='已阅读至协议末尾，可点击右侧按钮同意并自动勾选';
  }
}
function caAgreeAccept(){
  caAgree.checked=true;closeAgreement();
  const cb=caEl('caAgreeCb');if(cb)cb.checked=true;
  caAgreeChanged(true);
  caToast('已阅读并同意协议，请点击「提交」手动完成认证');
}
function closeAgreement(){
  caAgree.open=false;
  const m=$('agreeMask');if(m){m.classList.remove('open');m.innerHTML=''}
}
