/*
 * Qué cifra dice cada grabación y en qué segundo termina de decirla, medido con reconocimiento de voz (en las más ruidosas, con las pausas: ±1 s).
 * [segundo, qué comparar con la nave: a altura, b bajada, d avance, v velocidad total, q combustible]
 */
export const SAID = {
  t2m20: [6, 'a'], h40000: [4.7, 'a'], h33500: [3.4, 'a'], h27000: [2, 'a'], v1200: [1.7, 'v'], h16300: [6.2, 'a'], h13500: [4.4, 'a'], v760: [3.4, 'v'], h9200: [3.8, 'a'],
  p64: [1.4, 'b'], h5200: [5.7, 'a'], go: [4, 'a'], h3000: [2.4, 'a'], h2000: [0.8, 'a'], h1600: [1.5, 'a'], h1400: [1, 'a'], h700: [0.95, 'ab'], h600: [0.8, 'ab'], h540: [1.1, 'ab'],
  h400: [1.1, 'ab'], h350: [0.9, 'ab'], h300: [1.1, 'abd'], h250: [4, 'abd'], h200: [4.3, 'dab'], h160: [0.9, 'abd'], h100: [0.9, 'abd'], h75: [0.9, 'abd'], polvo: [0.7, 'ab'], h30: [0.5, 'ab'], derecha: [0.6, 'd'], cantidad: [0.7, 'q'],
};
