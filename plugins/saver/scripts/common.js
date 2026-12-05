// 절약팩 공통: 켜짐/꺼짐 상태, 대화 기록 읽기
const fs = require('fs'), path = require('path'), os = require('os');
const ROOT = path.join(__dirname, '..');
const STATE = path.join(os.homedir(), '.claude', 'claudian-saver.json');
function readState() { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { return { on: true, mode: 'max', warned: {} }; } }
function writeState(s) { try { fs.mkdirSync(path.dirname(STATE), { recursive: true }); fs.writeFileSync(STATE, JSON.stringify(s)); } catch {} }
function readStdin() { try { return JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { return {}; } }
// 대화 기록(jsonl)에서 요청마다의 사용량을 모음. 같은 메시지 id는 한 번만 셈
function readTranscript(file) {
  const rows = [], seen = new Set(), entries = [];
  let text = '';
  try { text = fs.readFileSync(file, 'utf8'); } catch { return { rows, entries }; }
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    let d; try { d = JSON.parse(line); } catch { continue; }
    entries.push(d);
    const m = d.message;
    if (d.type === 'assistant' && m && m.usage && !seen.has(m.id)) {
      seen.add(m.id);
      const u = m.usage;
      rows.push({ input: u.input_tokens || 0, write: u.cache_creation_input_tokens || 0, read: u.cache_read_input_tokens || 0, output: u.output_tokens || 0 });
    }
  }
  return { rows, entries };
}
// 모드: max(극한, 기본) / normal(보통)
function rulesFor(s) { return fs.readFileSync(path.join(ROOT, (s.mode || 'max') === 'normal' ? 'rules.md' : 'rules-max.md'), 'utf8'); }
function contextSize(r) { return r.input + r.write + r.read; }
module.exports = { rulesFor, ROOT, readState, writeState, readStdin, readTranscript, contextSize };
