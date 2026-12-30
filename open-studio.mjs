// 네 편의 작업 창을 고성능 그래픽카드로 연다: node open-studio.mjs [1 2 3 4]
// 전용 엣지 창(별도 프로필)만 새로 띄운다. 윈도우 설정과 평소 쓰는 엣지는 바꾸지 않는다.
import {spawn, spawnSync} from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url)), cli = path.join(os.homedir(), '.claude/skills/hyperframes/scripts/plugin-cli.mjs'), all = ['01-popup', '02-magpie', '03-600years', '04-day'], pick = process.argv.slice(2), want = pick.length ? all.filter((_, i) => pick.includes(String(i + 1))) : all;
const link = (dir) => (spawnSync(process.execPath, [cli, 'preview', '--status'], {cwd: path.join(root, dir), encoding: 'utf8'}).stdout.match(/http:\/\/127\S*#project\S*/) || [])[0];
const urls = want.map((d) => { let u = link(d); if (!u) { spawnSync(process.execPath, [cli, 'preview', '--background', '--no-open'], {cwd: path.join(root, d)}); u = link(d); } if (!u) console.log(d, '작업 창을 준비하지 못했습니다'); return u; }).filter(Boolean);
const edge = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find((p) => fs.existsSync(p));
spawn(edge, ['--force_high_performance_gpu', `--user-data-dir=${path.join(os.homedir(), 'AppData/Local/seoul-films-studio')}`, '--no-first-run', '--no-default-browser-check', '--start-maximized', ...urls], {detached: true, stdio: 'ignore'}).unref(); console.log('열었습니다:', want.join(', '));
