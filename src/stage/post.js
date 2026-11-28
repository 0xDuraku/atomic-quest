/** Camera effects: depth of field with a tilt-shift band, bloom, colour grade, vignette and grain. */
import * as THREE from 'three';

const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';

const BLUR = `varying vec2 vUv; uniform sampler2D t; uniform vec2 dir;
  void main(){ vec3 c=texture2D(t,vUv).rgb*.227;
    c+=(texture2D(t,vUv+dir*1.385).rgb+texture2D(t,vUv-dir*1.385).rgb)*.316;
    c+=(texture2D(t,vUv+dir*3.23).rgb+texture2D(t,vUv-dir*3.23).rgb)*.07;
    gl_FragColor=vec4(c,1.); }`;
const BRIGHT = `varying vec2 vUv; uniform sampler2D t; uniform float threshold;
  void main(){ vec3 c=texture2D(t,vUv).rgb; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(threshold,threshold+.95,l),1.); }`;
const FINAL = `varying vec2 vUv; uniform sampler2D tScene,tSoft,tFar,tBloom,tWide,tDepth;
  uniform float near,far,focus,fx,time,exposure,bloom,vignette; uniform vec3 shade,light;
  vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
  void main(){
    float d=texture2D(tDepth,vUv).x;
    float dist=(near*far)/(far-d*(far-near));
    float rel=(dist-focus)/focus;
    float coc=max(smoothstep(.2,.95,rel)*.88, smoothstep(.1,.36,-rel));
    coc=max(coc, smoothstep(.33,.52,abs(vUv.y-.47))*.85)*fx;
    vec3 col=texture2D(tScene,vUv).rgb;
    col=mix(col,texture2D(tSoft,vUv).rgb,smoothstep(0.,.5,coc));
    col=mix(col,texture2D(tFar,vUv).rgb,smoothstep(.45,1.,coc));
    col+=(texture2D(tBloom,vUv).rgb*.55+texture2D(tWide,vUv).rgb*.75)*fx*bloom;
    col=aces(col*exposure);
    float l=dot(col,vec3(.299,.587,.114));
    col*=mix(shade,light,smoothstep(.03,.55,l));
    col=pow(max(col,0.),vec3(1./2.2));
    vec2 q=(vUv-.5)*vec2(1.15,1.);
    col*=mix(vignette,1.,smoothstep(.82,.28,length(q)));
    col+=(fract(sin(dot(vUv*vec2(913.1,477.7)+fract(time),vec2(12.9898,78.233)))*43758.5453)-.5)*.022*fx;
    gl_FragColor=vec4(col,1.);
  }`;

export function createPost(renderer) {
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false; scene.add(quad);
  const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false });
  const u = (value) => ({ value });
  const blurPass = pass({ t: u(null), dir: u(new THREE.Vector2()) }, BLUR);
  const brightPass = pass({ t: u(null), threshold: u(0.75) }, BRIGHT);
  const finalPass = pass({
    tScene: u(null), tSoft: u(null), tFar: u(null), tBloom: u(null), tWide: u(null), tDepth: u(null), near: u(1), far: u(140), focus: u(20), fx: u(1), time: u(0),
    exposure: u(1), bloom: u(1), vignette: u(0.55), shade: u(new THREE.Vector3(1, 1, 1)), light: u(new THREE.Vector3(1, 1, 1)),
  }, FINAL);
  let targets = null, full = true, soften = 1;

  function resize(w, h, effects) {
    if (targets) Object.values(targets).forEach((t) => { t.depthTexture?.dispose(); t.dispose(); });
    full = effects;
    /* the blur is measured in pixels, so a small scene needs less of it to look the same */
    soften = THREE.MathUtils.clamp(h / 800, 0.5, 1);
    const make = (div, depth) => {
      const t = new THREE.WebGLRenderTarget(Math.max(2, Math.round(w / div)), Math.max(2, Math.round(h / div)), { type: THREE.HalfFloatType });
      if (depth) t.depthTexture = new THREE.DepthTexture(t.width, t.height);
      return t;
    };
    targets = full ? { main: make(1, true), a: make(2), soft: make(2), b: make(4), far: make(4), c: make(2), bloom: make(2), d: make(8), wide: make(8) } : { main: make(1, true) };
  }
  function run(material, to) { quad.material = material; renderer.setRenderTarget(to); renderer.render(scene, camera); }
  function blur(from, mid, to, spread) {
    blurPass.uniforms.t.value = from.texture; blurPass.uniforms.dir.value.set(spread / mid.width, 0); run(blurPass, mid);
    blurPass.uniforms.t.value = mid.texture; blurPass.uniforms.dir.value.set(0, spread / to.height); run(blurPass, to);
  }
  function render(world, view, { time, focus, mood }) {
    const T = targets;
    renderer.setRenderTarget(T.main); renderer.render(world, view);
    if (full) {
      blur(T.main, T.a, T.soft, soften);
      blur(T.soft, T.b, T.far, 1.15 * soften);
      brightPass.uniforms.t.value = T.main.texture; brightPass.uniforms.threshold.value = mood.threshold; run(brightPass, T.c);
      blur(T.c, T.a, T.bloom, 1.6 * soften);
      blur(T.bloom, T.d, T.wide, 1.8 * soften);
    }
    const f = finalPass.uniforms;
    f.tScene.value = T.main.texture; f.tDepth.value = T.main.depthTexture;
    for (const [name, key] of [['tSoft', 'soft'], ['tFar', 'far'], ['tBloom', 'bloom'], ['tWide', 'wide']]) f[name].value = (T[key] || T.main).texture;
    f.near.value = view.near; f.far.value = view.far; f.focus.value = focus; f.time.value = time; f.fx.value = full ? 1 : 0;
    f.exposure.value = mood.exposure; f.bloom.value = mood.bloom * (0.3 + 0.7 * soften); f.vignette.value = mood.vignette;
    f.shade.value.set(...mood.shade); f.light.value.set(...mood.light);
    run(finalPass, null);
  }
  return { resize, render };
}
