// 사진 -> 색(이름.jpg/webp) + 16비트 깊이(이름.d.png, 위: 앞 층, 아래: 뒤 층) + 가려진 곳을 채운 뒤 층(이름.b.webp)
// 준비: npm i @huggingface/transformers sharp   실행: node make-depth.mjs <나올 폴더> 이름=사진경로[:최대폭[:left,top,w,h]] ...
import {pipeline} from '@huggingface/transformers';
import sharp from 'sharp';
const [out, ...jobs] = process.argv.slice(2);
const model = await pipeline('depth-estimation', 'onnx-community/depth-anything-v2-small', {dtype: 'fp32'});
const minmax = (src, w, h, r, pick) => { // 가로·세로로 나눈 최소/최대 필터
	const a = new Float32Array(src.length), b = new Float32Array(src.length);
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = src[y * w + x]; for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) v = pick(v, src[y * w + k]); a[y * w + x] = v; }
	for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = a[y * w + x]; for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) v = pick(v, a[k * w + x]); b[y * w + x] = v; }
	return b;
};
// 빈 곳을 여러 크기의 평균으로 채운다(push-pull). px: 채널 c개, wt: 0이면 빈 곳
const fill = (px, wt, w, h, c) => {
	const lv = [{px, wt, w, h}];
	while (lv.at(-1).w > 2 && lv.at(-1).h > 2) { const s = lv.at(-1), W = s.w + 1 >> 1, H = s.h + 1 >> 1, p = new Float32Array(W * H * c), q = new Float32Array(W * H);
		for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const i = y * s.w + x, j = (y >> 1) * W + (x >> 1), k = s.wt[i]; q[j] += k; for (let n = 0; n < c; n++) p[j * c + n] += s.px[i * c + n] * k; }
		for (let j = 0; j < q.length; j++) if (q[j] > 0) { for (let n = 0; n < c; n++) p[j * c + n] /= q[j]; q[j] = Math.min(1, q[j]); } lv.push({px: p, wt: q, w: W, h: H}); }
	for (let l = lv.length - 2; l >= 0; l--) { const s = lv[l], u = lv[l + 1];
		for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const i = y * s.w + x, k = s.wt[i]; if (k >= 1) continue;
			const fx = Math.max(0, (x - .5) / 2), fy = Math.max(0, (y - .5) / 2), x0 = Math.min(u.w - 1, fx | 0), y0 = Math.min(u.h - 1, fy | 0), x1 = Math.min(u.w - 1, x0 + 1), y1 = Math.min(u.h - 1, y0 + 1), ax = fx - x0, ay = fy - y0;
			for (let n = 0; n < c; n++) { const g = (X, Y) => u.px[(Y * u.w + X) * c + n], v = (g(x0, y0) * (1 - ax) + g(x1, y0) * ax) * (1 - ay) + (g(x0, y1) * (1 - ax) + g(x1, y1) * ax) * ay; s.px[i * c + n] = s.px[i * c + n] * k + v * (1 - k); } } }
	return px;
};
for (const job of jobs) {
	const [name, rest] = job.split(/=(.*)/s), m = rest.match(/^(.+?\.\w+)(?::(\d+))?(?::([\d,]+))?$/), file = m[1], maxW = +(m[2] || 2880);
	let im = sharp(file).rotate(); if (m[3]) { const [left, top, width, height] = m[3].split(',').map(Number); im = sharp(await im.extract({left, top, width, height}).toBuffer()); }
	im = sharp(await im.resize({width: maxW, withoutEnlargement: true}).png().toBuffer());
	const {width: W0, height: H0, hasAlpha} = await im.metadata(), w = 1440, h = Math.round(w * H0 / W0);
	const small = await im.clone().flatten({background: '#7fb0dd'}).resize(w, h, {fit: 'fill'}).png().toBuffer(), tmp = `${out}/_${name}.png`; await sharp(small).toFile(tmp);
	const r = await model(tmp), pd = r.predicted_depth, [ph, pw] = pd.dims.slice(-2), raw = pd.data; let lo = 1e9, hi = -1e9; for (const v of raw) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
	let d = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = (raw[Math.min(ph - 1, Math.round(y * ph / h)) * pw + Math.min(pw - 1, Math.round(x * pw / w))] - lo) / (hi - lo);
	// 가장자리의 어중간한 깊이를 앞이나 뒤 한쪽으로 붙인다
	const a = minmax(d, w, h, 3, Math.min), b = minmax(d, w, h, 3, Math.max); d = d.map((v, i) => b[i] - a[i] > .05 ? (v - a[i] > (b[i] - a[i]) * .42 ? b[i] : a[i]) : v);
	// 앞 물체를 2픽셀 넓혀 테두리 색이 하늘에 남지 않게 한다
	const grow = minmax(d, w, h, 2, Math.max); d = d.map((v, i) => grow[i] - v > .05 ? grow[i] : v);
	const R = 44, far = minmax(d, w, h, R, Math.min), rgba = await im.clone().ensureAlpha().resize(w, h, {fit: 'fill'}).raw().toBuffer(), C = 5, px = new Float32Array(w * h * C), wt = new Float32Array(w * h), near = minmax(d, w, h, 3, Math.max);
	for (let i = 0; i < w * h; i++) { const al = rgba[i * 4 + 3] / 255; wt[i] = near[i] - far[i] > .07 ? 0 : 1; for (let n = 0; n < 3; n++) px[i * C + n] = rgba[i * 4 + n]; px[i * C + 3] = al * 255; px[i * C + 4] = d[i]; }
	fill(px, wt, w, h, C);
	const back = Buffer.alloc(w * h * 4), dep = Buffer.alloc(w * h * 2 * 3);
	const put = (j, v) => { const q = Math.max(0, Math.min(65535, Math.round(v * 65535))); dep[j * 3] = q >> 8; dep[j * 3 + 1] = q & 255; };
	for (let i = 0; i < w * h; i++) { for (let n = 0; n < 4; n++) back[i * 4 + n] = Math.max(0, Math.min(255, px[i * C + n])); put(i, d[i]); put(w * h + i, Math.min(px[i * C + 4], d[i])); }
	await sharp(dep, {raw: {width: w, height: h * 2, channels: 3}}).png({compressionLevel: 9}).toFile(`${out}/${name}.d.png`);
	await sharp(back, {raw: {width: w, height: h, channels: 4}}).webp({quality: 88}).toFile(`${out}/${name}.b.webp`);
	await (hasAlpha ? im.clone().webp({quality: 92}).toFile(`${out}/${name}.webp`) : im.clone().jpeg({quality: 93, chromaSubsampling: '4:4:4'}).toFile(`${out}/${name}.jpg`));
	const {unlinkSync} = await import('fs'); unlinkSync(tmp); console.log(name, W0, H0, hasAlpha);
}
