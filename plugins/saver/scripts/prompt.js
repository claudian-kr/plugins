// 메시지를 보낼 때마다: "절약 꺼줘/켜줘" 처리, 대화가 길어지면 한 번씩 알림
const fs = require('fs'), path = require('path');
const { readState, writeState, readStdin, readTranscript, contextSize, rulesFor } = require('./common');
const inp = readStdin(), st = readState(), prompt = (inp.prompt || '').replace(/\s/g, '');
const out = {};
if (inp.transcript_path && st.lastTranscript !== inp.transcript_path) { st.lastTranscript = inp.transcript_path; writeState(st); }
if (/절약(모드)?(꺼|끄|중지|그만)/.test(prompt)) {
  st.on = false; writeState(st);
  out.hookSpecificOutput = { hookEventName: 'UserPromptSubmit', additionalContext: '사용자가 절약 규칙을 껐습니다. 이제부터 평소대로 답하세요.' };
} else if (/절약(모드)?(켜|시작|다시|극한|보통)/.test(prompt)) {
  st.on = true;
  if (/극한/.test(prompt)) st.mode = 'max';
  if (/보통/.test(prompt)) st.mode = 'normal';
  writeState(st);
  out.hookSpecificOutput = { hookEventName: 'UserPromptSubmit', additionalContext: '절약 규칙이 바뀌었습니다. 이전 규칙 대신 이제부터 아래 규칙만 따르세요.\n\n' + rulesFor(st) };
}
// 대화 길이 알림: 10만, 20만, 40만 토큰을 넘을 때마다 한 번
const { rows } = readTranscript(inp.transcript_path || '');
if (rows.length) {
  const size = contextSize(rows[rows.length - 1]) - contextSize(rows[0]);  // 기본 설정을 뺀, 쌓인 대화만
  const steps = [100000, 200000, 400000].filter(s => size >= s);
  const key = inp.session_id || 'x', last = (st.warned || {})[key] || 0, top = steps.length ? steps[steps.length - 1] : 0;
  if (top > last) {
    st.warned = st.warned || {}; st.warned[key] = top;
    const keys = Object.keys(st.warned); if (keys.length > 50) delete st.warned[keys[0]];
    writeState(st);
    out.systemMessage = `[절약팩] 대화가 길어졌습니다 (쌓인 대화 약 ${Math.round(size / 10000)}만 토큰). 클로드는 메시지를 보낼 때마다 이 대화 전체를 다시 읽습니다. 하던 작업이 끝났다면 /clear 로 새 대화를 시작하면 토큰을 아낄 수 있습니다.`;
  }
}
if (Object.keys(out).length) process.stdout.write(JSON.stringify(out));
