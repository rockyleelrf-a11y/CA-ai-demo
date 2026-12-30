const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
let s = fs.readFileSync(__dirname + '/test_ca.js', 'utf8');
s = s.split('(async () => {')[0];
s += `
const style = h.match(/<style>([\\s\\S]*)<\\/style>/)[1];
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
  mk('snap_agent_review.html', review);
  mk('snap_agent_filled.html', filling);
  console.log('written');
})();
`;
s=s.replace("mk('snap_agent_review.html', review);","mk('snap_agent_review.html', review); S.setScene(2); S.go('legal'); S.setUpload('license','pass'); S.setLegal('610113197805120013'); S.setPhase('review'); S.renderCA(); mk('snap_legal_review.html', S.caView());");fs.writeFileSync(__dirname + '/tmp_snap.js', s);
