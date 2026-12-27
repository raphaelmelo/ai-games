// Assa a folha de fumaça da virada: quatro novelos em volume, cada um iluminado de seis lados. No jogo, a luz de cada explosão entra pelo lado certo com duas leituras de textura.
// Uso: gcc -O3 -march=native -fopenmp ferramentas/fumaca.c -lm -o /tmp/fumaca && /tmp/fumaca saida.bin 256   (ferramentas/fumaca.py chama e grava o webp)
// Saída: 2 folhas de 2x2 novelos, float: a) direita, esquerda, cima, alfa  b) baixo, frente, trás, espessura
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <stdint.h>
typedef struct { float x, y, z; } V;
static inline float cl(float x, float a, float b) { return x < a ? a : x > b ? b : x; }
static inline float ss(float a, float b, float x) { float t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
static inline uint32_t emb(int x, int y, int z, int s) { uint32_t h = (uint32_t)x * 1597334677u ^ (uint32_t)y * 3812015801u ^ (uint32_t)z * 2798796415u ^ (uint32_t)s * 1979697957u; h ^= h >> 15; h *= 2246822519u; h ^= h >> 13; h *= 3266489917u; h ^= h >> 16; return h; }
static inline float dado(int x, int y, int z, int s) { return (emb(x, y, z, s) >> 8) * 5.9604645e-8f; }
static float vale(float x, float y, float z, int s) { int i = floorf(x), j = floorf(y), k = floorf(z); float a = x - i, b = y - j, c = z - k; a = a * a * a * (a * (a * 6 - 15) + 10); b = b * b * b * (b * (b * 6 - 15) + 10); c = c * c * c * (c * (c * 6 - 15) + 10); float r = 0; for (int q = 0; q < 8; q++) { int p = q & 1, u = q >> 1 & 1, v = q >> 2; r += dado(i + p, j + u, k + v, s) * (p ? a : 1 - a) * (u ? b : 1 - b) * (v ? c : 1 - c); } return r; }
static float fbm(float x, float y, float z, int o, int s) { float a = .5f, S = 0, t = 0; for (int i = 0; i < o; i++) { S += a * vale(x, y, z, s + i * 13); t += a; a *= .5f; float X = .8f * x + .6f * y, Y = -.6f * x + .8f * y; x = X * 2.03f + 7.1f; y = (Y * .8f + z * .6f) * 2.03f + 3.7f; z = (-Y * .6f + z * .8f) * 2.03f + 1.9f; } return S / t; }
static float bolha(float x, float y, float z, int s) { int i = floorf(x), j = floorf(y), k = floorf(z); float m = 9; for (int c = -1; c <= 1; c++) for (int b = -1; b <= 1; b++) for (int a = -1; a <= 1; a++) { int p = i + a, q = j + b, r = k + c; float dx = p + .1f + .8f * dado(p, q, r, s) - x, dy = q + .1f + .8f * dado(p, q, r, s + 1) - y, dz = r + .1f + .8f * dado(p, q, r, s + 2) - z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; } return 1 - cl(sqrtf(m), 0, 1); } // redonda por fora, como couve-flor
static float dens(V p, int s) {
  // o novelo: umas tantas bolas de tamanhos diferentes, empurradas por um ruído largo, com a pele enrugada em couve-flor e a borda esfiapada
  float wx = (fbm(p.x * 1.6f + 3, p.y * 1.6f, p.z * 1.6f, 3, s + 5) - .5f) * .62f, wy = (fbm(p.x * 1.6f, p.y * 1.6f + 9, p.z * 1.6f, 3, s + 6) - .5f) * .62f, wz = (fbm(p.x * 1.6f, p.y * 1.6f, p.z * 1.6f + 5, 3, s + 7) - .5f) * .62f; V q = { p.x + wx, p.y + wy, p.z + wz };
  float soma = 0; for (int i = 0; i < 9; i++) { float a = dado(i, 1, 0, s) * 6.2832f, h = dado(i, 2, 0, s) * 1.5f - .75f, R = .40f * sqrtf(dado(i, 3, 0, s)), t = .22f + .24f * dado(i, 4, 0, s); if (!i) { R = 0; t = .50f; } float dx = q.x - cosf(a) * R * 1.15f, dy = q.y - h * .52f, dz = q.z - sinf(a) * R, d = (dx * dx + dy * dy + dz * dz) / (t * t); soma += expf(-d * 1.15f); }
  float b = bolha(q.x * 2.6f, q.y * 2.6f, q.z * 2.6f, s + 20) * .55f + bolha(q.x * 5.6f, q.y * 5.6f, q.z * 5.6f, s + 24) * .30f + bolha(q.x * 11.5f, q.y * 11.5f, q.z * 11.5f, s + 28) * .15f, f = fbm(q.x * 5.2f, q.y * 5.2f, q.z * 5.2f, 5, s + 40);
  float g = fbm(q.x * 2.3f + 11, q.y * 2.3f, q.z * 2.3f, 4, s + 60); float d = soma * .98f - (1.02f - b) * .98f - (f - .5f) * 1.05f - ss(.50f, .70f, g) * .55f; float r = sqrtf(p.x * p.x + p.y * p.y + p.z * p.z); return cl(d, 0, 1) * (.55f + .45f * cl(d, 0, 1)) * ss(.98f, .74f, r);
}
int main(int n_, char **a) {
  int S = n_ > 2 ? atoi(a[2]) : 256, N = S * 3 / 4, T = 2 * S; float *A = calloc(T * T * 4, 4), *B = calloc(T * T * 4, 4); const float SIG = n_ > 3 ? atof(a[3]) : 5.2f; long N3 = (long)N * N * N;
  for (int v = 0; v < 4; v++) {
    float *D = malloc(N3 * 4), *L[6]; for (int i = 0; i < 6; i++) L[i] = malloc(N3 * 4);
    #define ID(x, y, z) ((long)(z) * N * N + (long)(y) * N + (x))
    #pragma omp parallel for schedule(dynamic, 2)
    for (int z = 0; z < N; z++) for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) { V p = { (x + .5f) / N * 2 - 1, (y + .5f) / N * 2 - 1, (z + .5f) / N * 2 - 1 }; D[ID(x, y, z)] = dens(p, 101 + v * 977); }
    float h = 2.f / N * SIG; // cada passo, em espessura ótica
    #pragma omp parallel for
    for (int i = 0; i < 6; i++) { int e = i >> 1, inv = i & 1; for (int u = 0; u < N; u++) for (int w = 0; w < N; w++) { float t = 0; for (int k = 0; k < N; k++) { int c = inv ? k : N - 1 - k; long q = e == 0 ? ID(c, u, w) : e == 1 ? ID(u, c, w) : ID(u, w, c); float d = D[q] * h; t += d * .5f; L[i][q] = .62f * expf(-t) + .26f * expf(-t * .34f) + .12f * expf(-t * .10f); t += d * .5f; } } } // três voltas de luz: direta, espalhada, muito espalhada. i 0 vem de +x, 1 de -x, 2 +y, 3 -y, 4 +z, 5 -z
    #pragma omp parallel for
    for (int j = 0; j < S; j++) for (int i = 0; i < S; i++) { float fx = (i + .5f) / S * N - .5f, fy = (j + .5f) / S * N - .5f; int x = cl(floorf(fx), 0, N - 2), y = cl(floorf(fy), 0, N - 2); float ax = cl(fx - x, 0, 1), ay = cl(fy - y, 0, 1), tr = 1, o[6] = { 0 }, esp = 0;
      for (int k = 0; k < N; k++) { long q = ID(x, y, k); float w[4] = { (1 - ax) * (1 - ay), ax * (1 - ay), (1 - ax) * ay, ax * ay }; long qs[4] = { q, q + 1, q + N, q + N + 1 }; float d = 0, l[6] = { 0 }; for (int m = 0; m < 4; m++) { d += D[qs[m]] * w[m]; for (int c = 0; c < 6; c++) l[c] += L[c][qs[m]] * w[m]; } float al = 1 - expf(-d * h); for (int c = 0; c < 6; c++) o[c] += tr * al * l[c]; tr *= 1 - al; esp += d * h; } // olho em -z, olhando para +z
      float al = 1 - tr, q = al > 1e-3f ? 1 / al : 0; int X = i + (v & 1) * S, Y = j + (v >> 1) * S; float *pa = A + (Y * T + X) * 4, *pb = B + (Y * T + X) * 4; pa[0] = o[0] * q; pa[1] = o[1] * q; pa[2] = o[2] * q; pa[3] = al; pb[0] = o[3] * q; pb[1] = o[5] * q; pb[2] = o[4] * q; pb[3] = esp; }
    free(D); for (int i = 0; i < 6; i++) free(L[i]);
  }
  FILE *f = fopen(a[1], "wb"); fwrite(A, 4, T * T * 4, f); fwrite(B, 4, T * T * 4, f); fclose(f); return 0;
}
