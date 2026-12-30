/* 서울 영상 엔진: 사진을 깊이 있는 공간으로 세우고, 여러 순간을 겹쳐 모션 블러와 초점 흐림을 만든다.
   모든 화면은 시간 t만으로 결정된다. 장면 순서와 카메라는 shots.js에 있다. */
(function () {
  const T = window.THREE, W = 1920, H = 1080, AR = W / H;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
  /* 반복되지 않는 부드러운 떨림 -1~1 */
  const drift = (x, seed = 0) => { const i = Math.floor(x), f = x - i, k = f * f * f * (f * (f * 6 - 15) + 10); return hash(i + seed * 57.3) * (1 - k) + hash(i + 1 + seed * 57.3) * k; };
  /* 열쇠값 [시각, 값]을 멈춤 없이 잇는다(단조 3차 보간) */
  const key = (t, K) => {
    const n = K.length; if (t <= K[0][0]) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1];
    const sl = (i) => (K[i + 1][1] - K[i][1]) / (K[i + 1][0] - K[i][0]);
    const tan = (i) => { if (i === 0) return sl(0); if (i === n - 1) return sl(n - 2); const a = sl(i - 1), b = sl(i), p = K[i][0] - K[i - 1][0], q = K[i + 1][0] - K[i][0]; return a * b <= 0 ? 0 : (3 * (p + q)) / ((2 * q + p) / a + (q + 2 * p) / b); };
    let i = 0; while (t > K[i + 1][0]) i++;
    const h = K[i + 1][0] - K[i][0], x = (t - K[i][0]) / h, y = x * x, z = y * x;
    return (2 * z - 3 * y + 1) * K[i][1] + (z - 2 * y + x) * h * tan(i) + (3 * y - 2 * z) * K[i + 1][1] + (z - y) * h * tan(i + 1);
  };
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  const NOISE = `
  float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.;a*=.5;}return s;}`;

  const image = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("불러오지 못함: " + url)); i.src = url; });
  const texture = async (url) => { const t = new T.Texture(await image(url)); t.colorSpace = T.NoColorSpace; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 8; t.premultiplyAlpha = false; t.needsUpdate = true; return t; };
  const depthMap = async (url) => {
    const i = await image(url), c = document.createElement("canvas"); c.width = i.width; c.height = i.height;
    const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(i, 0, 0); const p = x.getImageData(0, 0, c.width, c.height).data, d = new Float32Array(c.width * c.height);
    for (let k = 0; k < d.length; k++) d[k] = (p[k * 4] * 256 + p[k * 4 + 1]) / 65535;
    const t = new T.DataTexture(d, c.width, c.height, T.RedFormat, T.FloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return { t, d, w: c.width, h: c.height / 2 };
  };

  /* ── 사진 공간 ── zn/zf: 가장 가까운/먼 곳까지의 거리, fov: 사진의 세로 화각, fx: 추가 셰이더 */
  async function photo(name, o) {
    const [col, back, dep] = await Promise.all([texture(`assets/world/${name}.${o.alpha ? "webp" : "jpg"}`), texture(`assets/world/${name}.b.webp`), depthMap(`assets/world/${name}.d.png`)]);
    const asp = col.image.width / col.image.height, tan = Math.tan((o.fov || 42) * Math.PI / 360);
    dep.t.minFilter = dep.t.magFilter = T.LinearFilter;
    const shared = { col: { value: col }, back: { value: back }, dep: { value: dep.t }, ds: { value: new T.Vector2(dep.w, dep.h) }, tan: { value: new T.Vector2(tan * asp, tan) }, zr: { value: new T.Vector2(1 / o.zf, 1 / o.zn) }, ipv: { value: new T.Matrix4() }, pv: { value: new T.Matrix4() }, t: { value: 0 }, wind: { value: 0 }, haze: { value: new T.Vector4(1, 1, 1, 0) }, gain: { value: new T.Color(1, 1, 1) }, boost: { value: o.boost == null ? 0.35 : o.boost }, res: { value: new T.Vector2(W, H) }, ...(o.uniforms || {}) };
    /* 화면의 점마다 광선을 쏘아 사진의 깊이와 만나는 곳을 찾는다. 광선은 (사진 좌표, 1/거리) 공간에서 직선이다.
       앞 층의 뒤로 숨는 광선은 가려진 곳을 채워 둔 뒤 층에서 다시 찾는다. */
    const g = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: shared, depthFunc: 3, defines: { ALPHA: o.alpha ? 1 : 0, STEPS: o.steps || 56 },
      vertexShader: "varying vec2 q;void main(){q=position.xy;gl_Position=vec4(position.xy,.0,1.);}",
      fragmentShader: `precision highp float;varying vec2 q;uniform sampler2D dep,col,back;uniform vec2 ds,tan,zr,res;uniform mat4 ipv,pv;uniform float t,wind,boost;uniform vec4 haze;uniform vec3 gain;${NOISE}
      vec2 mir(vec2 q){q=abs(q);return 1.-abs(1.-q);}
      vec3 lin(vec3 c){c=pow(max(c,0.),vec3(2.2));return c*(1.+boost*pow(max(c.r,max(c.g,c.b)),4.));}
      vec2 A,Bv,sway;
      vec2 at(float d){return A+Bv*mix(zr.x,zr.y,d)+sway*smoothstep(.02,.3,d);}
      float dp(vec2 u,float L){vec2 m=mir(u);float y=clamp((1.-m.y)*ds.y,.5,ds.y-.5)+L*ds.y;float x=clamp(m.x*ds.x,.5,ds.x-.5);float l=textureLod(dep,vec2(x/ds.x,y/(2.*ds.y)),0.).r;float n=texelFetch(dep,ivec2(int(x),int(y)),0).r;return abs(l-n)>.012?n:l;}
      /* 돌려주는 값: 만난 깊이, 어긋난 정도 */
      vec2 march(float L){float hi=1.02,lo=1.02;for(int i=1;i<=STEPS;i++){lo=1.02-1.02*float(i)/float(STEPS);if(dp(at(lo),L)>=lo)break;hi=lo;}for(int i=0;i<7;i++){float m=(hi+lo)*.5;if(dp(at(m),L)>=m)lo=m;else hi=m;}return vec2(lo,dp(at(lo),L)-lo);}
      ${o.head || ""}
      void main(){vec4 h=ipv*vec4(q,1.,1.);vec3 dir=h.xyz/h.w-cameraPosition;vec2 k=dir.xy/-dir.z;if(dir.z>=0.)discard;
      A=k/(2.*tan)+.5;Bv=(cameraPosition.xy+cameraPosition.z*k)/(2.*tan);sway=vec2(0.);
      if(wind>0.){vec2 b=A;sway=wind*.0045*vec2(vn(b*4.+vec2(t*.9,t*.3))+.2*vn(b*10.+t*1.2)-.6,(vn(b*5.+vec2(9.,t*.8))-.5)*.7);}
      vec2 r=march(0.);float d=r.x;vec2 uv=mir(at(d));vec4 s=texture2D(col,uv);bool bk=r.y>.022;
      #if ALPHA==1
      bk=bk||s.a<.5;
      #endif
      if(bk){r=march(1.);d=r.x;uv=mir(at(d));s=texture2D(back,uv);}
      #if ALPHA==1
      if(s.a<.5)discard;
      #endif
      float Z=1./mix(zr.x,zr.y,d);vec2 p=at(d);vec3 wp=vec3((p-.5)*2.*tan*Z,-Z);
      vec3 c=lin(s.rgb);${o.fx || ""}
      c=mix(c,haze.rgb,haze.a*pow(1.-clamp(d*1.6,0.,1.),2.));gl_FragColor=vec4(c*gain,1.);vec4 cp=pv*vec4(wp,1.);gl_FragDepth=clamp(cp.z/cp.w*.5+.5,0.,.99999);}` }));
    g.frustumCulled = false; g.renderOrder = 1;
    g.onBeforeRender = (_, __, cam) => { shared.ipv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); shared.pv.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); };
    const z = (d) => 1 / (1 / o.zf + d * (1 / o.zn - 1 / o.zf));
    return { g, u: shared, asp, tan, fit: tan * asp / AR, zf: o.zf, zn: o.zn,
      /* 사진 좌표(왼쪽 위가 0,0)의 실제 3D 위치 */
      at(u, v) { const D = dep.d[clamp(Math.round(v * dep.h), 0, dep.h - 1) * dep.w + clamp(Math.round(u * dep.w), 0, dep.w - 1)], Z = z(D); return new T.Vector3((u - 0.5) * 2 * tan * asp * Z, (0.5 - v) * 2 * tan * Z, -Z); } };
  }
  /* 사진 한 장을 먼 배경판으로 */
  async function backdrop(url, z, wd, y = 0, fx = "", post = "") {
    const map = await texture(url), h = wd * map.image.height / map.image.width, u = { map: { value: map }, t: { value: 0 }, gain: { value: new T.Color(1, 1, 1) } };
    const m = new T.Mesh(new T.PlaneGeometry(wd, h), new T.ShaderMaterial({ uniforms: u, depthWrite: false, vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec2 v;uniform sampler2D map;uniform float t;uniform vec3 gain;${NOISE}void main(){vec2 q=v;${fx}vec3 c=pow(texture2D(map,q).rgb,vec3(2.2));c*=1.+.3*pow(max(c.r,max(c.g,c.b)),3.);${post}gl_FragColor=vec4(c*gain,1.);}` }));
    m.position.set(0, y, -z); m.renderOrder = -2; m.frustumCulled = false; return { m, u };
  }
  /* 공간 안에 서 있는 글자 */
  function word(text, h, spacing = 0.12, color = "#fff6e6") {
    const c = document.createElement("canvas"), S = 420; c.width = 3600; c.height = 640; const x = c.getContext("2d"); x.font = `700 ${S}px "Noto Serif KR"`; x.letterSpacing = S * spacing + "px"; x.textAlign = "center"; x.textBaseline = "alphabetic"; x.fillStyle = "#fff"; x.fillText(text, 1800 + S * spacing / 2, 480);
    const map = new T.CanvasTexture(c); map.colorSpace = T.NoColorSpace; map.generateMipmaps = true; map.minFilter = T.LinearMipmapLinearFilter; map.anisotropy = 8;
    const u = { map: { value: map }, op: { value: 1 }, c: { value: new T.Color(color) } }, s = h / S;
    const m = new T.Mesh(new T.PlaneGeometry(3600 * s, 640 * s), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}", fragmentShader: "varying vec2 v;uniform sampler2D map;uniform float op;uniform vec3 c;void main(){float a=texture2D(map,v).a*op;gl_FragColor=vec4(c,a);}" }));
    m.renderOrder = -1; m.frustumCulled = false; return { m, u };
  }

  /* ── 꽃잎과 단풍잎 ── 사진과 같은 공간에서 날리므로 가지 뒤로 숨기도 한다 */
  function petals(n, scale, leaf, c1, c2, seed) {
    const g = new T.InstancedBufferGeometry(), p = new T.PlaneGeometry(1, 1, 4, 4), R = rng(seed), s = new Float32Array(n * 4), k = new Float32Array(n * 4);
    g.index = p.index; g.setAttribute("position", p.attributes.position); g.setAttribute("uv", p.attributes.uv); for (let i = 0; i < n * 4; i++) { s[i] = R(); k[i] = R(); }
    g.setAttribute("s", new T.InstancedBufferAttribute(s, 4)); g.setAttribute("k", new T.InstancedBufferAttribute(k, 4)); g.instanceCount = n;
    const u = { t: { value: 0 }, gust: { value: 0 }, amt: { value: 1 }, sc: { value: scale }, light: { value: 1 }, c1: { value: new T.Color(c1).convertSRGBToLinear() }, c2: { value: new T.Color(c2).convertSRGBToLinear() } };
    const m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide, defines: { LEAF: leaf },
      vertexShader: `attribute vec4 s,k;uniform float t,gust,sc,amt;varying vec2 v;varying float sh,rim;varying vec4 kk;
      mat3 rot(vec3 a){vec3 c=cos(a),d=sin(a);return mat3(c.y*c.z,c.y*d.z,-d.y,d.x*d.y*c.z-c.x*d.z,d.x*d.y*d.z+c.x*c.z,d.x*c.y,c.x*d.y*c.z+d.x*d.z,c.x*d.y*d.z-d.x*c.z,c.x*c.y);}
      void main(){v=uv;kk=k;float dist=mix(2.2,24.,pow(s.z,1.3)),sp=.55+s.w*.9;float wx=dist*1.5+3.,wy=dist*.95+2.;
      vec3 o=vec3((fract(s.x+(t*.9*sp+gust*(8.+8.*k.w))/wx)-.5)*wx,(fract(s.y-(t*.62*sp-gust*k.z*3.)/wy)-.5)*wy,-dist);o.x+=sin(t*1.1*sp+k.x*6.28)*.35;o.y+=sin(t*1.6*sp+k.z*6.28)*.12;
      vec3 q=position;q.z+=(q.x*q.x*1.5-q.y*q.y*.6);float sz=(LEAF==1?.42:.17)*(.7+k.y*.7)*step(k.w,amt);
      vec3 a=vec3(t*1.7*sp+k.x*6.28+gust*4.,t*1.2*sp+k.y*6.28,t*.8+k.z*6.28);mat3 M=rot(a);vec3 N=normalize(M*vec3(-q.x*3.,q.y*1.2,1.));vec3 L=normalize(vec3(.35,.85,.25));
      sh=.42+.75*abs(dot(N,L));rim=pow(max(0.,1.-abs(N.z)),2.);gl_Position=projectionMatrix*viewMatrix*vec4((M*q*sz+o)*sc,1.);}`,
      fragmentShader: `varying vec2 v;varying float sh,rim;varying vec4 kk;uniform float light;uniform vec3 c1,c2;
      void main(){vec2 p=(v-.5)*2.;float r=length(p),a=atan(p.x,p.y);
      #if LEAF==1
      float e=.30+.60*pow(abs(cos(a*2.5)),2.2)*(1.-.45*smoothstep(1.4,3.1,abs(a)))+.035*cos(a*26.);e=max(e,step(abs(p.x),.018)*step(p.y,0.)*.95);
      #else
      float e=.92*(.62+.38*cos(a*.5))-.16*smoothstep(.35,0.,abs(a));e*=mix(1.,.72,abs(sin(a)));
      #endif
      if(r>e)discard;vec3 c=mix(c1,c2,kk.w*.8+.2*r)*sh;
      #if LEAF==1
      float vein=smoothstep(.09,.0,abs(sin(a*2.5+1.5708))*r);c*=1.+.35*vein;
      #endif
      gl_FragColor=vec4(c*light*(1.+rim*.5),1.);}` }));
    m.frustumCulled = false; m.renderOrder = 3; return { m, u };
  }
  /* 햇빛에 떠다니는 먼지 */
  function dust(n, box, color, seed) {
    const R = rng(seed), g = new T.BufferGeometry(), p = new Float32Array(n * 3), k = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) { p[i] = R(); k[i] = R(); }
    g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("k", new T.BufferAttribute(k, 3));
    const u = { t: { value: 0 }, op: { value: 1 }, box: { value: new T.Vector3(...box) }, c: { value: new T.Color(color) } };
    const m = new T.Points(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: "attribute vec3 k;uniform float t;uniform vec3 box;varying float f;void main(){vec3 q=fract(position+vec3(t*.012*(k.x-.3),t*.009*(k.y-.4),0.));vec3 o=vec3((q.x-.5)*box.x,(q.y-.5)*box.y,-.8-q.z*box.z)+.06*vec3(sin(t*.7+k.x*9.),cos(t*.5+k.y*9.),0.);vec4 mv=viewMatrix*vec4(o,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp((2.+5.*k.z)*2.4/-mv.z,1.,9.);f=(.35+.65*pow(.5+.5*sin(t*1.3*(.5+k.x)+k.z*40.),3.))*smoothstep(0.,.15,q.y)*smoothstep(1.,.85,q.y);}",
      fragmentShader: "varying float f;uniform float op;uniform vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*pow(max(0.,1.-d),1.6)*f*op,1.);}" }));
    m.frustumCulled = false; m.renderOrder = 5; return { m, u };
  }
  /* 김 */
  function steam(pos, w, h, seed, amt = 0.5) {
    const u = { t: { value: 0 }, op: { value: amt }, sd: { value: seed } }, m = new T.Mesh(new T.PlaneGeometry(w, h), new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: false,
      vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec2 v;uniform float t,op,sd;${NOISE}void main(){vec2 q=vec2(v.x*2.4,v.y*1.7-t*.42)+sd;float a=fbm(q+vec2(fbm(q*1.3+t*.12)*1.6,0.));a=smoothstep(.42,.86,a);float e=smoothstep(0.,.32,v.x)*smoothstep(1.,.68,v.x)*smoothstep(0.,.22,v.y)*smoothstep(1.,.35,v.y);gl_FragColor=vec4(vec3(1.,.96,.9)*1.05,a*e*op);}` }));
    m.position.copy(pos); m.renderOrder = 6; m.frustumCulled = false; return { m, u };
  }

  /* ── 단청 문 ── */
  function doors(map) {
    const g = new T.Group(), u = { map: { value: map }, glow: { value: 0 }, amb: { value: 0 }, open: { value: 0 } }, w = 3.55, h = 4.75, leaf = [];
    for (const side of [-1, 1]) {
      const hinge = new T.Group(), geo = new T.PlaneGeometry(w, h, 1, 1), uv = geo.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, (uv.getX(i) + (side < 0 ? 0 : 1)) * 0.5);
      const mk = (edge) => new T.ShaderMaterial({ uniforms: u, side: T.DoubleSide, defines: { EDGE: edge }, vertexShader: "varying vec2 v,l;varying vec3 n;void main(){v=uv;l=position.xy;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}",
        fragmentShader: `varying vec2 v,l;varying vec3 n;uniform sampler2D map;uniform float glow,amb;
        float lum(vec2 q){return dot(texture2D(map,q).rgb,vec3(.3,.6,.1));}
        void main(){
        #if EDGE==1
        gl_FragColor=vec4(vec3(.30,.05,.03)*(amb*.6+glow*1.7),1.);return;
        #endif
        vec3 c=pow(texture2D(map,v).rgb,vec3(2.2));vec2 e=vec2(.0011,.0016);vec2 b=vec2(lum(v+vec2(e.x,0.))-lum(v-vec2(e.x,0.)),lum(v+vec2(0.,e.y))-lum(v-vec2(0.,e.y)));
        float s=abs(v.x-.5)*2.;float side=sign(v.x-.5);vec3 N=normalize(vec3(-b*2.2,1.));vec3 L=normalize(vec3(-side*.9,.25,.42));float df=max(0.,dot(N,L));float sp=pow(max(0.,dot(N,normalize(L+vec3(0,0,1)))),40.);
        float fall=exp(-s*2.6);vec3 warm=vec3(1.,.72,.42);c=c*(amb*vec3(.55,.66,.85)*(1.-.45*length((v-.5)*vec2(1.4,1.6)))+warm*glow*fall*df*2.6)+warm*sp*glow*fall*.28;
        float plank=smoothstep(.0,.0016,abs(fract(v.x*12.)-.5)/12.);c*=mix(.55,1.,plank);gl_FragColor=vec4(c,1.);}` });
      const m = new T.Mesh(geo, mk(0)); m.position.x = -side * w / 2; const ed = new T.Mesh(new T.PlaneGeometry(0.16, h), mk(1)); ed.rotation.y = Math.PI / 2; ed.position.set(-side * w, 0, -0.08); hinge.add(m, ed); hinge.position.set(side * w, 0, -4); g.add(hinge); leaf.push(hinge); m.frustumCulled = ed.frustumCulled = false; }
    return { g, u, set(a) { leaf[0].rotation.y = a; leaf[1].rotation.y = -a; } };
  }

  /* ── 등불 ── */
  function lanterns(n, wy, scale) {
    const R = rng(613), prof = [[0.02, -0.62], [0.3, -0.62], [0.37, -0.5], [0.47, -0.2], [0.5, 0.05], [0.47, 0.3], [0.38, 0.52], [0.3, 0.62], [0.02, 0.62]].map((q) => new T.Vector2(q[0], q[1]));
    const lg = new T.LatheGeometry(prof, 28), g = new T.InstancedBufferGeometry(); g.index = lg.index; for (const k of ["position", "normal", "uv"]) g.setAttribute(k, lg.attributes[k]);
    const gg = new T.InstancedBufferGeometry(), pl = new T.PlaneGeometry(1, 1); gg.index = pl.index; gg.setAttribute("position", pl.attributes.position); gg.setAttribute("uv", pl.attributes.uv);
    const s = new Float32Array(n * 4), k = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const d = i < 8 ? 3.6 + i * 0.55 : 6.5 + Math.pow(R(), 0.8) * 25; let x = (R() - 0.5) * 1.7 * d; if (i < 8) x = (i % 2 ? 1 : -1) * d * (0.34 + 0.26 * R()); s.set([x, R(), -d, 0.6 + R() * 0.8], i * 4); k.set([R(), R(), R(), R()], i * 4); }
    for (const G of [g, gg]) { G.setAttribute("s", new T.InstancedBufferAttribute(s, 4)); G.setAttribute("k", new T.InstancedBufferAttribute(k, 4)); G.instanceCount = n; }
    const u = { t: { value: 0 }, mir: { value: 0 }, op: { value: 1 }, wy: { value: wy }, sc: { value: scale }, lift: { value: 0 } };
    const place = `attribute vec4 s,k;uniform float t,mir,wy,sc,lift;
      vec3 org(){float D=-s.z;float up=(t*(.34+.34*s.w)+(k.y-.62)*7.5*(.55+D*.03));float bob=.05*sin(t*1.3+k.x*6.28);float y=wy+sc*.62+bob+(up>0.?up*up/(up+1.2):0.)*(.65+D*.022)+lift*(.6+k.z);if(mir>.5)y=2.*wy-y;return vec3(s.x+sin(t*.5+k.x*6.28)*.22+t*.05*(k.w-.3),y,s.z);}`;
    const body = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, vertexShader: `${place}varying vec3 P,N,V;varying float fk;void main(){P=position;float a=t*.35*(k.z-.5)*2.+k.x*6.28,tl=.12*sin(t*.9+k.w*6.28);mat3 Y=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a));mat3 Z=mat3(cos(tl),sin(tl),0.,-sin(tl),cos(tl),0.,0.,0.,1.);vec3 q=Z*(Y*position)*sc;if(mir>.5)q.y=-q.y;vec4 mv=viewMatrix*vec4(org()+q,1.);N=normalize(Z*(Y*normal));V=normalize(-mv.xyz);fk=.9+.1*sin(t*7.*(.6+k.z)+k.x*40.)*sin(t*3.1+k.y*20.);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `varying vec3 P,N,V;varying float fk;uniform float op,mir;${NOISE}void main(){float y=(P.y+.62)/1.24;float a=atan(P.z,P.x);float rib=smoothstep(.0,.13,abs(fract(a*1.9099)-.5));float paper=.82+.3*vn(vec2(a*9.,P.y*26.))+.12*vn(vec2(a*50.,P.y*70.));
      float core=exp(-pow((y-.27)*2.2,2.));float f=clamp(abs(dot(N,V)),0.,1.);vec3 c=mix(vec3(.52,.075,.012),vec3(1.5,.52,.10),core)*paper;c+=vec3(2.6,1.45,.5)*pow(core,3.)*pow(f,1.5);c*=.45+.7*f;c*=mix(.5,1.,rib);
      if(P.y>.56||P.y<-.56)c=vec3(.10,.03,.012)+vec3(2.2,1.,.3)*step(P.y,-.6)*.8;gl_FragColor=vec4(c*fk*op*.62,1.);}` }));
    const glow = new T.Mesh(gg, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: `${place}varying vec2 v;void main(){v=uv;vec4 mv=viewMatrix*vec4(org(),1.);mv.xy+=position.xy*sc*4.4;gl_Position=projectionMatrix*mv;}`, fragmentShader: "varying vec2 v;uniform float op;void main(){float d=length(v-.5)*2.;gl_FragColor=vec4(vec3(1.,.42,.11)*pow(max(0.,1.-d),2.8)*.10*op,1.);}" }));
    body.frustumCulled = glow.frustumCulled = false; body.renderOrder = 2; glow.renderOrder = 7; const G = new T.Group(); G.add(body, glow); return { g: G, u };
  }

  /* ── 도로의 빛 ── 사진 속 차선을 3D로 세우고 그 위로 빛이 달린다 */
  function lanes(ph, list) {
    const pos = [], a = [], idx = []; let off = 0;
    list.forEach((L, li) => { const pts = L.p, N = 220, V = []; for (let i = 0; i <= N; i++) { const x = i / N * (pts.length - 1), j = Math.min(pts.length - 2, x | 0), f = x - j, g = (k) => pts[clamp(k, 0, pts.length - 1)], c = (n) => { const p0 = g(j - 1)[n], p1 = g(j)[n], p2 = g(j + 1)[n], p3 = g(j + 2)[n]; return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f); }; const q = ph.at(c(0), clamp(c(1), 0, 0.995)); V.push(q); }
      for (let k = 0; k < 3; k++) for (let i = 1; i < V.length; i++) for (let n = 0; n < 3; n++) { const cc = "xyz"[n]; V[V.length - 1 - i][cc] = V[V.length - 1 - i][cc] * 0.5 + V[V.length - i][cc] * 0.5; }
      let len = 0; V.forEach((q, i) => { if (i) len += q.distanceTo(V[i - 1]); const w = L.w; for (const s of [-1, 1]) { pos.push(q.x + s * w, q.y + 0.03 + L.h, q.z); a.push(len, s, li, L.white ? 1 : 0); } if (i < V.length - 1) { const b = off + i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }); off += V.length * 2; });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute("a", new T.BufferAttribute(new Float32Array(a), 4)); g.setIndex(idx);
    const u = { d: { value: 0 }, op: { value: 1 } }, m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, transparent: true, side: T.DoubleSide, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, vertexShader: "attribute vec4 a;varying vec4 q;void main(){q=a;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec4 q;uniform float d,op;${NOISE}float car(float x,float s){float c=floor(x),f=fract(x);return step(.35,h21(vec2(c,s)))*smoothstep(0.,.55,f)*smoothstep(1.,.97,f);}
      void main(){float w=q.w;float x=(q.x*(w>.5?1.:-1.)+d*(w>.5?1.15:1.))*.17;x=w>.5?x:-x*-1.;float c=car(x+q.z*.37,q.z)+.6*car(x*.61+q.z*.71,q.z+9.);float l=max(0.,1.-abs(q.y));float k=pow(l,1.5)*c+pow(l,9.)*c*2.5;vec3 col=mix(vec3(1.,.10,.03),vec3(1.,.86,.66),w);gl_FragColor=vec4(col*k*op*1.5,1.);}` }));
    m.frustumCulled = false; m.renderOrder = 4; return { m, u };
  }
  /* 빛 터널 */
  function trails(n) {
    const R = rng(2026), g = new T.InstancedBufferGeometry(), p = new T.PlaneGeometry(1, 1, 1, 48); g.index = p.index; g.setAttribute("position", p.attributes.position); g.setAttribute("uv", p.attributes.uv);
    const s = new Float32Array(n * 4), c = new Float32Array(n * 3), pal = ["#ff2a10", "#ff4a1b", "#ff7a2c", "#ffc98a", "#fff0da", "#ffe0b4"];
    for (let i = 0; i < n; i++) { const L = i % 2, up = R() < 0.3, x = (L ? 1 : -1) * (1.2 + R() * 9); s.set([up ? (R() - 0.5) * 34 : x, up ? 4 + R() * 10 : R() * 1.1, R(), 0.5 + R()], i * 4); const k = new T.Color(L ? pal[(R() * 3) | 0] : pal[3 + ((R() * 3) | 0)]); const br = 0.3 + 1.4 * Math.pow(R(), 3); c.set([k.r * br, k.g * br, k.b * br], i * 3); }
    g.setAttribute("s", new T.InstancedBufferAttribute(s, 4)); g.setAttribute("c", new T.InstancedBufferAttribute(c, 3)); g.instanceCount = n;
    const u = { d: { value: 0 }, len: { value: 20 }, op: { value: 0 }, bend: { value: 1 } }, m = new T.Mesh(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      vertexShader: `attribute vec4 s;attribute vec3 c;uniform float d,len,bend;varying vec2 v;varying vec3 col;varying float f;void main(){v=uv;col=c;float D=260.;float dir=s.x>0.&&s.y<2.?-1.:1.;float z0=mod(s.z*D+dir*d*s.w,D);float z=-(D-z0)+(uv.y-.5)*len*s.w+6.;float q=-z/100.;vec3 P=vec3(s.x+bend*q*q*9.,s.y-2.4+q*q*3.,z);P.x+=position.x*(.05+.0030*(-z))*1.6;f=smoothstep(-250.,-110.,z);gl_Position=projectionMatrix*vec4(P,1.);}`,
      fragmentShader: "varying vec2 v;varying vec3 col;varying float f;uniform float op;void main(){float x=max(0.,1.-abs(v.x-.5)*2.);float e=smoothstep(0.,.25,v.y)*smoothstep(1.,.75,v.y);gl_FragColor=vec4((col*1.7*pow(x,1.4)+col*3.*pow(x,7.))*e*f*op,1.);}" }));
    m.frustumCulled = false; m.renderOrder = 8; return { m, u };
  }

  /* ── 불꽃 ── 실제 거리에서 터져 건물 뒤로 가려진다. q: {x,y,z,t,r,c,c2,kind} */
  function fireworks(bursts) {
    const R = rng(815), per = 420, tail = 22, ro = 40, N = bursts.length * (per * tail + ro), b = new Float32Array(N * 4), v = new Float32Array(N * 4), c = new Float32Array(N * 3), pos = new Float32Array(N * 3), e = new Float32Array(N * 2); let j = 0;
    for (const q of bursts) { const A = new T.Color(q.c), B = new T.Color(q.c2 || q.c), wil = q.kind === "willow" ? 1 : 0;
      for (let i = 0; i < per; i++) { const z = 2 * (i + 0.5) / per - 1, a = i * 2.39996 + q.t, rr = Math.sqrt(1 - z * z), inn = i % 4 === 0, sp = q.r * (0.9 + 0.14 * R()) * (inn ? 0.5 : 1), k = inn ? B : A, h = R();
        for (let l = 0; l < tail; l++, j++) { pos.set([q.x, q.y, q.z], j * 3); b.set([q.t, l, h, wil], j * 4); v.set([Math.cos(a) * rr * sp, z * sp, Math.sin(a) * rr * sp, 0], j * 4); c.set([k.r, k.g, k.b], j * 3); } }
      for (let l = 0; l < ro; l++, j++) { pos.set([q.x, q.y, q.z], j * 3); b.set([q.t, l, R(), 0], j * 4); v.set([(R() - 0.5) * 0.6, q.r * 2.4, 0, 1], j * 4); c.set([1, 0.62, 0.28], j * 3); } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("b", new T.BufferAttribute(b, 4)); g.setAttribute("v", new T.BufferAttribute(v, 4)); g.setAttribute("c", new T.BufferAttribute(c, 3));
    const u = { t: { value: 0 } }, m = new T.Points(g, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: `attribute vec4 b,v;attribute vec3 c;uniform float t;varying vec4 k;void main(){vec3 p=position;float a;
      if(v.w>.5){a=(t-b.x+1.05)-b.y*.012;float x=clamp(a/1.05,0.,1.);p.y-=v.y*pow(1.-x,2.);p.x+=v.x*(1.-x)*.4+.12*sin(x*30.);k=vec4(c,step(0.,a)*step(t,b.x+.03)*(1.-b.y/40.)*.55*(1.-x*.6));gl_PointSize=mix(4.5,1.5,b.y/40.);}
      else{a=t-b.x-b.y*mix(.012,.028,b.w);float life=mix(1.75,3.1,b.w)*(.8+.35*b.z);float kd=mix(2.7,2.1,b.w);float s=1.-exp(-kd*max(a,0.));p+=v.xyz*s;p.y-=(b.w>.5?1.5:1.1)*a*a*length(v.xyz)*.075;float on=step(0.,a)*step(a,life);float f=pow(1.-clamp(a/life,0.,1.),1.4);float tw=mix(1.,.25+1.4*step(.45,fract(sin(floor(a*30.)*12.9+b.z*78.2)*437.5)),smoothstep(.55,.85,a/life));
      k=vec4(mix(vec3(1.6,1.45,1.2),c,smoothstep(0.,.28,a)),on*f*tw*pow(1.-b.y/22.,1.4));gl_PointSize=mix(6.2,2.4,b.y/22.)*(.75+.5*b.z)*(1.+.8*exp(-8.*max(a,0.)));}
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);if(k.a<=0.)gl_Position=vec4(2.,2.,2.,1.);}`,
      fragmentShader: "varying vec4 k;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(k.rgb*pow(max(0.,1.-d),1.3)*k.a*3.4,1.);}" }));
    m.frustumCulled = false; m.renderOrder = 4; return { m, u };
  }

  /* ── 겹치기, 빛 번짐, 색 ── */
  function makePost(gl) {
    const VS = "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}";
    const quad = (fs, un, ex = {}) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: "varying vec2 u;" + fs, uniforms: un, depthTest: false, depthWrite: false, ...ex });
    const rt = (x, y, o = {}) => new T.WebGLRenderTarget(Math.max(1, Math.round(x)), Math.max(1, Math.round(y)), { type: T.HalfFloatType, depthBuffer: false, ...o });
    const scene = rt(W, H, { depthBuffer: true, samples: 4 }), sum = rt(W, H, { type: T.FloatType }), down = [2, 4, 8, 16, 32, 64].map((k) => rt(W / k, H / k)), up = down.slice(0, -1).map((d) => rt(d.width, d.height));
    const mesh = new T.Mesh(new T.PlaneGeometry(2, 2)), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), st = new T.Scene(); mesh.frustumCulled = false; st.add(mesh);
    const draw = (m, to) => { mesh.material = m; gl.setRenderTarget(to); gl.render(st, cam); };
    const add = quad("uniform sampler2D t;uniform float k;void main(){gl_FragColor=vec4(clamp(texture2D(t,u).rgb,0.,40.)*k,1.);}", { t: { value: scene.texture }, k: { value: 1 } }, { blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendEquation: T.AddEquation });
    const dn = quad(`uniform sampler2D t;uniform vec2 px;uniform float first;vec3 g(float x,float y){vec3 c=texture2D(t,u+vec2(x,y)*px).rgb;if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.55,1.5,l)*.9+.1;c/=1.+l*.06;}return c;}
      void main(){vec3 c=g(0.,0.)*.125+(g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.))*.125+(g(-2.,0.)+g(2.,0.)+g(0.,-2.)+g(0.,2.))*.0625+(g(-2.,-2.)+g(2.,-2.)+g(-2.,2.)+g(2.,2.))*.03125;gl_FragColor=vec4(c,1.);}`, { t: { value: null }, px: { value: new T.Vector2() }, first: { value: 0 } });
    const upm = quad("uniform sampler2D t,b;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)c+=texture2D(t,u+vec2(i,j)*px).rgb*(i==0?2.:1.)*(j==0?2.:1.)/16.;gl_FragColor=vec4(texture2D(b,u).rgb+c*.92,1.);}", { t: { value: null }, b: { value: null }, px: { value: new T.Vector2() } });
    const E = { t: { value: sum.texture }, b: { value: up[0].texture }, seed: { value: 0 }, res: { value: new T.Vector2(W, H) }, ex: { value: 1 }, bloom: { value: 0.12 }, sat: { value: 1 }, con: { value: 1 }, warm: { value: 0 }, fade: { value: 1 }, vig: { value: 0.5 } };
    /* 색: 밝은 곳은 둥글게 눌러 주고, 그늘은 청록 쪽, 빛은 호박색 쪽으로 모든 장면을 한 톤으로 묶는다 */
    const end = quad(`uniform sampler2D t,b;uniform float seed,ex,bloom,sat,con,warm,fade,vig;uniform vec2 res;
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      vec3 sh(vec3 x){vec3 a=vec3(.52);return mix(x,a+(1.-a)*(1.-exp(-(x-a)/(1.-a)*.86)),step(a,x));}
      void main(){vec2 d=u-.5;float r2=dot(d,d);vec2 o=d*r2*.0032;vec3 c=vec3(texture2D(t,u+o).r,texture2D(t,u).g,texture2D(t,u-o).b);vec3 g=texture2D(b,u).rgb*.24;c+=g*vec3(1.12,.98,.86)*bloom;
      c*=ex*(1.-r2*vig);c*=mix(vec3(1.),vec3(1.09,1.,.86),warm);float pk=max(c.r,max(c.g,c.b));c=mix(c,vec3(pk),smoothstep(1.2,9.,pk)*.55);c=sh(c);c=pow(c,vec3(1./2.2));
      c=mix(c,c*c*(3.-2.*c),con);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,sat);c+=mix(vec3(-.014,.004,.020),vec3(.018,.006,-.016),smoothstep(.12,.75,l));
      c+=(h(floor(u*res)+seed*61.7)-.5)*.034*(1.-l*.55);gl_FragColor=vec4(c*fade,1.);}`, E);
    return { scene, E, begin() { gl.setRenderTarget(sum); gl.setClearColor(0, 1); gl.clear(); }, add(k) { add.uniforms.k.value = k; draw(add, sum); },
      finish() {
        down.forEach((d, i) => { const s = i ? down[i - 1] : sum; dn.uniforms.t.value = s.texture; dn.uniforms.px.value.set(1 / s.width, 1 / s.height); dn.uniforms.first.value = i ? 0 : 1; draw(dn, d); });
        for (let i = up.length - 1; i >= 0; i--) { const s = i === up.length - 1 ? down[i + 1] : up[i + 1]; upm.uniforms.t.value = s.texture; upm.uniforms.b.value = down[i].texture; upm.uniforms.px.value.set(1 / s.width, 1 / s.height); draw(upm, up[i]); }
        draw(end, null); } };
  }

  /* 장면 목록을 받아 시간 t의 한 화면을 그린다 */
  function createFilm(canvas, samples, fps) {
    const gl = new T.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
    gl.setPixelRatio(1); gl.setSize(W, H, false); gl.outputColorSpace = T.LinearSRGBColorSpace; gl.toneMapping = T.NoToneMapping; gl.autoClear = false;
    const post = makePost(gl), cam = new T.PerspectiveCamera(45, AR, 0.05, 900); cam.rotation.order = "YXZ"; let shots = [];
    const pick = (t) => { const L = []; for (const s of shots) { if (t < s.a || t >= s.b) continue; const w = s.fadeIn ? smooth(0, 1, (t - s.a) / s.fadeIn) : 1; for (const q of L) q.w *= 1 - w; L.push({ s, w }); } return L.filter((q) => q.w > 0.002); };
    const render = (t) => {
      post.begin(); const G = { ex: 0, bloom: 0, sat: 0, con: 0, warm: 0, vig: 0 };
      for (const { s, w } of pick(t)) { const g = { ex: 1, bloom: 0.2, sat: 1.04, con: 0.3, warm: 0.2, vig: 0.75, ...s.grade(t) }; for (const k in G) G[k] += g[k] * w; }
      for (let i = 0; i < samples; i++) {
        const q = (i + 0.5) / samples, ts = Math.max(0, t + (q - 0.5) * 0.6 / fps * (samples > 1 ? 1 : 0)), jx = halton(i + 1, 2) - 0.5, jy = halton(i + 1, 3) - 0.5, an = i * 2.39996, rr = Math.sqrt(q);
        for (const { s, w } of pick(ts)) {
          const c = s.cam(ts), n = s.shake == null ? 1 : s.shake;
          cam.fov = 2 * Math.atan(s.fit / c.k) * 180 / Math.PI; cam.updateProjectionMatrix();
          cam.position.set(c.x || 0, c.y || 0, c.z || 0); cam.rotation.set((c.pitch || 0) + n * 0.0016 * drift(ts * 0.6, 3), (c.yaw || 0) + n * 0.002 * drift(ts * 0.5, 7), (c.roll || 0) + n * 0.0012 * drift(ts * 0.4, 11));
          const ap = c.ap || 0, dx = Math.cos(an) * rr * ap, dy = Math.sin(an) * rr * ap, e = cam.projectionMatrix.elements, f = c.focus || 10;
          cam.translateX(dx); cam.translateY(dy); e[8] += (jx * 2) / W - (e[0] * dx) / f; e[9] += (jy * 2) / H - (e[5] * dy) / f; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld();
          s.update(ts, cam, gl); gl.setRenderTarget(post.scene); gl.setClearColor(0, 1); gl.clear(); gl.render(s.scene, cam); if (s.after) { gl.clearDepth(); s.after(ts, cam, gl); } post.add(w / samples);
        }
      }
      Object.keys(G).forEach((k) => { post.E[k].value = G[k]; }); post.E.seed.value = Math.round(t * fps) % 97 + 1; post.E.fade.value = smooth(0, 0.7, t + 0.35) * (1 - smooth(48.3, 49.4, t)); post.finish();
    };
    return { gl, render, set(list) { shots = list; } };
  }
  window.WORLD = { photo, backdrop, word, petals, dust, steam, doors, lanterns, lanes, trails, fireworks, createFilm, texture, key, smooth, clamp, drift, NOISE, W, H, AR };
})();
