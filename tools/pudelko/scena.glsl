#version 300 es
precision highp float;
precision highp int;

// Śledzenie promieni po funkcjach odległości. Osie: x w prawo, y w górę, z w głąb pudełka.
layout(location = 0) out vec4 oAll;    // suma światła ze wszystkich brył + pokrycie
layout(location = 1) out vec4 oGround; // podłoże: światło, światło bez zasłonięcia
layout(location = 2) out vec4 oPart;   // tylko materiał uPart (fiszki albo przegródki)

uniform vec2 uRes;
uniform vec4 uView;     // x, y, szerokość, wysokość kadru w płaszczyźnie przodu
uniform int uSample;
uniform int uMode;      // 0: perspektywa od przodu, 1: rzut ukośny z boku, 2: rzut ukośny od przodu
uniform vec2 uCam;      // wysokość i odległość kamery
uniform float uTilt;
uniform float uN[5];    // ile fiszek stoi w przegródce
uniform float uZ[6];
uniform vec2 uTab[5];   // środek i połowa szerokości wypustki
uniform vec3 uPaint[5];
uniform int uPart;
uniform int uBand;       // tylko jeden pas (przegródka z fiszkami i ściankami), -1 = bez podziału
uniform vec3 uBg;
uniform vec3 uSun;
uniform vec3 uSkyTop;
uniform vec3 uSkyHor;
uniform vec3 uSunDir;
uniform float uLid;     // 1 = pudełko zamknięte wiekiem
uniform vec2 uLabel;    // połowa szerokości i wysokości etykiety na przodzie (0 = brak)
uniform vec3 uBand2;    // kolor papierowej opaski na zamkniętym pudełku

const float W = 1000.0, L = 1900.0, T = 40.0, HB = 240.0, HC = 330.0, FL = 20.0;
const float BODY = 372.0, TABTOP = 462.0, THICK = 12.0;
const float NMAX = 44.0;
const int WOOD = 1, PAINT = 2, CARD = 3, LABEL = 4, GROUND = 5;

uint rng;
uint pcg() { rng = rng * 747796405u + 2891336453u; uint w = ((rng >> ((rng >> 28u) + 4u)) ^ rng) * 277803737u; return (w >> 22u) ^ w; }
float rnd() { return float(pcg()) / 4294967296.0; }

float h1(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
vec3 rgb(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }

float box(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
float box2(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }

float dWood(vec3 p) {
  float d = box(p - vec3(0, HB * 0.5, T * 0.5), vec3(W * 0.5, HB * 0.5, T * 0.5), 3.5);
  d = min(d, box(p - vec3(0, HB * 0.5, L - T * 0.5), vec3(W * 0.5, HB * 0.5, T * 0.5), 3.5));
  vec3 q = vec3(abs(p.x), p.yz);
  d = min(d, box(q - vec3(W * 0.5 - T * 0.5, HB * 0.5, L * 0.5), vec3(T * 0.5, HB * 0.5, L * 0.5), 3.5));
  d = min(d, box(p - vec3(0, FL * 0.5, L * 0.5), vec3(W * 0.5 - 4.0, FL * 0.5, L * 0.5 - 4.0), 1.0));
  if (uLid > 0.5) {
    d = min(d, box(p - vec3(0, HB + 128.0, L * 0.5), vec3(W * 0.5, 120.0, L * 0.5), 5.0));
  }
  return d;
}

float dDivider(vec3 p, int k) {
  float body = box2(p.xy - vec2(0, (BODY + FL) * 0.5), vec2(450.0, (BODY - FL) * 0.5), 10.0);
  float tab = box2(p.xy - vec2(uTab[k].x, 390.0), vec2(uTab[k].y, TABTOP - 390.0), 26.0);
  float d2 = uMode == 1 ? body : smin(body, tab, 34.0);
  float z = abs(p.z - (uZ[k + 1] - THICK * 0.5)) - THICK * 0.5;
  vec2 w = vec2(d2, z) + 3.0;
  return min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - 3.0;
}

// Fiszki stoją oparte o przegródkę k; z tyłu luźniej, z przodu ciaśniej.
vec2 pitch(int k) {
  float cap = uZ[k + 1] - THICK - uZ[k] - 16.0;
  float avg = cap / NMAX;
  return vec2(avg * 4.0 / 3.0, avg * (2.0 / 3.0) / (2.0 * NMAX));
}
vec4 cardAt(int k, float i) { // przesunięcie x, y, środek w głąb, grubość
  vec2 ab = pitch(k);
  float s = float(k) * 100.0 + i;
  return vec4((h1(s) - 0.5) * 13.0, (h1(s + 0.37) - 0.5) * 5.0, 5.0 + ab.x * i - ab.y * i * i, (ab.x - 2.0 * ab.y * i) * 0.60);
}
float dCards(vec3 p, int k) {
  float n = uN[k];
  if (n < 0.5) return 1e5;
  float rel = uZ[k + 1] - THICK - p.z;
  vec2 ab = pitch(k);
  float disc = max(ab.x * ab.x - 4.0 * ab.y * (rel - 5.0), 0.0);
  float i0 = floor(clamp((ab.x - sqrt(disc)) / (2.0 * ab.y) + 0.5, 0.0, n - 1.0));
  float d = 1e5;
  for (float o = -1.0; o <= 1.0; o += 1.0) {
    float i = clamp(i0 + o, 0.0, n - 1.0);
    vec4 c = cardAt(k, i);
    d = min(d, box(vec3(p.x - c.x, p.y - (FL + HC * 0.5 + c.y), rel - c.z), vec3(440.0, HC * 0.5, c.w * 0.5), 0.9));
  }
  return d;
}

float dLabel(vec3 p) {
  if (uLabel.x < 1.0) return 1e5;
  return box(p - vec3(0, 122.0, -1.0), vec3(uLabel, 3.0), 2.5);
}

int section(float z) { for (int k = 0; k < 5; k++) if (z < uZ[k + 1]) return k; return 4; }

float scene(vec3 p, out int mat, out int sec) {
  mat = WOOD; sec = 0;
  float d = dWood(p);
  float l = dLabel(p);
  if (l < d) { d = l; mat = LABEL; }
  if (uLid > 0.5) return d;
  int k = section(p.z);
  float mid = 0.5 * (uZ[k] + uZ[k + 1]);
  int j = p.z < mid ? max(k - 1, 0) : min(k + 1, 4);
  float a = dDivider(p, k); if (a < d) { d = a; mat = PAINT; sec = k; }
  if (j != k) { a = dDivider(p, j); if (a < d) { d = a; mat = PAINT; sec = j; } }
  a = dCards(p, k); if (a < d) { d = a; mat = CARD; sec = k; }
  if (j != k) { a = dCards(p, j); if (a < d) { d = a; mat = CARD; sec = j; } }
  return d;
}
float map(vec3 p) { int a, b; return scene(p, a, b); }

vec3 normalAt(vec3 p) {
  vec2 e = vec2(0.4, -0.4);
  return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
}

bool bounds(vec3 ro, vec3 rd, out float tn, out float tf) {
  vec3 lo = vec3(-W * 0.5 - 6.0, -1.0, -10.0), hi = vec3(W * 0.5 + 6.0, uLid > 0.5 ? HB + 254.0 : TABTOP + 4.0, L + 6.0);
  vec3 inv = 1.0 / rd, a = (lo - ro) * inv, b = (hi - ro) * inv, mn = min(a, b), mx = max(a, b);
  tn = max(max(mn.x, mn.y), max(mn.z, 0.0)); tf = min(mx.x, min(mx.y, mx.z));
  return tf > tn;
}
bool march(vec3 ro, vec3 rd, out float t) {
  float tf;
  if (!bounds(ro, rd, t, tf)) return false;
  for (int i = 0; i < 190; i++) {
    float d = map(ro + rd * t);
    if (d < 0.12) return true;
    t += d * 0.93;
    if (t > tf) return false;
  }
  return true;
}

vec3 birch(vec2 q, float seed) {
  q += seed * vec2(371.0, 97.0);
  float broad = fbm(q * vec2(0.0011, 0.0065));
  float bent = q.y + 46.0 * fbm(q * vec2(0.0019, 0.0085));          // słoje lekko falują
  float rings = smoothstep(0.40, 0.66, fbm(vec2(q.x * 0.0022, bent * 0.125)));
  float fine = noise(vec2(q.x * 0.02, bent * 0.62)) * 0.6 + noise(vec2(q.x * 0.045, q.y * 1.7)) * 0.4;
  float pores = smoothstep(0.80, 0.95, noise(vec2(q.x * 0.036 + 7.0, q.y * 0.8)));
  vec3 c = mix(rgb(246.0, 226.0, 194.0), rgb(219.0, 183.0, 137.0), clamp(rings * 0.46 + fine * 0.26 + broad * 0.30 - 0.06, 0.0, 1.0));
  return c * (1.0 - 0.13 * pores);
}
// Krawędź sklejki: na zmianę jasne i ciemne warstwy forniru.
vec3 ply(float u, float along) {
  float n = 7.0, x = clamp(u, 0.0, 0.999) * n, i = floor(x), f = fract(x);
  vec3 c = mod(i, 2.0) < 0.5 ? rgb(240.0, 216.0, 178.0) : rgb(190.0, 143.0, 92.0);
  c *= 0.9 + 0.2 * noise(vec2(along * 0.05 + i * 31.0, x * 3.0));
  return c * (1.0 - 0.28 * smoothstep(0.12, 0.0, min(f, 1.0 - f)));
}
vec3 woodAt(vec3 p, vec3 n) {
  float ax = abs(p.x), u;
  // Papierowa opaska: pudełko jeszcze nieotwarte.
  if (uLid > 0.5 && ax < 200.0 && p.z > -6.0 && (n.y > 0.7 || n.z < -0.7)) {
    return uBand2 * (1.0 - 0.18 * smoothstep(5.0, 0.0, 200.0 - ax));
  }
  float finger = mod(floor(p.y / (HB / 6.0)), 2.0);
  float seam = min(fract(p.y / (HB / 6.0)), 1.0 - fract(p.y / (HB / 6.0))) * HB / 6.0;
  bool lid = p.y > HB + 6.0;
  if (n.y > 0.7) {
    if (lid) return birch(p.xz, 9.0);
    if (p.y < HB - 8.0) return birch(p.zx, 5.0) * 0.96;
    if (ax > W * 0.5 - T) return ply((W * 0.5 - ax) / T, p.z);
    return ply(p.z < L * 0.5 ? p.z / T : (L - p.z) / T, p.x);
  }
  if (abs(n.z) > 0.7) {
    if (!lid && p.z < 8.0 && ax > W * 0.5 - T) {
      vec3 c = finger < 0.5 ? birch(p.xy, 1.0) : ply((W * 0.5 - ax) / T, p.y);
      return c * (1.0 - 0.45 * smoothstep(1.3, 0.2, min(seam, ax - (W * 0.5 - T))));
    }
    return birch(p.xy, lid ? 8.0 : p.z < T * 0.5 ? 1.0 : 2.0);
  }
  if (abs(n.x) > 0.7) {
    if (!lid && ax > W * 0.5 - 8.0 && (p.z < T || p.z > L - T)) {
      vec3 c = finger < 0.5 ? ply((p.z < T ? p.z : L - p.z) / T, p.y) : birch(p.zy, 3.0);
      return c * (1.0 - 0.45 * smoothstep(1.3, 0.2, seam));
    }
    return birch(p.zy, p.x > 0.0 ? 3.0 : 4.0);
  }
  return birch(p.xy, 6.0);
}

vec3 albedo(vec3 p, vec3 n, int mat, int sec) {
  if (mat == WOOD) return woodAt(p, n);
  if (mat == LABEL) return rgb(250.0, 251.0, 252.0);
  if (mat == PAINT) return uPaint[sec] * (0.97 + 0.06 * noise(p.xy * 0.5));
  // fiszka: papier, a z przodu cienka linia nagłówka i linie do pisania
  float rel = uZ[sec + 1] - THICK - p.z;
  vec2 ab = pitch(sec);
  float i = floor((ab.x - sqrt(max(ab.x * ab.x - 4.0 * ab.y * (rel - 5.0), 0.0))) / (2.0 * ab.y) + 0.5);
  float v = h1(float(sec) * 57.0 + i * 3.1);
  return mix(rgb(252.0, 252.0, 250.0), rgb(222.0, 230.0, 236.0), v * v);
}

vec3 sky(vec3 d) { return mix(uSkyHor, uSkyTop, smoothstep(0.0, 0.9, d.y)); }
void basis(vec3 n, out vec3 a, out vec3 b) { float s = n.z >= 0.0 ? 1.0 : -1.0, x = -1.0 / (s + n.z), y = n.x * n.y * x; a = vec3(1.0 + s * n.x * n.x * x, s * y, -s * n.x); b = vec3(y, s + n.y * n.y * x, -n.y); }
vec3 cosine(vec3 n) { float r = sqrt(rnd()), f = 6.2831853 * rnd(); vec3 a, b; basis(n, a, b); return normalize(a * r * cos(f) + b * r * sin(f) + n * sqrt(max(0.0, 1.0 - r * r))); }
vec3 cone(vec3 d, float spread) { float f = 6.2831853 * rnd(), r = sqrt(rnd()) * spread; vec3 a, b; basis(d, a, b); return normalize(d + a * r * cos(f) + b * r * sin(f)); }

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  rng = uint(px.x) * 1973u + uint(px.y) * 9277u + uint(uSample) * 26699u + 1u; pcg(); pcg();
  // Filtr trójkątny wygładza krawędzie lepiej niż losowanie w kwadracie piksela.
  vec2 j = vec2(rnd() + rnd(), rnd() + rnd()) - 0.5;
  vec2 s = uView.xy + (vec2(px) + j) / uRes * uView.zw;
  vec3 ro, rd;
  if (uMode == 0) { ro = vec3(0, uCam.x, -uCam.y); rd = normalize(vec3(s, 0) - ro); }
  else {
    rd = normalize(vec3(0, -uTilt, 1)); ro = vec3(s, 0) - rd * 2600.0;
    if (uMode == 1) { ro = vec3(W * 0.5 - ro.z, ro.y, ro.x); rd = vec3(-rd.z, rd.y, rd.x); }
  }
  vec3 sun = uMode == 1 ? vec3(-uSunDir.z, uSunDir.y, uSunDir.x) : uSunDir;

  vec3 thr = vec3(1), col = vec3(0), first = vec3(1);
  int prim = 0; float e0 = 0.0; bool inPart = false;
  for (int b = 0; b < 6; b++) {
    float t, tg = rd.y < 0.0 ? -ro.y / rd.y : 1e9;
    bool hit = march(ro, rd, t) && t < tg;
    if (!hit && tg > 1e8) { col += thr * sky(rd); break; }
    vec3 p = ro + rd * (hit ? t : tg), n, a; int mat = GROUND, sec = 0;
    if (hit) { scene(p, mat, sec); n = normalAt(p); a = albedo(p, n, mat, sec); }
    else { n = vec3(0, 1, 0); a = uBg; }
    if (dot(n, rd) > 0.0) n = -n;
    if (b == 0) {
      prim = mat;
      if (uBand < 0) inPart = mat == uPart;
      else if (mat == PAINT || mat == CARD) inPart = sec == uBand;
      else inPart = mat == WOOD && abs(p.x) < W * 0.5 - T + 1.0 && p.y < HB - 3.0 && p.z > T - 1.0 && section(p.z) == uBand;
    }
    vec3 o = p + n * 0.35;
    // delikatny połysk lakieru
    if (hit && mat != CARD && mat != LABEL) {
      float f = 0.035 + 0.965 * pow(1.0 - max(dot(-rd, n), 0.0), 5.0);
      if (mat == WOOD) f *= 0.5;
      if (rnd() < f) {
        rd = normalize(reflect(rd, n) + 0.22 * cosine(n)); if (dot(rd, n) < 0.0) rd = reflect(rd, n);
        ro = o; continue;
      }
    }
    vec3 ld = cone(sun, 0.17); float c = dot(n, ld), ts;
    if (c > 0.0 && !march(o, ld, ts)) col += thr * a * uSun * c;
    vec3 nd = cosine(n);
    if (b == 0 && prim == GROUND) { first = a; e0 = dot(uSun * max(dot(n, sun), 0.0) + sky(nd), vec3(0.2126, 0.7152, 0.0722)); }
    thr *= a; ro = o; rd = nd;
    if (b > 2) { float q = max(thr.x, max(thr.y, thr.z)); if (rnd() > q) break; thr /= q; }
  }
  col = min(col, vec3(12.0));
  oAll = vec4(0); oGround = vec4(0); oPart = vec4(0);
  if (prim == GROUND) oGround = vec4(dot(col / first, vec3(0.2126, 0.7152, 0.0722)), e0, 1, 1);
  else if (prim != 0) { oAll = vec4(col, 1); if (inPart) oPart = vec4(col, 1); }
}
