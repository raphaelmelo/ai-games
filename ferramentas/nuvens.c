// Panorama de nuvens calculado em volume, uma vez so, com TODAS as luzes do voo: a forma e uma, so a luz muda. Use por ferramentas/nuvens.py.
// Saida: 10 planos de 8 bits, largura x altura, um depois do outro: ceu, distancia/60 km, opacidade, altura da camada (0 cumulo, 1 cirro) e as NL luzes de LUZ (raiz da luz que chega ao olho; 1 = 1,9 vezes branco pleno).
// Coluna: azimute, meio = -z (rumo do sol e do Maluf), 3/4 = +x (serra). Linha de cima = zenite? nao: linha 0 = v 0 = horizonte (-1 grau), sobe ate 90.
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define N 128
typedef struct { float x, y, z; } V;
static float bil[N][N][N], per[N][N][N];
// altura e rumo de cada luz. A quarta vem de baixo do horizonte: e o fogo que lambe a barriga da nuvem depois que o sol se pos. A quinta e a lua.
#define NL 6
static const float LUZ[NL][2] = { { 8.8f, 248.6f }, { 4, 246.5f }, { 1, 245.2f }, { -7, 244 }, { 17, 84 }, { 22, 252 } }; static V S[NL];
static void luzes(void) { for (int l = 0; l < NL; l++) { float h = LUZ[l][0] * M_PI / 180, a = LUZ[l][1] * M_PI / 180; S[l] = (V){ cosf(h) * cosf(a - 350 * M_PI / 180), sinf(h), -cosf(h) * cosf(a - 260 * M_PI / 180) }; } }
static inline float cl(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline float ss(float a, float b, float x) { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
static unsigned hx(int x, int y, int z, int s) { unsigned h = x * 374761393u + y * 668265263u + z * 2147483647u + s * 1274126177u; h = (h ^ h >> 13) * 1274126177u; h ^= h >> 16; h *= 2246822519u; return h ^ h >> 15; }
static float rnd(int x, int y, int z, int s) { return (hx(x, y, z, s) >> 8) * 5.9604645e-8f; }
static float worley(float x, float y, float z, int f, int s) { int X = floorf(x), Y = floorf(y), Zz = floorf(z); float b = 9; for (int k = -1; k < 2; k++) for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) { int a = ((X + i) % f + f) % f, c = ((Y + j) % f + f) % f, e = ((Zz + k) % f + f) % f; float dx = X + i + rnd(a, c, e, s) - x, dy = Y + j + rnd(a, c, e, s + 1) - y, dz = Zz + k + rnd(a, c, e, s + 2) - z, d = dx * dx + dy * dy + dz * dz; if (d < b) b = d; } return sqrtf(b); }
static float vn(float x, float y, float z, int f, int s) { int X = floorf(x), Y = floorf(y), Zz = floorf(z); float a = x - X, b = y - Y, c = z - Zz, r = 0; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c); for (int k = 0; k < 2; k++) for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++) r += rnd(((X + i) % f + f) % f, ((Y + j) % f + f) % f, ((Zz + k) % f + f) % f, s) * (i ? a : 1 - a) * (j ? b : 1 - b) * (k ? c : 1 - c); return r; }
static inline float tri(float t[N][N][N], float x, float y, float z) { x -= N * floorf(x / N); y -= N * floorf(y / N); z -= N * floorf(z / N); int X = x, Y = y, Zz = z; float a = x - X, b = y - Y, c = z - Zz; int x1 = (X + 1) & 127, y1 = (Y + 1) & 127, z1 = (Zz + 1) & 127; X &= 127; Y &= 127; Zz &= 127;
  float p = t[Zz][Y][X] + (t[Zz][Y][x1] - t[Zz][Y][X]) * a, q = t[Zz][y1][X] + (t[Zz][y1][x1] - t[Zz][y1][X]) * a, r = t[z1][Y][X] + (t[z1][Y][x1] - t[z1][Y][X]) * a, s = t[z1][y1][X] + (t[z1][y1][x1] - t[z1][y1][X]) * a; p += (q - p) * b; r += (s - r) * b; return p + (r - p) * c; }

#define GX 72
#define GY 56
typedef struct { V c; float base, topo, raio, W; float *g; V o; float cel; int s; } Nuvem;
static Nuvem nu[400]; static int nn = 0;
// uma nuvem: monte de bolas sobre uma base reta; a grade guarda a distancia ate a superficie lisa
static void cria(float az, float dist, float base, float W, float H, int s, float comp) {
  Nuvem *q = &nu[nn++]; float a = az * M_PI / 180; q->c = (V){ sinf(a) * dist, base, -cosf(a) * dist }; q->base = base; q->W = W; q->s = s; q->topo = base + H * 1.25f; q->raio = W * .5f * comp * 1.35f;
  // varias termicas lado a lado, cada uma com a sua altura, mais uns fiapos soltos: silhueta de cumulo, nunca de cogumelo
  int nc = 3 + (int)(4.99f * rnd(s, 1, 1, 9)), nb = 0; float bx[120], by[120], bz[120], br[120]; float ang = rnd(s, 2, 2, 9) * 3.1416f, ca = cosf(ang), sa = sinf(ang);
  for (int k = 0; k < nc; k++) { float u0 = (nc > 1 ? (k + .5f) / nc * 2 - 1 : 0) * .72f + .28f * (rnd(s, k, 21, 9) - .5f), v0 = (rnd(s, k, 22, 9) - .5f) * .9f, meio = 1 - .55f * fabsf(u0), wc = W * (.17f + .20f * rnd(s, k, 23, 9)) * (.6f + .6f * meio), hc = H * (.25f + .85f * powf(rnd(s, k, 24, 9), 1.3f)) * meio; int m = 9 + (int)(6 * rnd(s, k, 25, 9));
    for (int i = 0; i < m && nb < 118; i++) { float f = rnd(s, k * 31 + i, 4, 9) * 6.2832f, t = sqrtf(rnd(s, k * 31 + i, 3, 9)), y = i == 0 ? hc * .82f : hc * powf(rnd(s, k * 31 + i, 5, 9), 1.15f) * (1 - .35f * t), af = 1.15f - .55f * y / hc; float x = u0 * W * .46f * comp + cosf(f) * t * wc * af, z = v0 * W * .34f + sinf(f) * t * wc * af; bx[nb] = x * ca - z * sa; bz[nb] = x * sa + z * ca; by[nb] = y; br[nb] = wc * (.34f + .34f * rnd(s, k * 31 + i, 6, 9)) * (1.12f - .5f * y / hc); nb++; } }
  for (int i = 0; i < 4 && nb < 119; i++) { float f = rnd(s, i, 41, 9) * 6.2832f, x = cosf(f) * W * .62f * comp, z = sinf(f) * W * .5f; bx[nb] = x * ca - z * sa; bz[nb] = x * sa + z * ca; by[nb] = H * .10f * rnd(s, i, 42, 9); br[nb] = W * (.03f + .05f * rnd(s, i, 43, 9)); nb++; }
  float L = 0; for (int i = 0; i < nb; i++) { L = fmaxf(L, fmaxf(fabsf(bx[i]), fabsf(bz[i])) + br[i]); } L *= 1.12f; q->cel = 2 * L / (GX - 1); q->raio = L * 1.42f; q->o = (V){ q->c.x - L, base - 2 * q->cel, q->c.z - L }; q->g = malloc(sizeof(float) * GX * GX * GY);
  for (int k = 0; k < GX; k++) for (int j = 0; j < GY; j++) for (int i = 0; i < GX; i++) { float x = i * q->cel - L, y = (j - 2) * q->cel, z = k * q->cel - L, soma = 0, kk = 15.f / W; for (int b = 0; b < nb; b++) { float dx = x - bx[b], dy = (y - by[b]) * 1.12f, dz = z - bz[b], d = sqrtf(dx * dx + dy * dy + dz * dz) - br[b]; soma += expf(cl(-d * kk * 2.2f, -30, 30)); } q->g[(k * GY + j) * GX + i] = -logf(soma + 1e-20f) / (kk * 2.2f); }
  q->topo = q->o.y + (GY - 1) * q->cel;
}
static inline float forma(const Nuvem *q, V p) { float x = (p.x - q->o.x) / q->cel, y = (p.y - q->o.y) / q->cel, z = (p.z - q->o.z) / q->cel; if (x < 0 || y < 0 || z < 0 || x >= GX - 1 || y >= GY - 1 || z >= GX - 1) return 1e3f; int X = x, Y = y, Zz = z; float a = x - X, b = y - Y, c = z - Zz; const float *g = q->g + (Zz * GY + Y) * GX + X; const int J = GX, K = GX * GY; float m = g[0] + (g[1] - g[0]) * a, n = g[J] + (g[J + 1] - g[J]) * a, o = g[K] + (g[K + 1] - g[K]) * a, r = g[K + J] + (g[K + J + 1] - g[K + J]) * a; m += (n - m) * b; o += (r - o) * b; return m + (o - m) * c; }
// distancia com o relevo de couve-flor; negativa dentro
static inline float dist(const Nuvem *q, V p, int fino) { float d = forma(q, p); float W = q->W; if (d > W * .16f) return d - W * .10f; float e = W / 128.f * .42f, o = q->s * 13.7f; float b1 = tri(bil, p.x / (e * 1.45f) + o, p.y / (e * 1.45f), p.z / (e * 1.45f)); d -= (b1 - .45f) * W * .170f; if (fino) { float b2 = tri(bil, p.x / (e * .47f) + 7, p.y / (e * .47f) + o, p.z / (e * .47f)); d -= (b2 - .45f) * W * .070f; if (fino > 1) { float b3 = tri(bil, p.x / (e * .16f), p.y / (e * .16f) + 3, p.z / (e * .16f) + o); d -= (b3 - .45f) * W * .026f; } }
  float bs = q->base + W * .050f * (tri(per, p.x / (e * 2.2f), o, p.z / (e * 2.2f)) - .45f) * 2; float db = (bs - p.y); return fmaxf(d, db); }
static inline float dens(const Nuvem *q, V p, int fino) { float d = dist(q, p, fino), m = q->W * .016f + 5; return ss(m * .35f, -m, d); }
static float hg(float c, float g) { float k = 1 + g * g - 2 * g * c; return (1 - g * g) / (k * sqrtf(k)); } // vezes 1/(4 pi), normalizado em 1 quando g=0

// Cirro a 9 km: fio e media de um ruido fino ao longo de uma corrente que curva; a media pesa mais de um lado, e o fio ganha cabeca e cauda. Mancha larga abre e fecha o veu.
static float n2(float x, float z, int s) { return vn(x + 700, z + 700, 2.5f, 4096, s); }
static float cirro(V v) { float t = (9000 - 130) / v.y, x = v.x * t, z = v.z * t; if (t > 230000) return 0;
  float ma = n2(x / 34000, z / 34000, 71) * .58f + n2(x / 12500, z / 12500, 72) * .42f, m = ss(.40f, .68f, ma); if (m <= 0) return 0;
  float pe = 0, sm = 0, px = x, pz = z; for (int lado = 0; lado < 2; lado++) { px = x; pz = z; int n = lado ? 5 : 19; float pas = lado ? -420 : 520; for (int k = 0; k < n; k++) { float a = -1.18f + 2.3f * (n2(px / 46000, pz / 46000, 73) - .5f) + 1.5f * (n2(px / 15000, pz / 15000, 74) - .5f); px += cosf(a) * pas; pz += sinf(a) * pas; float q = lado ? expf(-k * .6f) : expf(-k * .085f); pe += q * (.50f * n2(px / 900, pz / 900, 75) + .32f * n2(px / 330, pz / 330, 76) + .18f * n2(px / 125, pz / 125, 77)); sm += q; } }
  float f = (pe / sm - .5f) * 5.2f + .5f, solto = n2(x / 5200, z / 5200, 78); return m * ss(.10f, 1.25f, f * .75f + solto * .55f - (1 - m) * .5f) * ss(.03f, .16f, v.y) * .52f; }
// Ceu pedrento a 5,2 km, so do lado do poente: carneirinhos em fileiras tortas. De baixo, o miolo grosso escurece com o sol alto e e ele que mais brilha com a luz rasante de baixo.
static float grumo(float x, float z) { float wx = (n2(x / 5200, z / 5200, 84) - .5f) * 3400, wz = (n2(x / 5200, z / 5200, 85) - .5f) * 3400; x += wx; z += wz; float ca = .82f, sa = .57f, u = x * ca + z * sa, v = -x * sa + z * ca; float fil = .5f + .5f * sinf(v / 330 + 5 * n2(u / 5200, v / 5200, 86)); float X = u / 620 + 900, Y = v / 520 + 900; int I = floorf(X), J = floorf(Y); float b = 9; for (int q = -1; q < 2; q++) for (int p = -1; p < 2; p++) { float dx = I + p + .12f + .76f * rnd(I + p, J + q, 5, 87) - X, dy = J + q + .12f + .76f * rnd(I + p, J + q, 6, 87) - Y, r = .62f + .5f * rnd(I + p, J + q, 7, 87), d = (dx * dx + dy * dy) / (r * r); if (d < b) b = d; }
  float c = 1 - sqrtf(b); return c + .30f * (fil - .5f) + .42f * (n2(x / 230, z / 230, 88) - .5f) + .26f * (n2(x / 95, z / 95, 89) - .5f); }
static float pedrento(V v, const float *cs, float *r, float *g) { *g = .8f; for (int l = 0; l < NL; l++) r[l] = 0; float t = (5200 - 130) / v.y; if (t > 90000) return 0; float x = v.x * t, z = v.z * t, az = atan2f(v.x, -v.z) * 57.29578f; float lado = ss(78, 26, fabsf(az + 14)); if (lado <= 0) return 0;
  float ma = n2(x / 15000 + 5, z / 15000 + 3, 91) * .6f + n2(x / 5600, z / 5600, 92) * .4f, m = ss(.44f, .66f, ma) * lado * ss(.085f, .20f, v.y) * ss(.98f, .80f, v.y); if (m <= 0) return 0;
  float c = grumo(x, z) - (1 - m) * .85f, a = ss(.02f, .62f, c); if (a <= .002f) return 0; float e = 70, gx = (grumo(x + e, z) - grumo(x - e, z)) / (2 * e) * 160, gz = (grumo(x, z + e) - grumo(x, z - e)) / (2 * e) * 160;
  for (int l = 0; l < NL; l++) { float hs = hypotf(S[l].x, S[l].z), ld = (gx * S[l].x + gz * S[l].z) / fmaxf(hs, .1f), base = .30f + .16f * fminf(hg(cs[l], .66f), 6.f); r[l] = l == 3 ? cl(.30f + .75f * a - .55f * ld, .05f, 1.7f) * (.62f + .10f * hg(cs[l], .5f)) : cl((1.18f - .62f * a) + .50f * ld, .12f, 1.8f) * base; } *g = .62f + .30f * (1 - a); return a * m * .74f; }

int main(int ac, char **av) {
  int w = atoi(av[1]), h = atoi(av[2]);
  #pragma omp parallel for
  for (int k = 0; k < N; k++) for (int j = 0; j < N; j++) for (int i = 0; i < N; i++) { float x = i / (float)N, y = j / (float)N, z = k / (float)N, b = 0, a = .56f, t = 0; for (int f = 5, o = 0; o < 3; o++, f *= 2) { float v = 1 - fminf(worley(x * f, y * f, z * f, f, 11 + o * 7) * 1.02f, 1); b += a * v; t += a; a *= .5f; } bil[k][j][i] = b / t; b = 0; a = .5f; t = 0; for (int f = 4, o = 0; o < 4; o++, f *= 2) { b += a * vn(x * f, y * f, z * f, f, 50 + o); t += a; a *= .5f; } per[k][j][i] = b / t; }
  // composicao: azimute 0 = rumo do sol. Um castelo grande de cada lado, medias soltas, fileira no horizonte e as presas na serra
  cria(-62, 9500, 950, 4300, 3000, 101, 1.0f); cria(-47, 13500, 950, 3600, 2100, 102, 1.4f); cria(38, 15000, 950, 4200, 2300, 103, 1.3f); cria(118, 11500, 950, 4600, 2900, 104, 1.1f); cria(158, 10500, 950, 3900, 2500, 105, 1.3f); cria(-128, 12000, 950, 4400, 2700, 106, 1.2f);
  cria(-24, 5200, 980, 1500, 560, 111, 1.6f); cria(21, 6400, 980, 1700, 600, 112, 1.5f); cria(-86, 4600, 980, 1500, 620, 113, 1.5f); cria(66, 5400, 980, 1800, 700, 114, 1.5f); cria(97, 4300, 980, 1300, 520, 115, 1.6f); cria(141, 5200, 980, 1700, 640, 116, 1.5f); cria(-158, 5000, 980, 1700, 660, 117, 1.6f); cria(-109, 6800, 980, 1700, 620, 118, 1.4f); cria(-2, 9800, 980, 1900, 640, 119, 1.7f); cria(180, 7800, 980, 2100, 800, 120, 1.4f);
  for (int i = 0; i < 120; i++) { float az = i * 3.f + 4 * (rnd(i, 7, 7, 3) - .5f), D = 17000 + 26000 * rnd(i, 8, 8, 3), W = 1300 + 2700 * powf(rnd(i, 9, 9, 3), 2.f); if (rnd(i, 3, 5, 3) < .22f) continue; if (az > 334.f && az < 351.f) continue; /* corredor do poente: o sol encosta no mar limpo, no rumo 244 */ cria(az, D, 900, W, W * (.34f + .30f * rnd(i, 10, 9, 3)), 200 + i, 1.f + .8f * rnd(i, 11, 9, 3)); }
  for (int i = 0; i < 20; i++) cria(48 + i * 4.6f + 3 * rnd(i, 1, 8, 5), 13000 + 5000 * rnd(i, 2, 8, 5), 760, 2300 + 1200 * rnd(i, 3, 8, 5), 620 + 380 * rnd(i, 4, 8, 5), 400 + i, 1.7f);
  luzes(); unsigned char *o = malloc((size_t)w * h * (4 + NL)); fprintf(stderr, "%d nuvens\n", nn);
  #pragma omp parallel for schedule(dynamic, 4)
  for (int j = 0; j < h; j++) for (int i = 0; i < w; i++) {
    float el = powf((j + .5f) / h, 1 / .6f) * 91 - 1, az = ((i + .5f) / w - .5f) * 2 * M_PI, e = el * M_PI / 180; V d = { sinf(az) * cosf(e), sinf(e), -cosf(az) * cosf(e) }, O = { 0, 130, 0 }; float T = 1, R[NL] = { 0 }, G = 0, D = 0, H = 0, wD = 0;
    // fases de cada ordem de espalhamento, em unidades de "branco pleno"
    float f0[NL], f1[NL], f2[NL], cs[NL]; for (int l = 0; l < NL; l++) { float c = cs[l] = d.x * S[l].x + d.y * S[l].y + d.z * S[l].z; f0[l] = .82f * hg(c, .80f) + .18f * hg(c, -.25f); f1[l] = .75f * hg(c, .48f) + .25f * hg(c, -.15f); f2[l] = hg(c, .18f); }
    int lis[64], nl = 0; float t0[64], t1[64]; if (d.y > -.002f) for (int k = 0; k < nn && nl < 64; k++) { const Nuvem *q = &nu[k]; float ta = (q->base - 60 - O.y) / fmaxf(d.y, 1e-4f), tb = (q->topo - O.y) / fmaxf(d.y, 1e-4f); float a = d.x * d.x + d.z * d.z, b = d.x * q->c.x + d.z * q->c.z, cc = q->c.x * q->c.x + q->c.z * q->c.z - q->raio * q->raio, x = b * b - a * cc; if (x < 0) continue; x = sqrtf(x); ta = fmaxf(ta, (b - x) / a); tb = fminf(tb, (b + x) / a); if (tb <= ta || tb < 0) continue; int p = nl++; while (p > 0 && t0[p - 1] > ta) { t0[p] = t0[p - 1]; t1[p] = t1[p - 1]; lis[p] = lis[p - 1]; p--; } t0[p] = ta; t1[p] = tb; lis[p] = k; }
    float jit = rnd(i, j, 3, 77);
    for (int k = 0; k < nl && T > .012f; k++) { const Nuvem *q = &nu[lis[k]]; float t = t0[k], pas = q->W * .0062f, sig = 105.f / q->W; t += jit * pas;
      while (t < t1[k] && T > .012f) { V p = { O.x + d.x * t, O.y + d.y * t, O.z + d.z * t }; float di = dist(q, p, 2), m = q->W * .016f + 5; if (di > m) { t += fmaxf(di * .55f, pas); continue; } float r = ss(m * .35f, -m, di); if (r < .003f) { t += pas; continue; }
        float a = 1 - expf(-r * sig * pas), taus = 0;
        for (int L = 0; L < NL; L++) { float tau = 0, l = q->W * .012f, s = l * (.4f + .6f * jit); for (int z = 0; z < 9 && tau < 60; z++) { V b = { p.x + S[L].x * s, p.y + S[L].y * s, p.z + S[L].z * s }; tau += dens(q, b, z < 3 ? 2 : z < 6 ? 1 : 0) * l * sig; s += l * .5f; l *= 1.55f; s += l * .5f; }
          if (!L) taus = tau;
          R[L] += T * a * (.62f * f0[L] * expf(-tau) * .55f + .80f * f1[L] * expf(-tau * .36f) * .62f + .85f * f2[L] * expf(-tau * .105f) * .62f); }
        float up = 0, l = q->W * .03f; for (int z = 0; z < 4; z++) { V b = { p.x, p.y + l, p.z }; up += dens(q, b, 0) * l * .7f * sig; l *= 1.9f; }
        float hh = cl((p.y - q->base) / (q->topo - q->base), 0, 1), ceu = (.30f + .62f * expf(-up * .11f) + .16f * hh) * (.72f + .28f * expf(-taus * .05f));
        G += T * a * ceu; D += T * a * t; wD += T * a; T *= 1 - a; t += pas; } }
    float A = 1 - T; if (A > .985f) A = 1;
    if (d.y > .02f && A < 1) { // duas camadas finas atras dos cumulos, com quatro amostras por pixel para nao virar pente
      float aA = 0, aR[NL] = { 0 }, aG = 0, aD = 0, aH = 0;
      for (int k = 0; k < 4; k++) { float e2 = (powf((j + rnd(i, j, k, 81)) / h, 1 / .6f) * 91 - 1) * M_PI / 180, a2 = ((i + rnd(i, j, k, 82)) / w - .5f) * 2 * M_PI; V v = { sinf(a2) * cosf(e2), fmaxf(sinf(e2), .012f), -cosf(a2) * cosf(e2) };
        float r[NL], g, al = pedrento(v, cs, r, &g); aA += al * .25f; for (int l = 0; l < NL; l++) aR[l] += al * r[l] * .25f; aG += al * g * .25f; aD += al * 9000 * .25f; aH += al * .55f * .25f;
        float ci = cirro(v) * (1 - al); aA += ci * .25f; for (int l = 0; l < NL; l++) aR[l] += ci * .25f * fminf(l == 3 ? .62f + .10f * hg(cs[l], .6f) : .34f + .10f * hg(cs[l], .72f), 1.5f); aG += ci * .75f * .25f; aD += ci * 14000 * .25f; aH += ci * .25f; }
      float b = 1 - A; for (int l = 0; l < NL; l++) R[l] += b * aR[l]; G += b * aG; D += b * aD; H += b * aH; wD += b * aA; A += b * aA; }
    size_t q = (size_t)j * w + i, n = (size_t)w * h; if (wD > 1e-4f) { o[q] = 255 * cl(G / wD / 1.5f, 0, 1) + .5f; o[q + n] = 255 * cl(D / wD / 60000, 0, 1) + .5f; o[q + 2 * n] = 255 * cl(A, 0, 1) + .5f; o[q + 3 * n] = 255 * cl(H / wD, 0, 1) + .5f; for (int l = 0; l < NL; l++) o[q + (4 + l) * n] = 255 * cl(sqrtf(R[l] / wD / 1.9f), 0, 1) + .5f; } else for (int l = 0; l < 4 + NL; l++) o[q + l * n] = 0; }
  FILE *f = fopen(av[3], "wb"); fwrite(o, 4 + NL, (size_t)w * h, f); fclose(f); return 0; }
