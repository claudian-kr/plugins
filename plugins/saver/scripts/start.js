// 대화를 시작할 때 한국어 절약 규칙을 넣음 (꺼 두었으면 넣지 않음)
const { readState, rulesFor } = require('./common');
const st = readState();
if (!st.on) process.exit(0);
process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: rulesFor(st) } }));
