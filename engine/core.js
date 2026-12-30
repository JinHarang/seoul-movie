// 공용 도구: 시드 난수, 행렬, 기하 묶음, 시간 곡선. (bus-ride 프로젝트의 자체 코드를 바탕으로 했다)
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export {THREE, mergeGeometries};
export const TAU = Math.PI * 2;
export const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const pick = (r, l) => l[Math.floor(r() * l.length)];
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, k) => a + (b - a) * k;
export const ss = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
export const lin = (a, b, x) => clamp((x - a) / (b - a));
export const easeOut = (k, p = 3) => 1 - (1 - clamp(k)) ** p;
export const easeIO = (k) => { k = clamp(k); return k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; };
/** 감쇠 스프링: 0→1, 살짝 넘쳤다 돌아온다 */
export const spring = (x, d = 0.55, w = 9) => { if (x <= 0) return 0; const wd = w * Math.sqrt(1 - d * d); return 1 - Math.exp(-d * w * x) * (Math.cos(wd * x) + (d * w / wd) * Math.sin(wd * x)); };
export const track = (k, t) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t <= k[i][0]) return mix(k[i - 1][1], k[i][1], ss(k[i - 1][0], k[i][0], t)); return k[k.length - 1][1]; };
export const flow = (keys, t) => {
	const n = keys.length; if (t <= keys[0][0]) return keys[0][1]; if (t >= keys[n - 1][0]) return keys[n - 1][1];
	const sl = (i) => (keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]);
	const tan = (i) => { if (i === 0 || i === n - 1) return 0; const a = sl(i - 1), b = sl(i), ha = keys[i][0] - keys[i - 1][0], hb = keys[i + 1][0] - keys[i][0]; return a * b <= 0 ? 0 : (3 * (ha + hb)) / ((2 * hb + ha) / a + (hb + 2 * ha) / b); };
	let i = 0; while (t > keys[i + 1][0]) i++;
	const h = keys[i + 1][0] - keys[i][0], x = (t - keys[i][0]) / h, x2 = x * x, x3 = x2 * x;
	return (2 * x3 - 3 * x2 + 1) * keys[i][1] + (x3 - 2 * x2 + x) * h * tan(i) + (3 * x2 - 2 * x3) * keys[i + 1][1] + (x3 - x2) * h * tan(i + 1);
};
const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
export const drift = (x, seed = 0) => { const i = Math.floor(x), f = x - i, k = f * f * f * (f * (f * 6 - 15) + 10); return hash(i + seed * 57.3) * (1 - k) + hash(i + 1 + seed * 57.3) * k; };
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export const vnoise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return mix(mix(h2(i, j), h2(i + 1, j), f), mix(h2(i, j + 1), h2(i + 1, j + 1), f), g); };
export const fbm = (x, y, o = 5) => { let a = 0.5, s = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x, y); const nx = x * 1.6 + y * 1.2; y = -x * 1.2 + y * 1.6; x = nx + 7.1; a *= 0.5; } return s; };
export const ridged = (x, y, o = 6) => { let a = 0.5, s = 0, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(vnoise(x, y) * 2 - 1); n *= n * w; w = clamp(n * 1.6); s += a * n; const nx = x * 1.6 + y * 1.2; y = -x * 1.2 + y * 1.6; x = nx + 3.7; a *= 0.5; } return s; };
export const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(sx, sy, sz));
/** 텍스처가 m 단위로 반복되는 상자 (원점이 밑면 가운데) */
export const box = (w, h, d, base = true) => {
	const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal;
	for (let i = 0; i < uv.count; i++) { const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i)); uv.setXY(i, uv.getX(i) * (nx > 0.5 ? d : w), uv.getY(i) * (ny > 0.5 ? d : h)); }
	if (base) g.translate(0, h / 2, 0); return g;
};
export const cyl = (a, b, h, n = 16) => { const g = new THREE.CylinderGeometry(a, b, h, n); g.translate(0, h / 2, 0); return g; };
/** 두 점을 잇는 기둥 */
export const rod = (a, b, r0, r1 = r0, n = 8) => { const d = b.clone().sub(a), l = d.length(), g = new THREE.CylinderGeometry(r1, r0, l, n); g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1))); return g; };
/** 사각 단면을 선을 따라 민다 (마루, 난간) */
export const sweep = (pts, w, h, up = V(0, 1, 0)) => {
	const p = [], u = [], ix = []; let L = 0;
	pts.forEach((c, i) => { const d = (pts[i + 1] || c).clone().sub(pts[i - 1] || c).normalize(), s = d.clone().cross(up).normalize().multiplyScalar(w / 2), n = s.clone().cross(d).normalize().multiplyScalar(h); if (i) L += c.distanceTo(pts[i - 1]);
		for (const [a, b] of [[-1, 0], [-1, 1], [1, 1], [1, 0]]) { const q = c.clone().addScaledVector(s, a).addScaledVector(n, b); p.push(q.x, q.y, q.z); u.push(a * w * 0.5 + b * h, L); } });
	for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); ix.push(a, b, a + 4, b, b + 4, a + 4); }
	const e = (pts.length - 1) * 4; ix.push(0, 2, 1, 0, 3, 2, e, e + 1, e + 2, e, e + 2, e + 3);
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); const o = g.toNonIndexed(); o.computeVertexNormals(); return o;
};
/** 바닥 모양(x,z)을 위로 세운 기둥. 벽의 uv는 m 단위. k: 꼭대기가 줄어드는 비율 */
export const prism = (pts, h, k = 1) => { const p = [], u = [], n = pts.length; let L = 0; for (let i = 0; i < n; i++) { const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % n], l = Math.hypot(bx - ax, bz - az); for (const [x, z, y, q] of [[ax, az, 0, L], [bx, bz, 0, L + l], [ax, az, h, L], [bx, bz, 0, L + l], [bx, bz, h, L + l], [ax, az, h, L]]) { const s = y ? k : 1; p.push(x * s, y, z * s); u.push(q, y); } L += l; } for (let i = 1; i < n - 1; i++) for (const j of [0, i, i + 1]) { p.push(pts[j][0] * k, h, pts[j][1] * k); u.push(pts[j][0], pts[j][1]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); return g; };
/** 격자 면: f(u,v)→Vector3 */
export const patchGeo = (nu, nv, f, uvf = (u, v) => [u, v], flip = false) => {
	const p = [], t = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); p.push(q.x, q.y, q.z); t.push(...uvf(i / nu, j / nv)); }
	for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (flip) ix.push(a, c, b, b, c, d); else ix.push(a, b, c, b, d, c); }
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
};
const col = new THREE.Color();
/** 같은 재질끼리 합쳐 그리는 횟수를 줄인다 */
export class Batch {
	constructor(base = new THREE.Matrix4()) { this.parts = new Map(); this.base = base; }
	frame(m) { this.base = m; return this; }
	add(mat, geo, m, tint = '#fff', gain = 1) {
		const g = geo.index ? geo.toNonIndexed() : geo.clone();
		for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
		if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
		if (m) g.applyMatrix4(m); g.applyMatrix4(this.base); g.morphAttributes = {};
		const c = new Float32Array(g.attributes.position.count * 3), p = g.attributes.position;
		if (typeof tint === 'function') for (let i = 0; i < p.count; i++) { tint(col, p.getX(i), p.getY(i), p.getZ(i), i); c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b; }
		else { col.set(tint).multiplyScalar(gain); for (let i = 0; i < c.length; i += 3) { c[i] = col.r; c[i + 1] = col.g; c[i + 2] = col.b; } }
		g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.clearGroups();
		if (!this.parts.has(mat)) this.parts.set(mat, []); this.parts.get(mat).push(g); return this;
	}
	geos() { const o = {}; for (const [k, l] of this.parts) o[k] = mergeGeometries(l); return o; }
	build(mats, {shadow = true, cull = true} = {}) {
		const group = new THREE.Group(), geos = this.geos();
		for (const key of Object.keys(geos)) { const mat = mats[key]; if (!mat) throw new Error('재질 없음: ' + key); const mesh = new THREE.Mesh(geos[key], mat); mesh.frustumCulled = cull; const glow = mat.isMeshBasicMaterial; mesh.castShadow = shadow && !glow && !mat.transparent && !mat.userData.flat; mesh.receiveShadow = !glow; if (mat.userData.depth) mesh.customDepthMaterial = mat.userData.depth; mesh.name = key; group.add(mesh); }
		return group;
	}
	/** 여러 자리에 심는다. at: Matrix4[], tint?: Color[] */
	instances(mats, at, tints, {shadow = true, cell = 0} = {}) {
		const group = new THREE.Group(), geos = this.geos();
		if (cell) { // 땅을 칸으로 나눠, 화면 밖 칸은 그리지 않는다
			const map = new Map(); at.forEach((m, i) => { const k = Math.floor(m.elements[12] / cell) + '_' + Math.floor(m.elements[14] / cell); if (!map.has(k)) map.set(k, []); map.get(k).push(i); });
			for (const ids of map.values()) for (const key of Object.keys(geos)) { const mat = mats[key], mesh = new THREE.InstancedMesh(geos[key], mat, ids.length); ids.forEach((id, i) => { mesh.setMatrixAt(i, at[id]); if (tints) mesh.setColorAt(i, tints[id]); }); mesh.computeBoundingSphere(); mesh.castShadow = shadow && !mat.isMeshBasicMaterial; mesh.receiveShadow = !mat.isMeshBasicMaterial; if (mat.userData.depth) mesh.customDepthMaterial = mat.userData.depth; mesh.name = key; group.add(mesh); }
			return group;
		}
		for (const key of Object.keys(geos)) { const mat = mats[key], mesh = new THREE.InstancedMesh(geos[key], mat, at.length); at.forEach((m, i) => { mesh.setMatrixAt(i, m); if (tints) mesh.setColorAt(i, tints[i]); }); mesh.frustumCulled = false; mesh.castShadow = shadow && !mat.isMeshBasicMaterial; mesh.receiveShadow = !mat.isMeshBasicMaterial; if (mat.userData.depth) mesh.customDepthMaterial = mat.userData.depth; mesh.name = key; group.add(mesh); }
		return group;
	}
}
export const NOISE = `float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.1; a*=.5; } return s; }\n`;
/** 자연 3차 스플라인: 속도와 가속도가 모두 이어진다. 카메라가 멈칫거리지 않는다. keys: [[t, 값], ...] */
export const curve = (keys) => { const n = keys.length, x = keys.map((k) => k[0]), y = keys.map((k) => k[1]), u = new Array(n).fill(0), m = new Array(n).fill(0); for (let i = 1; i < n - 1; i++) { const s = (x[i] - x[i - 1]) / (x[i + 1] - x[i - 1]), p = s * m[i - 1] + 2; m[i] = (s - 1) / p; u[i] = ((6 * ((y[i + 1] - y[i]) / (x[i + 1] - x[i]) - (y[i] - y[i - 1]) / (x[i] - x[i - 1]))) / (x[i + 1] - x[i - 1]) - s * u[i - 1]) / p; } for (let i = n - 2; i >= 0; i--) m[i] = m[i] * m[i + 1] + u[i]; return (t) => { t = Math.min(x[n - 1], Math.max(x[0], t)); let i = 0; while (i < n - 2 && t > x[i + 1]) i++; const h = x[i + 1] - x[i], a = (x[i + 1] - t) / h, b = (t - x[i]) / h; return a * y[i] + b * y[i + 1] + (((a ** 3 - a) * m[i] + (b ** 3 - b) * m[i + 1]) * h * h) / 6; }; };
