// node build.mjs [영화 폴더...]  : film.js를 한 파일로 묶는다
import {build} from 'esbuild'; import {readFile} from 'node:fs/promises';
const all = ['01-popup', '02-magpie', '03-600years'], list = process.argv.slice(2).length ? process.argv.slice(2) : all;
// three.js 안의 무작위(고유번호용)는 씨앗 고정 난수로, 쓰지 않는 실시간 루프는 빈 함수로 바꾼다 → 렌더할 때마다 결과가 같다
const fixed = {name: 'fixed', setup(b) { b.onLoad({filter: /three[\\/]build[\\/].*\.js$/}, async ({path}) => ({loader: 'js', contents: 'const __rnd = (() => { let s = 20260 >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); })();\nconst __noLoop = () => 0;\n' + (await readFile(path, 'utf8')).replace(/Math\.random\(\)/g, '__rnd()').replace(/\b(?:\w+\.)?(?:request|cancel)AnimationFrame\(/g, '__noLoop(')})); }};
await Promise.all(list.map((d) => build({entryPoints: [`${d}/src/film.js`], outfile: `${d}/assets/js/film.js`, bundle: true, minify: true, format: 'iife', target: 'es2022', legalComments: 'eof', logLevel: 'warning', plugins: [fixed]}))); console.log('built', list.join(' '));
