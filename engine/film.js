// 렌더러: 한 프레임에 여러 순간을 겹쳐 모션 블러·피사계 심도·부드러운 그림자·하늘빛 차폐를 만든다
import {THREE, NOISE, halton, ss, mix, TAU, V} from './core.js';
const VS = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }';
const quad = (fs, uniforms, extra = {}) => new THREE.ShaderMaterial({vertexShader: VS, fragmentShader: `varying vec2 u;\n${fs}`, uniforms, depthTest: false, depthWrite: false, ...extra});
const makePost = (gl, w, h, multi, aa = 4) => {
	const rt = (x, y, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, Math.round(x)), Math.max(1, Math.round(y)), {type: THREE.HalfFloatType, depthBuffer: false, ...o});
	const scene = rt(w, h, {depthBuffer: true, samples: multi ? 0 : aa}), sum = rt(w, h, {type: THREE.FloatType}), down = [2, 4, 8, 16, 32, 64].map((k) => rt(w / k, h / k)), up = down.slice(0, -1).map((d) => rt(d.width, d.height));
	const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), stage = new THREE.Scene(); mesh.frustumCulled = false; stage.add(mesh);
	const draw = (m, to) => { mesh.material = m; gl.setRenderTarget(to); gl.render(stage, cam); };
	const add = quad('uniform sampler2D t; uniform float k; void main(){ vec3 c=texture2D(t,u).rgb; c=mix(vec3(0.),c,vec3(equal(c,c))); gl_FragColor=vec4(clamp(c,0.,40.)*k,1.); }', {t: {value: scene.texture}, k: {value: 1}}, {blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation});
	const dn = quad(`uniform sampler2D t; uniform vec2 px; uniform float first; vec3 g(float x,float y){ vec3 c=texture2D(t,u+vec2(x,y)*px).rgb; return first>.5? c/(1.+max(c.r,max(c.g,c.b))*.12):c; }
		void main(){ vec3 c=g(0.,0.)*.125+(g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.))*.125+(g(-2.,0.)+g(2.,0.)+g(0.,-2.)+g(0.,2.))*.0625+(g(-2.,-2.)+g(2.,-2.)+g(-2.,2.)+g(2.,2.))*.03125; gl_FragColor=vec4(c,1.); }`, {t: {value: null}, px: {value: new THREE.Vector2()}, first: {value: 0}});
	const upm = quad(`uniform sampler2D t,b; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) c+=texture2D(t,u+vec2(i,j)*px).rgb*(i==0?2.:1.)*(j==0?2.:1.)/16.; gl_FragColor=vec4(texture2D(b,u).rgb+c*.9,1.); }`, {t: {value: null}, b: {value: null}, px: {value: new THREE.Vector2()}});
	const end = quad(`uniform sampler2D t,b; uniform float ex,bloom,seed,fade,warm,sat,vig; uniform vec2 res;
		float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
		vec3 fit(vec3 v){ return (v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); }
		vec3 aces(vec3 c){ c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c; c=fit(c); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.); }
		void main(){ vec2 d=u-.5; float r2=dot(d,d); vec2 o=d*r2*.003;
			vec3 c=vec3(texture2D(t,u+o).r,texture2D(t,u).g,texture2D(t,u-o).b); c=mix(c,texture2D(b,u).rgb*.24,bloom);
			c*=ex*(1.-r2*vig); c=aces(c); c=pow(c,vec3(1./2.2));
			float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,sat); c+=mix(vec3(-.006,.0,.018),vec3(.016,.004,-.014),smoothstep(.1,.8,l))*warm;
			c+=(h(u*res+seed*61.7)-.5)*.022*(1.-l*.55); gl_FragColor=vec4(c*fade,1.); }`, {t: {value: sum.texture}, b: {value: up[0].texture}, ex: {value: 1}, bloom: {value: 0.1}, seed: {value: 0}, fade: {value: 1}, warm: {value: 1}, sat: {value: 1.08}, vig: {value: 0.6}, res: {value: new THREE.Vector2(w, h)}});
	return {scene, begin() { gl.setRenderTarget(sum); gl.setClearColor(0, 1); gl.clear(); }, accumulate(k) { add.uniforms.k.value = k; gl.autoClear = false; draw(add, sum); gl.autoClear = true; },
		finish(p) {
			down.forEach((d, i) => { const src = i ? down[i - 1] : sum; dn.uniforms.t.value = src.texture; dn.uniforms.px.value.set(1 / src.width, 1 / src.height); dn.uniforms.first.value = i ? 0 : 1; draw(dn, d); });
			for (let i = up.length - 1; i >= 0; i--) { const src = i === up.length - 1 ? down[i + 1] : up[i + 1]; upm.uniforms.t.value = src.texture; upm.uniforms.b.value = down[i].texture; upm.uniforms.px.value.set(1 / src.width, 1 / src.height); draw(upm, up[i]); }
			for (const k of ['ex', 'bloom', 'seed', 'fade', 'warm', 'sat', 'vig']) if (p[k] !== undefined) end.uniforms[k].value = p[k]; draw(end, null);
		}};
};
export const makeSky = () => {
	const c = () => ({value: new THREE.Color()}), uniforms = {zenith: c(), horizon: c(), glow: c(), lit: c(), dark: c(), sun: {value: V(1, 0, 0)}, disc: {value: 1}, night: {value: 0}, time: {value: 0}, ground: {value: 0}, cover: {value: 0.47}, moon: {value: V(0, 0, 0)}};
	const material = new THREE.ShaderMaterial({side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
		vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
		fragmentShader: `varying vec3 d; uniform vec3 zenith,horizon,glow,sun,lit,dark,moon; uniform float disc,night,time,ground,cover;\n${NOISE}
		void main(){ vec3 v=normalize(d); float y=max(v.y,0.), c=max(dot(v,sun),0.);
			vec3 col=mix(horizon,zenith,1.-exp(-y*3.4)); float low=exp(-y*5.);
			col+=glow*(pow(c,6.)*.35*low+pow(c,48.)*.7+pow(c,700.)*3.);
			vec2 p=v.xz/(v.y+.13); float n=fbm(p*vec2(.55,.9)+vec2(time*.012,2.)), m=fbm(p*vec2(.55,.9)+sun.xz*.22+vec2(time*.012,2.));
			float cl=smoothstep(cover,cover+.31,n)*smoothstep(.0,.12,v.y); float li=clamp((n-m)*3.2+.55,0.,1.);
			col=mix(col,mix(dark,lit,li)+glow*pow(c,8.)*.5,cl*.88);
			col+=glow*smoothstep(.99955,.9998,c)*disc*26.*(1.-cl*.8);
			vec2 g=v.xz/(v.y+.35)*62.; vec2 id=floor(g); float s=step(.985,h21(id))*smoothstep(.32,.0,length(fract(g)-.5)); col+=s*night*(1.-cl)*smoothstep(.05,.3,v.y)*vec3(.9,.95,1.)*1.4*h21(id+3.);
			if(dot(moon,moon)>.1){ float q=dot(v,moon); float r=length(cross(v,moon)); float mk=smoothstep(.034,.0325,r)*step(0.,q); vec2 mp=vec2(dot(v,normalize(cross(moon,vec3(0,1,0)))),v.y-moon.y)*60.; col=mix(col,vec3(1.,.93,.78)*(2.1-.9*fbm(mp*1.1+4.)),mk*(1.-cl*.6)); col+=vec3(.55,.5,.42)*exp(-r*9.)*.35*step(0.,q)*night; }
			if(ground>.5&&v.y<0.) col=mix(horizon*.45,vec3(.12,.10,.08)*(horizon+.1),smoothstep(0.,-.25,v.y));
			gl_FragColor=vec4(col,1.); }`});
	const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), material); mesh.frustumCulled = false; mesh.renderOrder = -10; return {mesh, uniforms, material};
};
const ca = new THREE.Color(), cb = new THREE.Color();
export const lookAt = (LOOKS, t) => { let i = 1; while (i < LOOKS.length - 1 && t > LOOKS[i].t) i++; const a = LOOKS[i - 1], b = LOOKS[i], k = ss(a.t, b.t, t); return {n: (p) => mix(a[p] ?? 0, b[p] ?? 0, k), c: (p, to) => to.copy(ca.set(a[p])).lerp(cb.set(b[p]), k)}; };
/**
 * setup({scene,cam,gl,sun}) → {looks, update(t), shot(t)}
 *  looks: 하늘과 빛 열쇠값.  update(t): 세상을 t초로.  shot(t): {focus, ap, ex, bloom, fade, center, span}
 */
export const createFilm = (canvas, W, H, fps, samples, setup) => {
	const gl = new THREE.WebGLRenderer({canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true}), multi = samples > 1;
	gl.setPixelRatio(1); gl.setSize(W, H, false); gl.toneMapping = THREE.NoToneMapping; gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
	const dbg = gl.getContext().getExtension('WEBGL_debug_renderer_info'), weak = !multi && /intel|uhd|iris|radeon\(tm\) (graphics|vega)|swiftshader|basic render/i.test(dbg ? gl.getContext().getParameter(dbg.UNMASKED_RENDERER_WEBGL) : ''), lite = {on: false}; let tick = 0; // 내장 그래픽: 재생 중에만 가볍게
	const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, W / H, 0.05, 6000); cam.rotation.order = 'YXZ'; const fog = new THREE.FogExp2(0, 0.002); scene.fog = fog;
	const sky = makeSky(), envScene = new THREE.Scene(), envSky = makeSky(); envSky.uniforms.ground.value = 1; envSky.uniforms.disc.value = 0.25; scene.add(sky.mesh); envScene.add(envSky.mesh);
	const dir = (size, bias) => { const l = new THREE.DirectionalLight('#fff', 1); l.castShadow = true; l.shadow.mapSize.setScalar(size); l.shadow.bias = bias; l.shadow.radius = 2.5; l.shadow.camera.near = 1; scene.add(l, l.target); return l; };
	const sun = dir(multi ? 4096 : 2048, -0.0003), dome = dir(multi ? 2048 : 1024, -0.0006);
	const film = setup({lite, scene, cam, gl, sky, sun, dome, fog, THREE}), full = makePost(gl, W, H, multi), pm = new THREE.PMREMGenerator(gl); let env = null, envKey = '', post = full, soft = 1; if (weak && film.heavy) { dome.shadow.intensity = 0; dome.shadow.autoUpdate = false; } /* 재생·정지 모두 같은 밝기 */ const posts = {1: full}, detail = (k) => { if (k === soft) return; soft = k; post = posts[k] ??= makePost(gl, Math.round(W * k), Math.round(H * k), false, weak ? 0 : 4); lite.on = weak && k < 1; if (film.heavy) { sun.shadow.autoUpdate = !lite.on; sun.shadow.needsUpdate = true; } gl.setSize(Math.round(W * k), Math.round(H * k), false); }; // 작업 창에서만: 버거우면 낮은 해상도로
	const sd = V(), side = V(), upv = V(), q = V();
	const light = (t) => {
		const l = lookAt(film.looks, t), el = l.n('el') * TAU / 360, az = l.n('az') * TAU / 360, night = l.n('night'); sd.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
		for (const u of [sky.uniforms, envSky.uniforms]) { for (const k of ['zenith', 'horizon', 'glow', 'lit', 'dark']) l.c(k, u[k].value); u.sun.value.copy(sd); u.night.value = ss(0.6, 1, night); u.time.value = t * (film.cloudSpeed ?? 1); u.cover.value = l.n('cover') || 0.47; if (film.moon) u.moon.value.copy(film.moon(t)); }
		l.c('horizon', fog.color); fog.color.multiplyScalar(film.fogGain ?? 1); fog.density = l.n('fog'); sun.intensity = l.n('sun') * ss(-0.03, 0.06, sd.y); l.c('sunColor', sun.color); if (film.moonlight) { const k = 1 - ss(-0.03, 0.06, sd.y); if (k > 0.5) { film.moonlight(t, sd, sun, k); } }
		l.c('zenith', dome.color); ca.copy(fog.color); dome.color.lerp(ca, 0.45); const m = Math.max(dome.color.r, dome.color.g, dome.color.b, 1e-4); dome.color.multiplyScalar(1 / m); dome.intensity = l.n('dome'); scene.environmentIntensity = l.n('env');
		const key = `${(t * (multi ? 30 : weak ? 8 : 20)) | 0}`; if (key !== envKey) { envKey = key; env?.dispose(); env = pm.fromScene(envScene, 0, 0.1, 10); scene.environment = env.texture; } return l;
	};
	const place = (l, d, s) => { const R = s.span, c = s.center; l.target.position.copy(c); l.position.copy(c).addScaledVector(d, R * 2.2); const k = l.shadow.camera; if (k.right !== R) { k.left = k.bottom = -R; k.right = k.top = R; k.far = R * 4.6; k.updateProjectionMatrix(); l.shadow.normalBias = R * 0.0009; } };
	const render = (t) => {
		light(t); post.begin(); let s; if (lite.on) { tick++; if (tick % 3 === 0 && film.heavy) sun.shadow.needsUpdate = true; }
		for (let i = 0; i < samples; i++) {
			const f = (i + 0.5) / samples, u = halton(i + 1, 2), v = halton(i + 1, 3), a = i * 2.39996; film.update(multi ? t + (f - 0.5) * 0.55 / fps : t); s = film.shot(t);
			// 해: 살짝 흔들어 반그림자를, 하늘빛: 반구 전체에서 받아 구석이 어두워지게 한다
			side.set(-sd.z, 0, sd.x).normalize(); upv.copy(side).cross(sd); const sr = multi ? Math.sqrt(f) * (film.sunSoft ?? 0.012) : 0; q.copy(sd).addScaledVector(side, Math.cos(a) * sr).addScaledVector(upv, Math.sin(a) * sr).normalize(); place(sun, q, s);
			if (multi) { const ph = u * TAU, r = Math.sqrt(v * 0.92); q.set(Math.cos(ph) * r, Math.sqrt(1 - r * r), Math.sin(ph) * r); } else q.set(0.25, 0.93, 0.27); place(dome, q, s);
			cam.updateProjectionMatrix(); cam.updateMatrixWorld();
			if (multi) { const rad = Math.sqrt(f) * (s.ap ?? 0), dx = Math.cos(a) * rad, dy = Math.sin(a) * rad, e = cam.projectionMatrix.elements, jx = halton(i + 1, 5) - 0.5, jy = halton(i + 1, 7) - 0.5; cam.translateX(dx); cam.translateY(dy); e[8] += (jx * 2) / W - (e[0] * dx) / s.focus; e[9] += (jy * 2) / H - (e[5] * dy) / s.focus; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
			gl.setRenderTarget(post.scene); gl.setClearColor(0, 1); gl.clear(); gl.render(scene, cam); post.accumulate(1 / samples);
		}
		post.finish({ex: s.ex ?? 1, bloom: s.bloom ?? 0.1, fade: s.fade ?? 1, warm: s.warm ?? 1, sat: s.sat ?? 1.08, vig: s.vig ?? 0.6, seed: (Math.round(t * fps) % 97) + 1});
	};
	return {THREE, weak, render, detail, gl, film, scene, cam, finish() { gl.setRenderTarget(null); const c = gl.getContext(); c.readPixels(0, 0, 1, 1, c.RGBA, c.UNSIGNED_BYTE, new Uint8Array(4)); }};
};
/** HyperFrames 연결: hf-seek 시각으로만 그린다. 내보낼 때는 여러 순간을 겹치고, 미리보기는 한 번만 그린다 */
const PLAY = 0.66, PLAY_WEAK = 0.4; // 작업 창에서 재생하는 동안의 해상도. 멈추면 원래 화질, 내보내기에는 영향 없음
export const mount = (setup, {fps = 60, samples = 12} = {}) => {
	const canvas = document.getElementById('stage'), forced = new URLSearchParams(location.search).get('samples') ?? window.FILM_SAMPLES, n = forced ? +forced : window.__HF_EXPORT_RENDER_SEEK_CONFIG ? samples : 1;
	const boot = async () => { await document.fonts.ready; await Promise.all([...document.fonts].map((f) => f.load().catch(() => 0))); const film = createFilm(canvas, 1920, 1080, fps, n, setup); const play = film.weak ? PLAY_WEAK : PLAY, ctx = film.gl.getContext(), info = ctx.getExtension('WEBGL_debug_renderer_info'), soft = /swiftshader|basic render|llvmpipe/i.test(info ? ctx.getParameter(info.UNMASKED_RENDERER_WEBGL) : ''), len = +(document.querySelector('[data-composition-id]')?.dataset.duration ?? 60), warm = n === 1 && !soft; if (warm) { film.detail(play); for (let t = 0; t < len; t += 1) film.render(t); film.detail(1); film.render(0); } /* 미리 한 번씩 그려 두어 재생 중 멈칫하지 않게 */ let last = -1, idle = 0, run = false;
		const go = (t) => { if (t === last) return; if (n === 1) run = t > last && t - last < (run ? 1.5 : 0.12); const playing = run; last = t; /* 렉으로 간격이 벌어져도 화질을 오가지 않는다 */ if (n > 1) { film.render(t); film.finish(); return; } if (window.FILM_FIXED) { film.render(t); return; }
			clearTimeout(idle); film.detail(playing ? play : 1); film.render(t); if (playing) idle = setTimeout(() => { run = false; film.detail(1); film.render(last); }, 900); }; window.__film = {go, film, samples: n}; window.addEventListener('hf-seek', (e) => go(e.detail.time)); go(window.__filmTime ?? 0); };
	window.addEventListener('hf-seek', (e) => { window.__filmTime = e.detail.time; }); window.__hf = window.__hf || {}; const b = (window.__hf.buildReady = window.__hf.buildReady || {}); return (b.film = boot());
};
