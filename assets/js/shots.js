/* 서울 영상의 장면표: 언제, 어디를, 어떤 빛으로 보는가. 열쇠값은 [영상 시각(초), 값].
   cam: x,y,z 이동 / yaw(왼쪽 +) pitch(위 +) roll 라디안 / k 확대 / focus 초점 거리 / ap 흐림 크기 */
(function () {
  const T = window.THREE, { key, smooth, clamp, photo, backdrop, word, petals, dust, steam, doors, lanterns, lanes, trails, fireworks, texture, NOISE, W, H } = window.WORLD;
  const scene = (...m) => { const s = new T.Scene(); m.forEach((x) => s.add(x.g || x.m || x)); return s; };

  async function build(film) {
    const F = ["bibimbap", "gimbap", "tteokbokki", "chicken", "pork", "bingsu"];
    const lit = `float n=night;float bd=smoothstep(.22,.34,d);float lm=dot(textureLod(col,uv,1.).rgb,vec3(.33)),av=dot(textureLod(col,uv,4.5).rgb,vec3(.33));vec2 ci=floor(uv*vec2(190.,125.));float rr=h21(ci);
      float wn=smoothstep(.80,.62,lm/max(av,.02))*step(.66,rr)*step(h21(ci+7.),n*1.02)*(.3+1.1*h21(ci+3.));vec3 wc=mix(vec3(1.,.60,.25),vec3(.8,.9,1.),step(.82,h21(ci+31.)));
      c*=mix(vec3(1.),mix(vec3(.30,.20,.34),vec3(.13,.12,.20),bd),n);c+=wc*wn*bd*.85*smoothstep(0.,.3,n);`;
    const water = `float wm=smoothstep(.345,.325,p.y)*smoothstep(.03,.10,p.y)*step(.12,d);vec2 wq=vec2(wp.x*2.2,wp.z*5.);vec2 rp=vec2(vn(wq+vec2(t*.5,t*.9))-.5,vn(wq*1.7+vec2(-t*.6,t*.7)+9.)-.5);
      vec3 rf=texture2D(refl,gl_FragCoord.xy/res+rp*vec2(.012,.05)).rgb+texture2D(refl,gl_FragCoord.xy/res+rp.yx*vec2(.02,.10)).rgb*.6;c+=rf*wm*.42*vec3(1.,.82,.66);`;
    const B = window.BURSTS;
    const skyfx = `if(d<.05){vec2 a=vec2(atan(wp.x,-wp.z),wp.y/length(wp));float up=smoothstep(.0,.16,a.y);vec3 s=mix(vec3(.0085,.0090,.0125),vec3(.010,.011,.026),up)*(1.-.5*smoothstep(.2,.45,a.y));float sm=fbm(a*vec2(7.,9.)+vec2(t*.05,-t*.03));
      for(int i=0;i<${B.length};i++){vec4 q=bp[i];float r=length(a-q.xy)*(1.6+.6*sm);s+=bc[i]*q.w*(exp(-r*r*26.)*.55*(.2+1.5*sm*sm)+exp(-r*2.4)*.07*(.25+.75*up));}c=s;}else{c.r=mix(min(c.r,max(c.g,c.b)*1.15),c.r,smoothstep(.10,.30,max(c.g,c.b)));c*=.85;c+=c*amb*2.2+dot(amb,vec3(.33))*vec3(.8,.9,1.2)*.010*smoothstep(.8,.2,d)*(.5+vn(uv*40.));}`;
    const refl = new T.WebGLRenderTarget(W / 2, H / 2, { type: T.HalfFloatType });
    const uN = { night: { value: 0 } }, uR = { refl: { value: refl.texture } }, uS = { bp: { value: B.map(() => new T.Vector4()) }, bc: { value: B.map((q) => new T.Color(q.c)) }, amb: { value: new T.Color(0, 0, 0) } };
    const [palace, psky, gate, dan, blossom, lotus, maple, alley, red, dusk, traffic, pav, city, ...food] = await Promise.all([
      photo("palace", { zn: 4, zf: 120, fov: 42, alpha: true, fx: "if(d<.03&&p.y>.62)discard;" }), backdrop("assets/photos/palace_sky.jpg", 116, 190, 6, "q=vec2(.12+v.x*.62+t*.0014,.72+v.y*.27);", "vec2 z=v*vec2(7.,15.)+vec2(t*.05,0.);z.y+=z.x*.55;float a=fbm(z+vec2(fbm(z*.6)*2.4,0.));float cl=smoothstep(.40,.86,a)*smoothstep(.30,.75,fbm(v*3.+vec2(t*.01,4.)));c=mix(c,vec3(.88,.92,.98),cl*.75);c=mix(c,vec3(.60,.74,.86),smoothstep(.62,.36,v.y)*.55);"), photo("gate", { zn: 4, zf: 70, fov: 44 }), texture("assets/world/dancheong.jpg"),
      photo("blossom", { zn: 2, zf: 26, fov: 40, fx: "c*=mix(vec3(1.02,.95,1.10),vec3(.98,1.06,1.22),step(d,.04));" }), photo("lotus", { zn: 2.4, zf: 90, fov: 40 }), photo("maple", { zn: 2, zf: 22, fov: 38 }), photo("alley", { zn: 1.8, zf: 60, fov: 50, boost: 0.4 }),
      backdrop("assets/photos/redsky.jpg", 60, 92, 0, "float a=fbm(q*vec2(4.,7.)+t*.05);q+=vec2(t*.010*(.6+q.y),0.)+(a-.5)*vec2(.030,.016);q=clamp(q,.002,.998);"), photo("dusk", { zn: 5, zf: 110, fov: 40, uniforms: uN, head: "uniform float night;", fx: lit }),
      photo("traffic", { zn: 3, zf: 90, fov: 46 }), photo("pavilion", { zn: 5.5, zf: 35, fov: 45, uniforms: uR, head: "uniform sampler2D refl;", fx: water + "float ab=smoothstep(.90,.99,p.y);c=mix(c,vec3(.0035,.0075,.0110),ab);if(p.y>1.)wp=vec3((p-.5)*2.*tan*34.5,-34.5);", boost: 0.35 }),
      photo("firework", { zn: 7, zf: 130, fov: 44, uniforms: uS, head: `uniform vec4 bp[${B.length}];uniform vec3 bc[${B.length}];uniform vec3 amb;`, fx: skyfx, boost: 2.2 }), ...F.map((n) => photo("f_" + n, { zn: 2.2, zf: 6.5, fov: 34, boost: 0.25 }))]);

    const seoul = word("SEOUL", 7.4, 0.16), pdust = dust(260, [9, 6, 9], "#ffdca8", 5), gdust = dust(300, [9, 6, 9], "#ffe0b0", 6), adust = dust(520, [5, 4, 7], "#ffd9a0", 8);
    const D = doors(dan), dScene = scene(D), dCam = new T.PerspectiveCamera();
    const pinkA = petals(520, 1, 0, "#ffc9cf", "#fff1ee", 77), pinkG = petals(240, 1.3, 0, "#ffc9cf", "#fff1ee", 31), leaf = petals(420, 1, 1, "#c4160c", "#ff6a1c", 12), few = petals(26, 1.1, 1, "#c4160c", "#ff6a1c", 48);
    const L = lanterns(230, -2.1, 0.52), lScene = new T.Scene(), mir = lanterns(230, -2.1, 0.52); mir.u.mir.value = 1; lScene.add(mir.g);
    const road = lanes(traffic, [
      { white: 1, w: 0.05, h: 0.05, p: [[0.02, 0.85], [0.156, 0.70], [0.3125, 0.52], [0.47, 0.325], [0.625, 0.212]] }, { white: 1, w: 0.05, h: 0.05, p: [[0.02, 0.98], [0.21, 0.72], [0.345, 0.535], [0.5, 0.335], [0.627, 0.217]] },
      { w: 0.045, h: 0.04, p: [[0.615, 0.99], [0.667, 0.52], [0.693, 0.34], [0.73, 0.24], [0.78, 0.192], [0.862, 0.165]] }, { w: 0.045, h: 0.04, p: [[0.72, 0.99], [0.698, 0.52], [0.715, 0.33], [0.745, 0.24], [0.8, 0.187], [0.866, 0.165]] },
      { w: 0.035, h: 0.04, p: [[0.833, 0.99], [0.765, 0.61], [0.738, 0.39], [0.755, 0.27], [0.8, 0.196], [0.862, 0.168]] }, { w: 0.035, h: 0.04, p: [[0.975, 0.99], [0.885, 0.70], [0.8, 0.39], [0.776, 0.26], [0.823, 0.188], [0.866, 0.167]] }]);
    const tun = trails(820), fw = fireworks(B);
    const S = [], put = (o) => S.push({ grade: () => ({}), update() {}, ...o });

    /* 1. 궁궐의 아침 ─ 천천히 다가가다 가운데 문 안으로 빨려 든다 */
    put({ a: 0, b: 6.0, fit: palace.fit, scene: scene(psky, seoul, palace, pdust),
      cam: (t) => { const g = key(t, [[0, 0], [4.2, 0.0], [5.1, 0.5], [6, 1]]); return { x: key(t, [[0, -0.24], [4.6, 0.08], [6, 0]]), y: key(t, [[0, -0.12], [4.6, 0.1], [6, 0]]), z: key(t, [[0, 0.2], [4.2, -0.45], [6, -0.9]]), k: key(t, [[0, 1.02], [4.1, 1.08], [4.9, 1.9], [6, 15]]), yaw: key(t, [[0, -0.045], [4.4, 0.006], [5, -0.012]]), pitch: key(t, [[0, 0.028], [4.1, 0.018], [5.0, -0.2], [5.5, -0.262]]) + 0 * g, focus: 8, ap: 0.006 }; },
      update(t) { psky.u.t.value = t; pdust.u.t.value = t; pdust.u.op.value = 0.5; const q = clamp((t - 0.1) / 2.4), e = 1 - Math.pow(1 - q, 4); seoul.m.position.set(-0.4, -1.2 + 6.9 * e, -34); palace.u.haze.value.set(0.50, 0.62, 0.74, 0.3); psky.u.gain.value.setRGB(1.12, 0.92, 0.80); },
      grade: (t) => ({ ex: 1.02 * (1 - 0.97 * smooth(5.35, 5.95, t)), warm: 0.45, sat: 0.98, con: 0.35 }) });

    /* 2. 단청 문이 열리고 광화문 처마가 나온다 */
    put({ a: 6.0, b: 10.02, fit: gate.fit, scene: scene(gate, gdust),
      cam: (t) => ({ x: key(t, [[6, -0.4], [8.4, -0.24], [9.7, 0.2], [10, 0.26]]), y: key(t, [[6, -0.3], [8.6, -0.05], [10, 0.25]]), z: key(t, [[6, 0.9], [7.5, 0.7], [8.9, -0.25], [10, -0.6]]), k: key(t, [[6, 1.04], [10, 1.1]]), yaw: key(t, [[6, 0.03], [9.45, -0.03], [9.72, -0.01], [10.02, 0.27]]), pitch: key(t, [[6, 0.01], [9.5, 0.02], [10.02, 0.09]]), focus: 6, ap: 0.012 }),
      update(t) { gdust.u.t.value = t; gdust.u.op.value = 0.9 * smooth(7.6, 8.6, t); gate.u.gain.value.setScalar(1 + 5.5 * (1 - smooth(7.7, 9.0, t))); D.set(key(t, [[5.9, 0.004], [6.9, 0.018], [7.55, 0.05], [7.9, 0.34], [8.75, 1.82]])); D.u.glow.value = key(t, [[6, 0.05], [7.2, 0.7], [8.2, 1.5]]); D.u.amb.value = key(t, [[6, 0.0], [6.7, 0.42], [8.2, 0.55]]); },
      after(t, cam, gl) { if (t > 8.95) return; dCam.projectionMatrix.copy(cam.projectionMatrix); dCam.projectionMatrixInverse.copy(cam.projectionMatrixInverse); dCam.position.set((cam.position.x + 0.35) * 0.35, 0.05, key(t, [[6, 1.15], [7.5, 0.55], [8.9, -4.7]])); dCam.quaternion.copy(cam.quaternion); dCam.updateMatrixWorld(); gl.render(dScene, dCam); },
      grade: (t) => ({ ex: 1.0, warm: 0.4, bloom: 0.2 + 0.6 * (1 - smooth(8.2, 9.2, t)), con: 0.35 }) });

    /* 3. 봄, 여름, 가을 */
    put({ a: 10.02, b: 12.35, fit: blossom.fit, scene: scene(blossom, pinkA), cam: (t) => ({ x: key(t, [[10, 0.12], [12.3, -0.10]]), y: key(t, [[10, -0.12], [12.3, 0.08]]), z: key(t, [[10, 0.05], [12.3, -0.2]]), k: key(t, [[10.02, 1.42], [10.5, 1.14], [12.3, 1.1]]), yaw: key(t, [[10.02, -0.155], [10.3, -0.03], [12.3, 0.03]]), pitch: key(t, [[10.02, -0.08], [10.4, 0.0], [12.3, 0.015]]), focus: key(t, [[10, 9], [10.7, 7], [11.6, 2.9]]), ap: 0.028 }),
      update(t) { blossom.u.t.value = t; blossom.u.wind.value = 1.1; pinkA.u.t.value = t; pinkA.u.gust.value = key(t, [[10, 0], [10.5, 0.5], [12.3, 0.95]]); pinkA.u.light.value = 1.05; }, grade: () => ({ ex: 1.18, warm: 0.45, sat: 1.05, con: 0.2 }) });
    put({ a: 11.95, b: 14.05, fadeIn: 0.4, fit: lotus.fit, scene: scene(lotus, pinkG), cam: (t) => ({ x: key(t, [[11.9, -0.15], [14, 0.12]]), y: key(t, [[11.9, -0.14], [14, 0.08]]), z: key(t, [[11.9, 0.1], [14, -0.55]]), k: key(t, [[11.9, 1.1], [13.6, 1.12], [14.05, 1.42]]), yaw: key(t, [[11.9, -0.02], [13.5, 0.02], [13.76, 0.0], [14.05, -0.165]]), pitch: key(t, [[11.9, -0.02], [14, 0.0]]), focus: key(t, [[11.9, 2.6], [13, 14]]), ap: 0.02 }),
      update(t) { lotus.u.t.value = t; lotus.u.wind.value = 0.8; lotus.u.haze.value.set(0.85, 0.93, 1.0, 0.22); pinkG.u.t.value = t; pinkG.u.gust.value = 1 + t * 0.1; pinkG.u.amt.value = 1 - smooth(12, 13.2, t); }, grade: () => ({ ex: 1.02, warm: 0.5, sat: 0.96, con: 0.38 }) });
    put({ a: 14.05, b: 16.5, fit: maple.fit, scene: scene(maple, leaf), cam: (t) => ({ x: key(t, [[14, -0.13], [16.4, 0.12]]), y: key(t, [[14, 0.1], [16.4, -0.1]]), z: key(t, [[14, 0.05], [16.4, -0.2]]), k: key(t, [[14.05, 1.42], [14.5, 1.15], [16.4, 1.12]]), yaw: key(t, [[14.05, 0.145], [14.35, 0.03], [16.4, -0.025]]), pitch: key(t, [[14, 0.03], [16.4, -0.02]]), roll: key(t, [[14, -0.02], [16.4, 0.01]]), focus: key(t, [[14, 2.4], [15.2, 2.5], [16.2, 5.5]]), ap: 0.026 }),
      update(t) { maple.u.t.value = t; maple.u.wind.value = 1; leaf.u.t.value = t; leaf.u.gust.value = key(t, [[14, 0], [14.6, 0.55], [16.4, 1.0]]); leaf.u.amt.value = 0.55; leaf.u.light.value = 1.1; }, grade: () => ({ ex: 1.0, warm: 0.4, sat: 0.95, con: 0.32 }) });

    /* 4. 북촌 골목을 걸어 내려가다 하늘을 올려다본다 */
    put({ a: 15.9, b: 20.35, fadeIn: 0.6, fit: alley.fit, shake: 1.6, scene: scene(alley, few, adust), cam: (t) => ({ x: key(t, [[15.9, -0.02], [20.3, 0.10]]), y: Math.sin((t - 16) * 5.6) * 0.006 - 0.02, z: key(t, [[15.9, 0.15], [19.2, -0.62], [20.35, -0.75]]), k: key(t, [[15.9, 1.13], [20.3, 1.28]]), yaw: key(t, [[15.9, 0.01], [18.5, 0.035], [20.3, 0.03]]), pitch: key(t, [[15.9, -0.03], [18.9, -0.01], [19.5, 0.04], [20.35, 0.14]]), focus: key(t, [[15.9, 3], [18, 12]]), ap: 0.01 }),
      update(t) { alley.u.haze.value.set(0.92, 0.80, 0.64, 0.24); few.u.t.value = t; few.u.gust.value = 0.2 * (t - 15); adust.u.t.value = t; adust.u.op.value = 0.75; }, grade: () => ({ ex: 0.98, warm: 0.75, sat: 0.92, con: 0.34, bloom: 0.35 }) });

    /* 5. 노을이 흐르고 도시에 불이 켜진다 */
    put({ a: 19.6, b: 21.9, fadeIn: 0.6, fit: 0.36, scene: scene(red), cam: (t) => ({ k: 1, pitch: key(t, [[19.6, -0.12], [20.6, 0.03], [21.9, 0.0]]), x: key(t, [[20, -3], [22, 3]]) }), update(t) { red.u.t.value = t - 19; }, grade: () => ({ ex: 1.02, warm: 0.2, sat: 0.98, con: 0.35 }) });
    put({ a: 21.2, b: 24.0, fadeIn: 0.7, fit: dusk.fit, scene: scene(dusk), cam: (t) => ({ x: key(t, [[21.2, -0.28], [24, 0.24]]), y: key(t, [[21.2, 0.2], [24, 0]]), z: key(t, [[21.2, 0.2], [24, -0.5]]), k: 1.1, yaw: key(t, [[21.2, 0.03], [24, -0.01]]), pitch: key(t, [[21.2, 0.02], [24, -0.03]]), focus: 20, ap: 0 }),
      update(t) { uN.night.value = smooth(21.9, 23.8, t); }, grade: (t) => ({ ex: 1.0, warm: 0.15, sat: 0.95, con: 0.32, bloom: 0.45 }) });

    /* 6. 박자마다 한 접시 */
    const P = [[24, 25, 0.02, 0.02, 1.32, 3.6], [25, 25.5, 0.0, -0.01, 1.16, 3.0], [25.5, 26, 0.02, -0.01, 1.18, 3.0], [26, 26.5, 0.01, 0.0, 1.14, 2.9], [26.5, 27, 0.05, 0.0, 1.16, 3.2], [27, 28, 0.0, 0.0, 1.14, 3.0]];
    food.forEach((f, i) => { const [a, b, yaw, pit, k, fo] = P[i], dir = i % 2 ? -1 : 1, hot = i === 0 || i === 2 || i === 4, st = hot ? steam(new T.Vector3(0, 0.55, -2.6), 2.6, 2.0, i * 7, i === 4 ? 0.3 : 0.2) : null;
      put({ a, b, fit: f.fit, scene: st ? scene(f, st) : scene(f), cam: (t) => { const q = (t - a) / (b - a); return { x: dir * (0.09 - 0.18 * q) * (b - a > 0.6 ? 1.25 : 0.8), y: -0.05 + 0.1 * q, z: 0.04 - 0.2 * q, yaw: yaw + dir * (0.028 - 0.056 * q) * (b - a > 0.6 ? 1.25 : 0.8), pitch: pit, k, focus: fo, ap: 0.022 }; }, update(t) { if (st) st.u.t.value = t; }, grade: () => ({ ex: [0.92, 1.0, 1.05, 1.3, 1.08, 0.92][i], warm: i === 3 || i === 5 ? 0.35 : 0.55, sat: 1.04, con: 0.36 }) }); });

    /* 7. 밤의 도로를 달려 빛 속으로 */
    put({ a: 28, b: 32.0, fit: traffic.fit, scene: scene(traffic, road, tun), cam: (t) => ({ x: key(t, [[28, -0.1], [31, 0.4]]), y: key(t, [[28, 0.12], [29.6, -0.15], [31.5, -0.6]]), z: key(t, [[28, 0.05], [29.6, -0.7], [31, -6], [32, -12]]), k: key(t, [[28, 1.12], [29.6, 1.12], [31.6, 0.8]]), yaw: key(t, [[28, 0.0], [30, -0.04], [31.5, -0.1]]), pitch: key(t, [[28, -0.03], [30, 0.02], [31.5, 0.05]]), roll: key(t, [[28, 0], [30, 0.02], [32, 0.09]]) }),
      update(t) { const q = t - 28; road.u.d.value = 7 * q + 2.2 * q * q; road.u.op.value = 1 - smooth(30.2, 31, t); traffic.u.gain.value.setScalar(1.15 * (1 - 0.94 * smooth(29.7, 30.9, t))); tun.u.d.value = 24 * q + 9 * q * q + 4 * q * q * q; tun.u.len.value = 12 + 12 * q * q; tun.u.bend.value = 1.7 - 0.42 * q; tun.m.visible = t > 29.95; tun.u.op.value = 1.0 * smooth(29.95, 30.8, t); },
      grade: (t) => ({ ex: 1.05 + 16 * Math.pow(smooth(31.35, 32.0, t), 2.5), warm: 0.3, sat: 1.0, con: 0.36, bloom: 0.45 + 1.6 * smooth(31.2, 32, t) }) });

    /* 8. 경회루 연못 위로 등불이 오른다 */
    put({ a: 32.0, b: 39.35, fit: pav.fit, scene: scene(pav, L), cam: (t) => ({ x: key(t, [[32, -0.6], [38, 0.45]]), y: key(t, [[32, -0.5], [38, 0.35]]), z: key(t, [[32, 0.3], [37.5, -1.5], [39.3, -1.8]]), k: key(t, [[32, 1.2], [38, 1.16]]), yaw: key(t, [[32, 0.015], [38, 0.05]]), pitch: key(t, [[32, -0.055], [36.5, -0.01], [37.8, 0.05], [39.35, 0.40]]), focus: key(t, [[32, 4.5], [34, 13]]), ap: 0.03 }),
      update(t, cam, gl) { for (const q of [L, mir]) { q.u.t.value = t - 30.2; q.u.lift.value = 1.6 * Math.pow(smooth(36.8, 39.6, t), 2); } pav.u.t.value = t; pav.u.gain.value.set(0.92, 0.88, 0.84); gl.setRenderTarget(refl); gl.setClearColor(0, 1); gl.clear(); gl.render(lScene, cam); },
      grade: (t) => ({ ex: 1.12 + 9 * Math.pow(1 - smooth(32, 33.1, t), 3), warm: 0.35, sat: 1.0, con: 0.3, bloom: 0.42 + 1.2 * (1 - smooth(32, 33, t)) }) });

    /* 9. 불꽃 ─ 서울로 */
    put({ a: 38.85, b: 49.6, fadeIn: 0.5, fit: city.fit, scene: scene(city, fw), cam: (t) => ({ x: key(t, [[38.8, -1.0], [49.5, 0.9]]), y: key(t, [[38.8, 0.2], [49.5, 1.1]]), z: key(t, [[38.8, -0.6], [43, 0.0], [49.5, 0.5]]), k: 1.1, yaw: key(t, [[38.8, 0.02], [49.5, -0.02]]), pitch: key(t, [[38.85, -0.13], [39.7, 0.0], [40.6, 0.15], [49.5, 0.135]]), focus: 40, ap: 0 }),
      update(t, cam) { fw.u.t.value = t; city.u.t.value = t; const am = uS.amb.value.setRGB(0, 0, 0); B.forEach((q, i) => { const a = t - q.t, e = a > 0 ? (1 - Math.exp(-a * 22)) * Math.exp(-a * 1.7) * q.r / 13 : 0, n = Math.hypot(q.x, q.y, q.z), v = uS.bp.value[i]; v.set(Math.atan2(q.x, -q.z), q.y / n, 0, e * 1.5); am.r += uS.bc.value[i].r * e * 0.5; am.g += uS.bc.value[i].g * e * 0.5; am.b += uS.bc.value[i].b * e * 0.5; }); },
      grade: (t) => ({ ex: 1.12 - 0.3 * smooth(42.6, 43.4, t), warm: 0.2, sat: 1.0, con: 0.26, bloom: 0.75 }) });
    film.set(S);
  }
  const g = "#ffb050", r = "#ff3d22", w = "#ffe2b4", j = "#46d8a0", b = "#6f9cff";
  window.BURSTS = [[0, 23, 39.95, 14, g, w], [-24, 19, 40.75, 10, r, g], [23, 21, 41.35, 11, j, w], [-9, 29, 42.0, 10, w, g], [12, 25, 42.5, 12, r, w], [-31, 24, 43.6, 11, b, w], [31, 26, 44.1, 12, g, w, "willow"], [0, 31, 45.0, 13, g, w, "willow"], [-23, 27, 45.9, 12, r, g], [25, 22, 46.0, 11, j, w], [0, 26, 46.9, 16, g, w, "willow"], [-33, 22, 47.2, 11, g, w], [33, 24, 47.4, 11, r, w]].map((q) => ({ x: q[0], y: q[1], z: -62, t: q[2], r: q[3] * 1.3, c: q[4], c2: q[5], kind: q[6] }));
  window.SHOTS = { build };
})();
