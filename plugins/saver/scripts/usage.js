// 지금 대화에서 토큰이 어디에 쓰였는지 보여 줌 (대화 기록 파일만 읽고, 밖으로 보내는 것 없음)
const fs = require('fs'), path = require('path'), os = require('os');
const { readTranscript, contextSize, readState } = require('./common');
function findTranscript() {
  if (process.argv[2] && fs.existsSync(process.argv[2])) return process.argv[2];
  const last = readState().lastTranscript; if (last && fs.existsSync(last)) return last;
  const base = path.join(os.homedir(), '.claude', 'projects');
  const enc = process.cwd().replace(/[^a-zA-Z0-9]/g, '-');
  let dirs = [];
  try { dirs = fs.readdirSync(base).map(d => path.join(base, d)); } catch { return null; }
  const pref = dirs.filter(d => path.basename(d) === enc);
  let best = null;
  for (const d of (pref.length ? pref : dirs)) {
    let fs_; try { fs_ = fs.readdirSync(d); } catch { continue; }
    for (const f of fs_) if (f.endsWith('.jsonl')) {
      const p = path.join(d, f), t = fs.statSync(p).mtimeMs;
      if (!best || t > best.t) best = { p, t };
    }
  }
  return best && best.p;
}
// 글자 수로 토큰을 어림함: 영어·기호는 4글자에 1, 한글 등은 1.5글자에 1
function est(s) { if (!s) return 0; let a = 0, b = 0; for (const ch of s) (ch.charCodeAt(0) < 128 ? a++ : b++); return a / 4 + b / 1.5; }
function textOf(c) { if (typeof c === 'string') return c; if (Array.isArray(c)) return c.map(x => x.text || (typeof x.content === 'string' ? x.content : textOf(x.content)) || '').join(''); return ''; }
const LABEL = n => /^Read$/.test(n) ? '파일 읽기' : /^(Bash|PowerShell)$/.test(n) ? '명령 실행 결과' : /^(Grep|Glob)$/.test(n) ? '파일 찾기' : /^Web/.test(n) ? '웹 자료' : /^(Edit|Write|NotebookEdit)$/.test(n) ? '파일 수정' : /^(Agent|Task)$/.test(n) ? '도우미 에이전트 보고' : /^mcp__/.test(n) ? '연결된 앱·도구' : '기타 도구';
const file = findTranscript();
if (!file) { console.log('대화 기록 파일을 찾지 못했습니다.'); process.exit(0); }
const { rows, entries } = readTranscript(file);
if (!rows.length) { console.log('아직 이 대화에 사용 기록이 없습니다. 클로드와 몇 번 대화한 뒤에 다시 입력해 주세요.'); process.exit(0); }
const names = {}, part = {};
const add = (k, v) => part[k] = (part[k] || 0) + v;
for (const d of entries) {
  const c = d.message && d.message.content;
  if (!Array.isArray(c)) { if (d.type === 'user' && typeof c === 'string') add('내가 보낸 메시지', est(c)); continue; }
  for (const b of c) {
    if (b.type === 'tool_use') { names[b.id] = b.name; add('클로드의 도구 호출', est(JSON.stringify(b.input || {}))); }
    else if (b.type === 'tool_result') add(LABEL(names[b.tool_use_id] || ''), est(textOf(b.content)));
    else if (b.type === 'text') add(d.type === 'user' ? '내가 보낸 메시지' : '클로드의 답변', est(b.text));
  }
}
const first = contextSize(rows[0]), last = contextSize(rows[rows.length - 1]);
const out = rows.reduce((s, r) => s + r.output, 0), reread = rows.reduce((s, r) => s + contextSize(r), 0);
const f = n => n >= 1e8 ? (n / 1e8).toFixed(1) + '억' : n >= 10000 ? (n / 10000).toFixed(1) + '만' : Math.round(n).toLocaleString('ko-KR');
const tot = Object.values(part).reduce((a, b) => a + b, 0) || 1;
const lines = [];
lines.push(`요청 ${rows.length}번 · 클로드가 쓴 답 ${f(out)} 토큰`);
lines.push(`지금 한 번 요청할 때 읽는 양: 약 ${f(last)} 토큰 (기본 설정·도구 ${f(first)} + 쌓인 대화 ${f(Math.max(0, last - first))})`);
lines.push(`요청마다 대화 전체를 다시 읽어서, 지금까지 읽은 양은 모두 ${f(reread)} 토큰입니다.`);
lines.push('');
lines.push('대화 안에서 자리를 차지하는 것 (글자 수로 어림):');
for (const [k, v] of Object.entries(part).sort((a, b) => b[1] - a[1]).slice(0, 7)) if (v / tot >= 0.01) lines.push(`- ${k}: ${Math.round(100 * v / tot)}%`);
lines.push('');
const tips = [];
if (last - first > 100000) tips.push('대화가 깁니다. 하던 작업이 끝났다면 /clear 로 새로 시작하세요.');
if ((part['파일 읽기'] || 0) / tot > 0.3) tips.push('파일 읽기가 많습니다. "필요한 부분만 읽어줘"처럼 범위를 정해 주세요.');
if ((part['명령 실행 결과'] || 0) / tot > 0.3) tips.push('명령 실행 결과가 깁니다. "결과는 마지막 20줄만 봐줘"처럼 요청해 보세요.');
if ((part['연결된 앱·도구'] || 0) / tot > 0.2) tips.push('연결된 앱·도구의 결과가 많습니다. 쓰지 않는 연결은 꺼 두세요.');
if (first > 30000) tips.push('기본으로 읽는 양이 큽니다. /saver:diet 로 CLAUDE.md를 줄이거나, 쓰지 않는 플러그인을 꺼 보세요.');
if (!tips.length) tips.push('지금은 크게 새는 곳이 없습니다.');
lines.push('아끼는 방법:'); for (const t of tips) lines.push('- ' + t);
console.log(lines.join('\n'));
