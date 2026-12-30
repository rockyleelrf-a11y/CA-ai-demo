const fs = require('fs');
const src = 'E:/workbuddy工作区/2026-12-21-14-20-24/ca-ai-auth-demo-v2.html';
const dst = 'C:/Users/Lenovo/AppData/Local/Temp/casnap/page_switch.html';
let h = fs.readFileSync(src, 'utf8');
const inject = `
<script>
/* 自动演示：场景1 -> 邀请法人路径进入 CA -> 在 CA 页点「经办人办理」-> 自动填入 -> 审核中 */
(function(){
  const log=(...a)=>console.log('[AUTO]',...a);
  window.onerror=(m,s,l,c,e)=>log('ERR',m,l,c);
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  (async()=>{
    await wait(200);
    changeScene(1);
    openAI();
    await wait(3600);
    go('invite');
    await wait(50);
    fetchLicense(); fetchOA();
    await wait(1200);
    log('invite ready', ready());
    goCA();
    await wait(1200);
    log('before switch M1=', document.getElementById('caM1').className, 'M2=', document.getElementById('caM2').className, 'authCard=', !!document.getElementById('caAuthStatus'));
    caSwitchMethod('agent');
    await wait(100);
    log('after switch M1=', document.getElementById('caM1').className, 'M2=', document.getElementById('caM2').className, 'authCard=', !!document.getElementById('caAuthStatus'), 'phase=', caPhase);
    let n=0;
    while(caPhase!=='review' && n<400){ await wait(100); n++; }
    log('final phase', caPhase, 'n', n);
    const v=document.getElementById('caRoot').innerHTML;
    log('foot', JSON.stringify((document.querySelector('.ca-foot')||{getBoundingClientRect:()=>({})}).getBoundingClientRect()), 'rootH', document.getElementById('caRoot').clientHeight, 'scrollH', document.getElementById('caRoot').scrollHeight, 'innerH', window.innerHeight);
    log('M2on', /class="ca-method on" id="caM2"/.test(v), '| auth审核中', /caAuthStatus/.test(v), '| agree removed', !/caAgree/.test(v));
  })();
})();
</script>
`;
h = h.replace('</body>', inject + '</body>');
fs.writeFileSync(dst, h);
console.log('ok');
