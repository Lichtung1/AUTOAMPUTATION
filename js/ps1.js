/* PS1 look, ported from the Dorothy Wolfe project (ps1.js): low render resolution,
   point-sampled textures, 15-bit colour with ordered dithering, optional wobble/warp. */
(function () {
// ps1.js: the PlayStation-1 look, applied to every material in the scene.
//
//  - low render resolution (PS1.lines pixels on the short side of the screen), scaled up with hard pixels
//  - point-sampled textures (no smoothing), like the PS1 had no texture filtering
//  - vertex snapping: vertices jump to a coarse screen grid, giving the famous PS1 'wobble'
//  - 15-bit colour with ordered (Bayer) dithering, the PS1's grainy gradients
//
// Toggle in game with the terminal command `ps1`. Tune the numbers below.
// This also makes the game much cheaper to draw on phones (far fewer pixels).

const PS1 = {
  enabled: true,
  lines: 300,      // pixels on the short side of the screen (PS1 games were 224-240 lines tall)
  wobble: 0,       // vertex snapping ('PS1 wobble'): 0 = off, .5 = 2-pixel grid, 1 = every pixel. Off by default: it makes
                   // touching objects jitter apart and is disorienting. The terminal command `wobble` turns it on for fun.
  colorBits: 5,    // bits per colour channel (PS1 = 5). 8 = no banding
  dither: 1,       // how strong the dither is: 0 = none, 1 = PS1, 2-4 = heavy grain
  ditherType: 0,   // its pattern: 0 fine 4x4 (PS1), 1 coarse 2x2, 2 noise, 3 fat (2x2 on doubled pixels)
  sampling: 4,     // texture sampling: 4 = nearest + nearest mip (crisp), 8 = nearest + smoother mips
  warp: .07,       // affine texture warping (textures slide around as you turn). 0 = off, .07 a hint, .3 strong, 1 = full PS1 (seasick)
  // The air. Fog doesn't fade to one flat colour: it fades to the colour of the sky in the direction you're looking,
  // so far things dissolve into the horizon glow or the dark overhead. main.js eases these per room (ROOMS[i].sky);
  // indoors top = hor = the fog colour and glow = 0, which is ordinary fog.
  sky: {
    top: [.5, .5, .5],        // straight up
    hor: [.5, .5, .5],        // at the horizon, away from the glow
    glow: [0, 0, 0],          // added low on the horizon toward `dir`
    dir: [0, 1],              // compass direction of the glow (x, z)
    fall: 5,                  // how tightly the glow hugs the horizon (bigger = thinner band)
    haze: 1,                  // fog is this much darker than the sky behind it (far shapes stay as ghosts)
  },
};

// Lace lining: instead of the see-through gaps in the lace being fully empty, a dithered dark 'silk lining' fills a
// share of them (PS1 'screen-door' transparency: no sorting problems, no extra cost). Per material: m._dwLine =
// { o: 0..1 coverage, c: [r,g,b], seed }. LINING.enabled / LINING.factor scale everything (Dream mode = sheer).
const LINING = { enabled: true, factor: 1 };

const VERT_DEF = '\nuniform vec4 dwPs1;\n';
const VERT_END = `
if (dwPs1.x > 0. && gl_Position.w > .5) { // snap the projected vertex to a coarse pixel grid (not vertices behind/near the camera: big floors would tear)
  vec2 g = max(dwPs1.xy, vec2(8.));
  gl_Position.xy = floor(gl_Position.xy / gl_Position.w * g + .5) / g * gl_Position.w;
}
`;
const FRAG_DEF = `
uniform vec4 dwPs1;
uniform vec4 dwLine;
uniform float dwLineSeed;
float dwBayer2(vec2 a) { a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
float dwBayer4(vec2 a) { return dwBayer2(.5 * a) * .25 + dwBayer2(a); }
uniform vec3 dwSkyTop;
uniform vec3 dwSkyHor;
uniform vec4 dwSkyGlow;
uniform vec4 dwSkyDir;
vec3 dwSky(vec3 d) { // the colour of the air in direction d
  float up = max(d.y, 0.), dn = max(-d.y, 0.);
  float k = 1. - up; k = 1. - k * k * k;
  vec3 c = mix(dwSkyHor, dwSkyTop, k);
  float g = max(dot(normalize(d.xz + vec2(1e-5)), dwSkyDir.xy), 0.);
  float band = exp(-up * dwSkyGlow.a);
  float g2 = g * g;
  c += dwSkyGlow.rgb * band * (g2 * g + g2 * g2 * g2 * g2 * g2 * g2 * .5);
  return c * (1. - .55 * min(dn * 3., 1.));
}
`;
const LINE_TEST = `if (baseColor.a<alphaCutOff) {
  if (dwLine.x <= 0. || dwBayer4(gl_FragCoord.xy + vec2(dwLineSeed, dwLineSeed * 2.)) >= dwLine.x) discard;
  baseColor = vec4(dwLine.yzw, 1.);
}`;
const FRAG_END = `
{
  vec3 dwD = normalize(vPositionW - vEyePosition.xyz);
#ifdef FOG
  // fade to the sky behind, not to one flat colour. A stain that is multiplied onto the wall (m._dwMul) fades to white: no stain
  color.rgb += (1. - fog) * ((dwSkyDir.w > 1.5 ? vec3(1.) : dwSky(dwD) * dwSkyDir.z) - vFogColor);
#endif
  if (dwSkyDir.w > .5 && dwSkyDir.w < 1.5) color.rgb = dwSky(dwD);   // the sky dome itself
}
if (dwPs1.z > 0.) { // quantise to PS1 colour depth, with an ordered dither pattern
  float lv = dwPs1.z;
  // dwPs1.w carries the dither: tens = the pattern (0 fine 4x4, 1 coarse 2x2, 2 noise, 3 fat 2x2 on doubled pixels), the rest = how strong
  float dty = floor(dwPs1.w / 10.), damt = dwPs1.w - dty * 10.;
  float dn = dty < .5 ? dwBayer4(gl_FragCoord.xy) : dty < 1.5 ? dwBayer2(gl_FragCoord.xy) : dty < 2.5 ? fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) : dwBayer2(floor(gl_FragCoord.xy / 2.));
  color.rgb += (dn - .5) * damt / lv;
  color.rgb = floor(color.rgb * lv + .5) / lv;
}
`;

// Affine texture mapping, the PS1 way: multiply each UV by w in the vertex shader and divide it back per pixel,
// which cancels the GPU's perspective correction. dwAff blends between correct (0) and fully affine (1).
const UVDECL = /(?:varying|out)\s+(?:highp\s+|mediump\s+|lowp\s+)?vec2\s+(v\w*UV\d?)\s*;/g;
function affineVertex(code) {
  const names = [...code.matchAll(UVDECL)].map(m => m[1]);
  if (!names.length) return code;
  const kw = /\bout\s+vec[234]\s+v/.test(code) ? 'out' : 'varying';
  code = code.replace('uniform vec4 dwPs1;', 'uniform vec4 dwPs1;\nuniform float dwAff;\n' + kw + ' float dwAffW;');
  const end = code.lastIndexOf('}');
  return code.slice(0, end) + `float dwW = mix(1., max(gl_Position.w, .1), dwAff);\ndwAffW = dwW;\n` + names.map(n => n + ' *= dwW;').join('\n') + '\n' + code.slice(end);
}
function affineFragment(code) {
  const i = code.indexOf('void main');
  if (i < 0 || !/\bv\w*UV\d?\b/.test(code.slice(i))) return code;
  const kw = /\bin\s+vec[234]\s+v/.test(code) ? 'in' : 'varying';
  const head = code.slice(0, i).replace('uniform vec4 dwPs1;', 'uniform vec4 dwPs1;\n' + kw + ' float dwAffW;');
  return head + code.slice(i).replace(/\b(v[A-Za-z]*UV\d?)\b/g, '($1/dwAffW)');
}

function installPS1(scene, engine) {
  const state = { snap: [0, 0] };
  const hook = (m) => {
    if (!m || m.getClassName?.() !== 'StandardMaterial' || m._dwPs1) return;
    m._dwPs1 = true;
    const prev = m.customShaderNameResolve;
    m.customShaderNameResolve = (name, uniforms, ubos, samplers, defines, attribs, opts) => {
      if (!uniforms.includes('dwPs1')) uniforms.push('dwPs1', 'dwAff', 'dwLine', 'dwLineSeed', 'dwSkyTop', 'dwSkyHor', 'dwSkyGlow', 'dwSkyDir');
      if (opts) {
        const before = opts.processFinalCode;
        opts.processFinalCode = (type, code) => {
          if (before) code = before(type, code);
          if (type === 'vertex') return affineVertex(code.replace('#define CUSTOM_VERTEX_DEFINITIONS', VERT_DEF).replace('#define CUSTOM_VERTEX_MAIN_END', VERT_END));
          return affineFragment(code.replace('#define CUSTOM_FRAGMENT_DEFINITIONS', FRAG_DEF).replace('#define CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR', FRAG_END)
            .replace(/if \(baseColor\.a<alphaCutOff\)\s*discard;/, LINE_TEST));
        };
      }
      return prev ? prev(name, uniforms, ubos, samplers, defines, attribs, opts) : name;
    };
    m.onBindObservable.add(() => {
      const e = m.getEffect(); if (!e) return;
      const on = PS1.enabled, lv = Math.pow(2, PS1.colorBits) - 1;
      e.setFloat('dwAff', on && !m._dwNoWarp ? PS1.warp : 0);      // m._dwNoWarp: no texture sliding on this one (the far city's faces are too big for it)
      const L = m._dwLine, lo = L && LINING.enabled ? L.o * LINING.factor : 0;
      e.setFloat4('dwLine', lo, L ? L.c[0] : 0, L ? L.c[1] : 0, L ? L.c[2] : 0); e.setFloat('dwLineSeed', L ? L.seed : 0);
      const K = PS1.sky, dl = Math.hypot(K.dir[0], K.dir[1]) || 1;
      e.setFloat3('dwSkyTop', K.top[0], K.top[1], K.top[2]); e.setFloat3('dwSkyHor', K.hor[0], K.hor[1], K.hor[2]);
      e.setFloat4('dwSkyGlow', K.glow[0], K.glow[1], K.glow[2], K.fall);
      e.setFloat4('dwSkyDir', K.dir[0] / dl, K.dir[1] / dl, K.haze, m._dwSky ? 1 : m._dwMul ? 2 : 0);
      e.setFloat4('dwPs1', on && PS1.wobble > 0 ? state.snap[0] : 0, on ? state.snap[1] : 0, on && PS1.colorBits < 8 ? lv : 0, Math.min(9, PS1.dither) + 10 * (PS1.ditherType || 0));
    });
  };
  for (const m of scene.materials) hook(m);
  scene.onNewMaterialAddedObservable.add(hook);
  // Babylon 8 announces new materials a tick late, which can be after the first frame has already compiled their
  // shaders without the PS1 code (and compiled shaders are cached and shared). So also catch any new ones right
  // before each frame is drawn.
  let seenMats = -1, seenTex = -1;
  scene.onBeforeRenderObservable.add(() => {
    if (scene.materials.length !== seenMats) { seenMats = scene.materials.length; for (const m of scene.materials) hook(m); }
    if (scene.textures.length !== seenTex) { seenTex = scene.textures.length; for (const t of scene.textures) tex(t); }
  });
  const tex = (t) => {
    if (!t || !t.updateSamplingMode || t._dwKeep || t.getClassName?.() === 'MirrorTexture') return;
    if (t._dwOrig === undefined) t._dwOrig = t.samplingMode;
    const want = PS1.enabled ? (t._dwOrig === 1 ? 1 : PS1.sampling) : t._dwOrig;
    if (t.samplingMode !== want) t.updateSamplingMode(want);
  };
  scene.onNewTextureAddedObservable?.add(tex);
  return {
    // call after a resize with the new render size
    setRenderSize(w, h) { const k = Math.max(.05, PS1.wobble); state.snap = [w / 2 * k, h / 2 * k]; },
    refreshTextures() { for (const t of scene.textures) tex(t); },
  };
}

// Render size for a screen of the given aspect ratio.
function ps1Size(aspect) {
  const L = PS1.lines;
  return aspect >= 1 ? [Math.round(L * aspect), L] : [L, Math.round(L / aspect)];
}

window.PS1 = PS1; window.installPS1 = installPS1; window.ps1Size = ps1Size;
})();
