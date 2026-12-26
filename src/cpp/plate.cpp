// Weld plate simulation: heat diffusion, temper colours and a weld bead.
// The home page feeds it torch positions; it returns finished pixels.
// Build: clang++ --target=wasm32 -O3 -ffast-math -fno-exceptions -fno-rtti -msimd128 -ffreestanding -fno-builtin -nostdlib
//        -Wl,--no-entry -Wl,--export-dynamic plate.cpp -o ../../wasm/plate.wasm
#include <stdint.h>
#define EXPORT extern "C" __attribute__((visibility("default")))

static const int MAX = 1200 * 460;
static float T[MAX], next_[MAX];   // temperature above ambient, deg C
static float peak[MAX];            // hottest each point has been: sets the oxide colour
static float H[MAX];               // bead height
static float grain[MAX];           // brushed steel texture
static uint32_t pixels[MAX];
static int W = 0, HGT = 0;
static float hottest = 0;
static uint32_t seed = 517;

static float rnd() {
  seed ^= seed << 13; seed ^= seed >> 17; seed ^= seed << 5;
  return (seed & 0xffff) / 65535.0f;
}
static inline float clamp(float v, float a, float b) { return v < a ? a : v > b ? b : v; }

struct Tint { float t, r, g, b; };
// Temper colours of steel by peak temperature. The oxide film thickens as the
// plate gets hotter, and interference in the film gives the colour.
static const Tint tints[] = {
  {0, 214, 217, 220},   {190, 214, 217, 220}, {240, 228, 214, 168},
  {285, 226, 180, 84},  {325, 186, 118, 66},  {365, 126, 58, 118},
  {410, 58, 52, 142},   {470, 46, 104, 178},  {560, 122, 172, 208},
  {680, 168, 184, 196}, {900, 132, 138, 146}, {1500, 118, 124, 134},
};
static float lut[1501][3];

EXPORT uint32_t* init(int w, int h) {
  W = w; HGT = h;
  seed = 517;
  for (int i = 0; i <= 1500; i++) {
    int k = 0;
    while (tints[k + 1].t < i) k++;
    const Tint &a = tints[k], &b = tints[k + 1];
    float f = (i - a.t) / (b.t - a.t);
    lut[i][0] = a.r + (b.r - a.r) * f;
    lut[i][1] = a.g + (b.g - a.g) * f;
    lut[i][2] = a.b + (b.b - a.b) * f;
  }
  for (int y = 0; y < h; y++) {
    float streak = (rnd() - 0.5f) * 9, run = 0;
    for (int x = 0; x < w; x++) {
      run = run * 0.94f + (rnd() - 0.5f) * 3.2f;
      int i = y * w + x;
      grain[i] = streak + run;
      T[i] = next_[i] = peak[i] = H[i] = 0;
    }
  }
  hottest = 0;
  return pixels;
}

// One stop of the torch: add heat, and lay one ripple of the bead.
EXPORT void torch(float cx, float cy, float heat, float bead) {
  int R = (int)(bead * 4.6f);
  for (int y = (int)cy - R; y <= (int)cy + R; y++) {
    if (y < 1 || y >= HGT - 1) continue;
    for (int x = (int)cx - R; x <= (int)cx + R; x++) {
      if (x < 1 || x >= W - 1) continue;
      float dx = x - cx, dy = y - cy, d2 = (dx * dx + dy * dy) / (bead * bead);
      int i = y * W + x;
      // The arc melts a narrow core; a wider, cooler skirt makes the tint.
      float g = 1 - d2 / 21.0f, core = 1 - d2 / 1.5f;
      if (g > 0) T[i] += heat * g * g * g;
      if (core > 0) T[i] += heat * 5 * core;
      if (T[i] > 1900) T[i] = 1900;
      if (d2 < 1) H[i] = (1 - d2) * bead * 0.9f + 0.8f;  // the latest ripple overlaps the last
    }
  }
  hottest = 1900;
}

EXPORT float step(int n) {
  for (int s = 0; s < n; s++) {
    float hot = 0;
    for (int y = 1; y < HGT - 1; y++) {
      const float* t = T + y * W;
      float* o = next_ + y * W;
      for (int x = 1; x < W - 1; x++)
        o[x] = (t[x] + 0.21f * (t[x - 1] + t[x + 1] + t[x - W] + t[x + W] - 4 * t[x])) * 0.9955f;
    }
    for (int i = 0, e = W * HGT; i < e; i++) {
      float v = next_[i];
      T[i] = v;
      peak[i] = peak[i] > v ? peak[i] : v;
      hot = hot > v ? hot : v;
    }
    hottest = hot;
  }
  return hottest;
}

EXPORT void render() {
  for (int y = 0; y < HGT; y++) {
    for (int x = 0; x < W; x++) {
      int i = y * W + x;
      const float* c = lut[(int)clamp(peak[i], 0, 1500)];
      float shade = grain[i], r = c[0], g = c[1], b = c[2];
      if (x > 0 && y > 0 && x < W - 1 && y < HGT - 1) {
        float gx = H[i + 1] - H[i - 1], gy = H[i + W] - H[i - W];
        shade += clamp(-(gx * 13 + gy * 17), -88, 92);
        if (H[i] > 0) { r = r * .35f + 112; g = g * .35f + 117; b = b * .35f + 126; }
      }
      float t = T[i];
      float glow = clamp((t - 480) / 620, 0, 1), white = clamp((t - 1050) / 600, 0, 1);
      r = r + shade; g = g + shade; b = b + shade;
      r += (255 - r) * glow;
      g += (92 + 163 * white - g) * glow;
      b += (28 + 200 * white - b) * glow;
      pixels[i] = 0xff000000u | (uint32_t)clamp(b, 0, 255) << 16 |
                  (uint32_t)clamp(g, 0, 255) << 8 | (uint32_t)clamp(r, 0, 255);
    }
  }
}
