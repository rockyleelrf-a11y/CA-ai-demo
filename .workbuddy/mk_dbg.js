const fs = require('fs');
let s = fs.readFileSync(__dirname + '/test_ca.js', 'utf8');
s = s.split('(async () => {')[0];
s += `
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
`;
fs.writeFileSync(__dirname + '/tmp_ca2.js', s);
