/* 서울 홍보영상용 WebGL 효과 (직접 작성). 모든 화면은 시간 t만으로 결정된다. */
(function () {
  const T = window.THREE;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  const rng = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const NOISE = `
  float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.;a*=.5;}return s;}`;

  function renderer(canvas) {
    const r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
    r.setPixelRatio(1); r.setSize(1920, 1080, false); r.outputColorSpace = T.LinearSRGBColorSpace; r.autoClear = false; r.setClearColor(0, 0);
    return r;
  }
  function load(url) {
    return new Promise((ok, no) => new T.TextureLoader().load(url, (t) => { t.colorSpace = T.NoColorSpace; t.minFilter = T.LinearFilter; t.generateMipmaps = false; ok(t); }, undefined, no));
  }
  /* 장면 시계: GSAP 타임라인이 이 객체의 t를 움직이면 바로 그린다 */
  function clock(tl, dur, draw) {
    let cur = 0;
    const o = { get t() { return cur; }, set t(v) { cur = v; draw(v); } };
    tl.fromTo(o, { t: 0 }, { t: dur, duration: dur, ease: "none" }, 0);
    return () => draw(cur);
  }
  function ready(key, p) { window.__hf = window.__hf || {}; (window.__hf.buildReady = window.__hf.buildReady || {})[key] = p; }

  /* 사진 디졸브: 노이즈 경계가 타들어 가듯 다음 사진으로 번진다 */
  function flow(r) {
    const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new T.Scene();
    const u = { a: { value: null }, b: { value: null }, m: { value: 0 }, za: { value: 1 }, zb: { value: 1 }, ra: { value: 1.7778 }, rb: { value: 1.7778 }, fa: { value: 0 }, fb: { value: 0 }, edge: { value: new T.Color("#ffe2b8") }, dir: { value: new T.Vector2(1, 0) }, dim: { value: 1 } };
    const mat = new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false,
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 v;uniform sampler2D a,b;uniform float m,za,zb,ra,rb,fa,fb,dim;uniform vec3 edge;uniform vec2 dir;${NOISE}
      vec2 cov(vec2 p,float z,float r){p-=.5;float s=1.7777778;if(r<s)p.y*=r/s;else p.x*=s/r;return p/z+.5;}
      vec3 tx(sampler2D s,vec2 p,float z,float r,float f){vec2 q=cov(p,z,r);if(f!=0.){float w=smoothstep(.12,.5,p.y);q+=w*f*(vec2(.045,.012)*(fbm(p*3.+f*.6)-.5)+vec2(-.03,0.));q=clamp(q,.002,.998);}return texture2D(s,q).rgb;}
      void main(){float n=fbm(v*vec2(5.4,3.)+3.);float g=dot(v-.5,dir)+.5;float k=n*.55+g*.45;float th=mix(-.08,1.02,m);
      float w=smoothstep(th+.045,th-.045,k);vec2 d=vec2(n-.5)*.05*sin(m*3.14159);
      vec3 ca=tx(a,v+d,za,ra,fa),cb=tx(b,v-d*.6,zb,rb,fb);vec3 c=mix(ca,cb,w);float e=w*(1.-w)*4.*step(.001,m)*step(m,.999);c+=edge*e*.42;gl_FragColor=vec4(c*dim,1.);}` });
    const q = new T.Mesh(new T.PlaneGeometry(2, 2), mat); q.frustumCulled = false; sc.add(q);
    return (o) => {
      u.a.value = o.a; u.b.value = o.b || o.a; u.m.value = clamp(o.m || 0); u.za.value = o.za || 1; u.zb.value = o.zb || 1;
      u.ra.value = o.a.image.width / o.a.image.height; u.rb.value = u.b.value.image.width / u.b.value.image.height;
      u.fa.value = o.fa || 0; u.fb.value = o.fb || 0; u.dim.value = o.dim == null ? 1 : o.dim; if (o.dir) u.dir.value.set(o.dir[0], o.dir[1]);
      r.render(sc, cam);
    };
  }

  /* 3D 꽃잎(0) -> 단풍잎(1) */
  function petals(r, n = 300) {
    const cam = new T.PerspectiveCamera(42, 16 / 9, 0.1, 80); cam.position.z = 12;
    const sc = new T.Scene(), g = new T.InstancedBufferGeometry(), p = new T.PlaneGeometry(1, 1), R = rng(77);
    g.index = p.index; g.setAttribute("position", p.attributes.position); g.setAttribute("uv", p.attributes.uv);
    const s = new Float32Array(n * 4), k = new Float32Array(n * 4);
    for (let i = 0; i < n * 4; i++) { s[i] = R(); k[i] = R(); }
    g.setAttribute("s", new T.InstancedBufferAttribute(s, 4)); g.setAttribute("k", new T.InstancedBufferAttribute(k, 4)); g.instanceCount = n;
    const u = { t: { value: 0 }, leaf: { value: 0 }, op: { value: 1 }, c1: { value: new T.Color() }, c2: { value: new T.Color() } };
    const m = new T.ShaderMaterial({ uniforms: u, transparent: true, side: T.DoubleSide, depthWrite: false,
      vertexShader: `attribute vec4 s,k;uniform float t,leaf;varying vec2 v;varying float sh,bl;varying vec4 kk;
      mat3 rot(vec3 a){vec3 c=cos(a),d=sin(a);return mat3(c.y*c.z,c.y*d.z,-d.y,d.x*d.y*c.z-c.x*d.z,d.x*d.y*d.z+c.x*c.z,d.x*c.y,c.x*d.y*c.z+d.x*d.z,c.x*d.y*d.z-d.x*c.z,c.x*c.y);}
      void main(){v=uv;kk=k;float z=mix(-14.,8.5,pow(s.z,.8));float sp=.55+s.w*.9;
      vec3 o=vec3((fract(s.x+t*.055*sp)-.5)*34.,(fract(s.y-t*.085*sp)-.5)*21.,z);o.x+=sin(t*1.1*sp+k.x*6.28)*.7;
      vec3 q=position;q.z+=(q.x*q.x*1.4-q.y*q.y*.5);float sz=mix(.44,.95,leaf)*(.7+k.y*.7);
      vec3 a=vec3(t*1.5*sp+k.x*6.28,t*1.1*sp+k.y*6.28,t*.7+k.z*6.28);mat3 M=rot(a);vec3 N=M*vec3(0,0,1);sh=.62+.38*abs(N.z+.3*N.y);
      bl=smoothstep(3.5,8.,z);gl_Position=projectionMatrix*viewMatrix*vec4(M*q*sz+o,1.);}`,
      fragmentShader: `varying vec2 v;varying float sh,bl;varying vec4 kk;uniform float leaf,op;uniform vec3 c1,c2;
      void main(){vec2 p=(v-.5)*2.;float r=length(p),a=atan(p.x,p.y);
      float pet=.92*(.62+.38*cos(a*.5))-.16*smoothstep(.35,0.,abs(a));pet*=mix(1.,.72,abs(sin(a)));
      float lf=.34+.52*pow(abs(cos(a*2.5)),1.6)*(1.-.45*smoothstep(1.4,3.1,abs(a)))+.05*cos(a*22.);
      float e=mix(pet,lf,step(.5,leaf));float w=.03+bl*.45;float al=smoothstep(e+w*.4,e-w,r);if(al<.01)discard;
      vec3 c=mix(c1,c2,kk.w)*sh;c*=1.-.18*smoothstep(.05,0.,abs(p.x))*leaf;al*=op*mix(1.,.5,bl);gl_FragColor=vec4(c*al,al);}` });
    m.premultipliedAlpha = true;
    const M = new T.Mesh(g, m); M.frustumCulled = false; sc.add(M);
    return (o) => { u.t.value = o.t; u.leaf.value = o.leaf; u.op.value = o.op; u.c1.value.set(o.c1); u.c2.value.set(o.c2); r.render(sc, cam); };
  }

  /* 밤 도로의 빛줄기 터널 */
  function trails(r, n = 420) {
    const cam = new T.PerspectiveCamera(62, 16 / 9, 0.1, 400), sc = new T.Scene(), R = rng(2026);
    const g = new T.InstancedBufferGeometry(), p = new T.PlaneGeometry(1, 1, 1, 48); g.index = p.index; g.setAttribute("position", p.attributes.position); g.setAttribute("uv", p.attributes.uv);
    const s = new Float32Array(n * 4), c = new Float32Array(n * 3), pal = ["#ff3b1f", "#ff5a2b", "#ff8a3c", "#ffd9a0", "#fff3df", "#ffe7c2"];
    for (let i = 0; i < n; i++) {
      const L = i % 2, up = R() < 0.36, x = (L ? 1 : -1) * (1.2 + R() * 9);
      s[i * 4] = up ? (R() - 0.5) * 30 : x; s[i * 4 + 1] = up ? 4 + R() * 9 : R() * 0.9; s[i * 4 + 2] = R(); s[i * 4 + 3] = 0.5 + R();
      const k = new T.Color(L ? pal[(R() * 3) | 0] : pal[3 + ((R() * 3) | 0)]); c.set([k.r, k.g, k.b], i * 3);
    }
    g.setAttribute("s", new T.InstancedBufferAttribute(s, 4)); g.setAttribute("c", new T.InstancedBufferAttribute(c, 3)); g.instanceCount = n;
    const u = { d: { value: 0 }, len: { value: 20 }, op: { value: 1 }, bend: { value: 1 } };
    const m = new T.ShaderMaterial({ uniforms: u, transparent: true, premultipliedAlpha: true, depthTest: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      vertexShader: `attribute vec4 s;attribute vec3 c;uniform float d,len,bend;varying vec2 v;varying vec3 col;varying float f;
      void main(){v=uv;col=c;float D=260.;float dir=s.x>0.&&s.y<2.?-1.:1.;float z0=mod(s.z*D+dir*d*s.w,D);float z=-(D-z0)+ (uv.y-.5)*len*s.w+6.;
      float q=-z/100.;vec3 P=vec3(s.x+bend*q*q*9.,s.y-2.4+q*q*3.,z);P.x+=position.x*(.085+.0034*(-z))*1.7;f=smoothstep(-250.,-120.,z);
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
      fragmentShader: `varying vec2 v;varying vec3 col;varying float f;uniform float op;void main(){float x=1.-abs(v.x-.5)*2.;float e=smoothstep(0.,.2,v.y)*smoothstep(1.,.8,v.y);float k=pow(x,1.6)*e*f*op;gl_FragColor=vec4((col+vec3(.5)*pow(x,6.))*k,k*.5);}` });
    const M = new T.Mesh(g, m); M.frustumCulled = false; sc.add(M);
    return (o) => { u.d.value = o.d; u.len.value = o.len; u.op.value = o.op; u.bend.value = o.bend; cam.fov = o.fov; cam.rotation.z = o.roll || 0; cam.updateProjectionMatrix(); r.render(sc, cam); };
  }

  /* 3D 등불 + 물에 비친 모습 */
  function lanterns(r, n = 170) {
    const cam = new T.PerspectiveCamera(40, 16 / 9, 0.1, 200), sc = new T.Scene(), R = rng(613);
    const prof = [[0.02, -0.62], [0.3, -0.62], [0.37, -0.5], [0.47, -0.2], [0.5, 0.05], [0.47, 0.3], [0.38, 0.52], [0.3, 0.62], [0.02, 0.62]].map((q) => new T.Vector2(q[0], q[1]));
    const lg = new T.LatheGeometry(prof, 28), g = new T.InstancedBufferGeometry(); g.index = lg.index;
    for (const k of ["position", "normal", "uv"]) g.setAttribute(k, lg.attributes[k]);
    const gg = new T.InstancedBufferGeometry(), pl = new T.PlaneGeometry(1, 1); gg.index = pl.index; gg.setAttribute("position", pl.attributes.position); gg.setAttribute("uv", pl.attributes.uv);
    const s = new Float32Array(n * 4), k = new Float32Array(n * 4), it = [];
    for (let i = 0; i < n; i++) { const d = i < 7 ? 7 + i * 1.5 : 14 + Math.pow(R(), 0.8) * 62; const w = d * 0.72; let x = (R() - 0.5) * 2 * w; if (i < 7) x = (i % 2 ? 1 : -1) * d * (0.3 + 0.3 * R()); it.push([x, R(), -d, 0.6 + R() * 0.8, R(), R(), R(), R()]); }
    it.sort((a, b) => a[2] - b[2]); it.forEach((q, i) => { s.set(q.slice(0, 4), i * 4); k.set(q.slice(4), i * 4); });
    for (const G of [g, gg]) { G.setAttribute("s", new T.InstancedBufferAttribute(s, 4)); G.setAttribute("k", new T.InstancedBufferAttribute(k, 4)); G.instanceCount = n; }
    const u = { t: { value: 0 }, mir: { value: 0 }, op: { value: 1 }, lift: { value: 0 } };
    const place = `attribute vec4 s,k;uniform float t,mir,lift;
      vec3 org(){float D=-s.z;float y=-D*.1-1.4+(k.y*1.3-.9)*D*.42+t*(.42+.5*s.w)*(.6+D*.03);y=max(y,-D*.1-.9+.25*sin(t*1.3+k.x*6.));y+=lift*D*.02;float wl=-D*.1-1.5;if(mir>.5)y=2.*wl-y;return vec3(s.x+sin(t*.5+k.x*6.28)*.35,y,s.z);}`;
    const body = new T.ShaderMaterial({ uniforms: u, transparent: true, premultipliedAlpha: true, depthWrite: true,
      vertexShader: `${place}varying vec3 P,N,V;varying float fk;void main(){P=position;float a=t*.35*(k.z-.5)*2.+k.x*6.28,tl=.12*sin(t*.9+k.w*6.28);mat3 Y=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a));mat3 Z=mat3(cos(tl),sin(tl),0.,-sin(tl),cos(tl),0.,0.,0.,1.);vec3 q=Z*(Y*position);if(mir>.5)q.y=-q.y;vec4 mv=viewMatrix*vec4(org()+q,1.);N=normalize(Z*(Y*normal));V=normalize(-mv.xyz);fk=.92+.08*sin(t*7.*(.6+k.z)+k.x*40.);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `varying vec3 P,N,V;varying float fk;uniform float op,mir;void main(){float y=(P.y+.62)/1.24;float a=atan(P.z,P.x);float rib=smoothstep(.0,.16,abs(fract(a*1.9099)-.5)*2.*.5);
      float core=exp(-pow((y-.26)*2.3,2.));float f=clamp(abs(dot(N,V)),0.,1.);vec3 c=mix(vec3(.72,.16,.05),vec3(1.,.52,.16),core);c=mix(c,vec3(1.,.9,.62),pow(core,3.)*f*.95);c*=.55+.6*f;c*=mix(.62,1.,rib);
      if(P.y>.56||P.y<-.56)c=vec3(.2,.06,.03)+vec3(.9,.5,.2)*step(P.y,-.6)*.8;gl_FragColor=vec4(c*fk*op,op);}` });
    const glow = new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, premultipliedAlpha: true, depthTest: true, blending: T.AdditiveBlending,
      vertexShader: `${place}varying vec2 v;void main(){v=uv;vec4 mv=viewMatrix*vec4(org(),1.);mv.xy+=position.xy*mix(3.4,2.6,mir)*vec2(1.,1.+mir*.9);mv.z-=.6;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `varying vec2 v;uniform float op;void main(){float d=length(v-.5)*2.;float k=pow(max(0.,1.-d),2.6)*.42*op;gl_FragColor=vec4(vec3(1.,.5,.17)*k,k*.25);}` });
    const A = new T.Mesh(g, body), B = new T.Mesh(gg, glow); A.frustumCulled = B.frustumCulled = false; sc.add(A, B);
    return (o) => {
      u.t.value = o.t; u.lift.value = o.lift || 0; cam.position.set(o.x || 0, 0, 0); cam.rotation.x = o.pitch || 0;
      const hy = Math.round(1080 - o.water); /* 물가의 화면 높이(px) */
      if (hy > 0) { r.setScissorTest(true); r.setScissor(0, 0, 1920, Math.min(1080, hy)); u.mir.value = 1; u.op.value = 0.3 * o.op; A.visible = false; r.render(sc, cam); r.setScissorTest(false); r.clearDepth(); }
      A.visible = true; u.mir.value = 0; u.op.value = o.op; r.render(sc, cam);
    };
  }

  /* 불꽃놀이: 폭발 하나 = 입자 x 꼬리 */
  function fireworks(r, bursts) {
    const cam = new T.OrthographicCamera(0, 1920, 0, 1080, -1, 1), sc = new T.Scene(), R = rng(815), per = 170, tail = 9, N = bursts.length * per * tail;
    const pos = new Float32Array(N * 3), b = new Float32Array(N * 4), v = new Float32Array(N * 3), c = new Float32Array(N * 3); let j = 0;
    for (const q of bursts) { const col = new T.Color(q.c), c2 = new T.Color(q.c2 || q.c);
      for (let i = 0; i < per; i++) { const z = 2 * (i + 0.5) / per - 1, a = i * 2.39996 + q.t, rr = Math.sqrt(1 - z * z), sp = q.r * (0.86 + 0.2 * R()) * (i % 5 === 0 ? 0.55 : 1), k = i % 5 === 0 ? c2 : col, h = R();
        for (let l = 0; l < tail; l++, j++) { b.set([q.x, q.y, q.t, l], j * 4); v.set([Math.cos(a) * rr * sp, z * sp, h], j * 3); c.set([k.r, k.g, k.b], j * 3); } } }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("b", new T.BufferAttribute(b, 4)); g.setAttribute("v", new T.BufferAttribute(v, 3)); g.setAttribute("c", new T.BufferAttribute(c, 3));
    const u = { t: { value: 0 } };
    const m = new T.ShaderMaterial({ uniforms: u, transparent: true, premultipliedAlpha: true, depthTest: false, blending: T.AdditiveBlending,
      vertexShader: `attribute vec4 b;attribute vec3 v,c;uniform float t;varying vec4 k;void main(){float a=t-b.z-b.w*.032;float on=step(0.,a)*step(a,2.3);float e=1.-exp(-3.1*max(a,0.));vec2 p=b.xy+v.xy*e+vec2(0.,62.*a*a);
      float life=1.-smoothstep(.75,2.3,a);float tw=mix(1.,.45+.55*sin(a*46.+v.z*90.),smoothstep(.9,1.4,a));k=vec4(mix(vec3(1.,.95,.85),c,smoothstep(0.,.3,a)),on*life*tw*smoothstep(0.,.07,a)*(1.-b.w/9.));gl_PointSize=mix(9.,3.,b.w/9.)*(.7+.6*v.z)*(1.+.35*exp(-9.*max(a,0.)));gl_Position=projectionMatrix*viewMatrix*vec4(p,0.,1.);}`,
      fragmentShader: `varying vec4 k;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-d),1.4)*k.a;if(a<.003)discard;gl_FragColor=vec4(k.rgb*a*1.5,a);}` });
    const P = new T.Points(g, m); P.frustumCulled = false; sc.add(P);
    return (t) => { u.t.value = t; r.render(sc, cam); };
  }
  window.FX = { renderer, load, clock, ready, flow, petals, trails, lanterns, fireworks, clamp, smooth };
})();
