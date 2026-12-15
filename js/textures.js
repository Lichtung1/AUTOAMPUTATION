(function () {
  function rng(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Tileable value noise with separate x / y cell counts.
  function noise(size, cx, cy, r) {
    const g = new Float32Array(cx * cy);
    for (let i = 0; i < g.length; i++) g[i] = r();
    const out = new Float32Array(size * size);
    for (let y = 0; y < size; y++) {
      const fy = (y / size) * cy, iy = Math.floor(fy), ty = fy - iy, sy = ty * ty * (3 - 2 * ty);
      const y0 = iy % cy, y1 = (iy + 1) % cy;
      for (let x = 0; x < size; x++) {
        const fx = (x / size) * cx, ix = Math.floor(fx), tx = fx - ix, sx = tx * tx * (3 - 2 * tx);
        const x0 = ix % cx, x1 = (ix + 1) % cx;
        const a = g[y0 * cx + x0], b = g[y0 * cx + x1], c = g[y1 * cx + x0], d = g[y1 * cx + x1];
        out[y * size + x] = (a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy;
      }
    }
    return out;
  }

  function fbm(size, r, base, oct) {
    const out = new Float32Array(size * size);
    let amp = 0.5, c = base, tot = 0;
    for (let o = 0; o < oct; o++) {
      const n = noise(size, c, c, r);
      for (let i = 0; i < out.length; i++) out[i] += n[i] * amp;
      tot += amp; amp *= 0.5; c *= 2;
    }
    for (let i = 0; i < out.length; i++) out[i] /= tot;
    return out;
  }

  function canvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h || w;
    return c;
  }

  // Share the finished street materials, including their court fog shaders.
  function districtFinishes(g){
    const street=key=>g.streetMeshes.find(m=>m.name==="approach_"+key)?.material ||
      g.streetMeshes.find(m=>m.name.endsWith("_"+key)).material;
    const concrete=street("shear"), metal=street("iron");
    const rust=metal.clone("Oxidized door hardware");
    rust.customShaderNameResolve=metal.customShaderNameResolve;
    rust.diffuseColor.set(.85,.39,.18);
    rust.emissiveColor.set(.12,.046,.019);
    const lamp=new B.StandardMaterial("Service light",g.scene);
    lamp.disableLighting=true;
    lamp.emissiveColor.set(.92,.74,.49);
    return {lamp,near:concrete,far:concrete,snow:street("drift"),iron:rust,recess:street("recess")};
  }

  window.TEX={rng,noise,fbm,canvas,formwork:4,districtFinishes};
})();
