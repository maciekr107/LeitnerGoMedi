import { bandRect, FRONT, G, LEVELS, SIDE, TABS, Z } from './geometria.js';

const lin = (hex) => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
export const PAINT = ['#F47B3E', '#FBC233', '#9DCB45', '#3FB57F', '#4EA8E0'];

const THEMES = {
  jasny: { bg: '#CFE5F3', sun: [1.02, 0.95, 0.86], top: [0.4, 0.47, 0.56], hor: [0.4, 0.43, 0.46], dir: norm([-0.5, 0.95, -0.78]) },
  ciemny: { bg: '#10283A', sun: [1.0, 0.86, 0.68], top: [0.2, 0.28, 0.4], hor: [0.13, 0.19, 0.28], dir: norm([-0.5, 0.95, -0.78]) },
};
const VIEWS = {
  // kadr w jednostkach pudełka: x, y, szerokość, wysokość
  przod: { mode: 0, view: Object.values(FRONT), label: [280, 60] },
  bok: { mode: 1, view: Object.values(SIDE), tilt: 0.18, label: [0, 0] },
  paczka: { mode: 2, view: [-590, -90, 1180, 1010], tilt: 0.2, label: [300, 92] },
};

const canvas = document.createElement('canvas');
const gl = canvas.getContext('webgl2', { powerPreference: 'high-performance' });
const log = (t) => { document.getElementById('log').textContent = t; };
gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend');
const dbg = gl.getExtension('WEBGL_debug_renderer_info');
export const gpu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '?';

function shader(type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}
let prog;
async function program() {
  if (prog) return prog;
  const fs = await (await fetch('scena.glsl')).text();
  prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}'));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  return prog;
}
const pause = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
async function fence() {
  const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
  while (gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED) await pause(); // nie setTimeout: ukryta karta go spowalnia
  gl.deleteSync(f);
}

/** Liczy obraz; zwraca trzy bufory zmiennoprzecinkowe. */
export async function trace({ view, theme = 'jasny', fill = [0, 0, 0, 0, 0], part = 2, zoom = 1, samples = 64, lid = 0, crop, band = -1 }) {
  const p = await program(), v = VIEWS[view], t = THEMES[theme], box = crop ?? v.view;
  const w = Math.round(box[2] * zoom), h = Math.round(box[3] * zoom);
  canvas.width = w; canvas.height = h;
  const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  const tex = [0, 1, 2].map((i) => {
    const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, w, h);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0);
    return x;
  });
  gl.drawBuffers([0, 1, 2].map((i) => gl.COLOR_ATTACHMENT0 + i));
  gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(p);
  const u = (n) => gl.getUniformLocation(p, n);
  gl.uniform2f(u('uRes'), w, h); gl.uniform4f(u('uView'), ...box); gl.uniform1i(u('uMode'), v.mode);
  gl.uniform2f(u('uCam'), G.H, G.D); gl.uniform1f(u('uTilt'), v.tilt ?? 0);
  gl.uniform1fv(u('uN'), fill); gl.uniform1fv(u('uZ'), Z); gl.uniform2fv(u('uTab'), TABS.flat());
  gl.uniform3fv(u('uPaint'), PAINT.flatMap(lin)); gl.uniform1i(u('uPart'), part); gl.uniform1i(u('uBand'), band);
  gl.uniform3f(u('uBg'), ...lin(t.bg)); gl.uniform3f(u('uSun'), ...t.sun); gl.uniform3f(u('uSunDir'), ...t.dir);
  gl.uniform3f(u('uSkyTop'), ...t.top); gl.uniform3f(u('uSkyHor'), ...t.hor);
  gl.uniform1f(u('uLid'), lid); gl.uniform2f(u('uLabel'), ...v.label); gl.uniform3f(u('uBand2'), ...lin('#8CC6E8'));
  const start = performance.now(), strips = Math.ceil((w * h) / 9e5);
  gl.enable(gl.SCISSOR_TEST);
  for (let i = 0; i < samples; i++) {
    gl.uniform1i(u('uSample'), i);
    for (let k = 0; k < strips; k++) {
      const y0 = Math.floor((h * k) / strips), y1 = Math.floor((h * (k + 1)) / strips);
      gl.scissor(0, y0, w, y1 - y0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    await fence();
    if (i % 8 === 7) { log(`${view} ${theme}: ${i + 1}/${samples}, ${((performance.now() - start) / 1000).toFixed(1)} s`); await pause(); }
  }
  gl.disable(gl.SCISSOR_TEST);
  const buf = [0, 1, 2].map((i) => { const a = new Float32Array(w * h * 4); gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, a); return a; });
  tex.forEach((x) => gl.deleteTexture(x)); gl.deleteFramebuffer(fb); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { w, h, samples, buf, seconds: (performance.now() - start) / 1000 };
}

const tone = (x) => { const y = x < 0.72 ? x : 0.72 + 0.28 * Math.tanh((x - 0.72) / 0.28); return Math.min(1, Math.max(0, y)) ** (1 / 2.2); };

/** Zamienia bufory na RGBA. layer: 'calosc' (z cieniem na podłożu) albo 'czesc' (sam wybrany materiał). */
export function image({ w, h, samples, buf }, { layer = 'calosc', exposure = 1, shadow = [16, 52, 78], strength = 0.62 } = {}) {
  const [all, ground, part] = buf, src = layer === 'czesc' ? part : all, out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = ((h - 1 - y) * w + x) * 4, o = (y * w + x) * 4, cov = src[i + 3] / samples;
    const rgb = cov > 0 ? [0, 1, 2].map((k) => 255 * tone((src[i + k] / src[i + 3]) * exposure)) : [0, 0, 0];
    let sh = 0;
    if (layer === 'calosc' && ground[i + 1] > 0) sh = Math.max(0, 1 - ground[i] / ground[i + 1]) * (ground[i + 2] / samples) * strength;
    const a = cov + sh;
    for (let k = 0; k < 3; k++) out[o + k] = a > 0 ? Math.round((rgb[k] * cov + shadow[k] * sh) / a) : 0;
    out[o + 3] = Math.round(255 * Math.min(1, a));
  }
  return { w, h, out };
}

export function preview({ w, h, out }, id = 'podglad') {
  const c = document.getElementById(id); c.width = w; c.height = h;
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(out.buffer), w, h), 0, 0);
}
export const save = ({ w, h, out }, name) => fetch(`${name}?w=${w}&h=${h}`, { method: 'POST', body: out }).then((r) => r.text());

const CIEN = { jasny: { shadow: [16, 52, 78], strength: 0.62 }, ciemny: { shadow: [2, 9, 16], strength: 0.85 } };
const same = (n) => [n, n, n, n, n];

/** Lista wszystkich grafik aplikacji: [nazwa, opcje liczenia, opcje obrazu]. */
export function lista(themes = ['jasny', 'ciemny']) {
  const out = [];
  for (const theme of themes) {
    out.push([`przod-${theme}`, { view: 'przod', theme, samples: 900 }]);
    out.push([`bok-${theme}`, { view: 'bok', theme, zoom: 0.6, samples: 900 }]);
    out.push([`bok-fiszki-${theme}`, { view: 'bok', theme, zoom: 0.6, samples: 900, fill: same(G.NMAX), part: 3 }, { layer: 'czesc' }]);
    out.push([`paczka-otwarta-${theme}`, { view: 'paczka', theme, zoom: 0.5, samples: 1200, fill: [16, 20, 13, 8, 5] }]);
    out.push([`paczka-zamknieta-${theme}`, { view: 'paczka', theme, zoom: 0.5, samples: 1200, lid: 1 }]);
    for (const n of LEVELS) for (let k = 0; k < 5; k++) {
      out.push([`pas-${theme}-${k + 1}-${n}`, { view: 'przod', theme, crop: Object.values(bandRect(k)), band: k, fill: same(n), samples: 400 }, { layer: 'czesc' }]);
    }
  }
  return out;
}
/** Liczy grafiki z listy i odsyła je na serwer; od = numer, od którego wznowić. */
export async function wszystko(od = 0, todo = lista()) {
  for (window.postep = od; window.postep < todo.length; window.postep++) {
    const [name, opts, img] = todo[window.postep];
    await save(image(await trace(opts), { exposure: 0.95, ...CIEN[opts.theme], ...img }), name);
  }
  return todo.length;
}
Object.assign(window, { lista, wszystko, trace, image, preview, save, gpu, THEMES, VIEWS });
