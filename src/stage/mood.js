/** Which place and which time of day the scene shows, and the light that goes with it. Pure data. */

/** The player moves to a new place as they level up. */
export const PLACES = [{ min: 1, id: 'camp' }, { min: 5, id: 'village' }, { min: 10, id: 'forest' }, { min: 20, id: 'fortress' }];
export const placeOf = (level) => PLACES.filter((p) => level >= p.min).pop()?.id || PLACES[0].id;

export const timeOf = (hour) => (hour < 5 || hour >= 19 ? 'night' : hour < 10 ? 'dawn' : hour < 16 ? 'day' : 'dusk');

export const MOODS = {
  night: {
    sky: ['#090c24', '#1b2258', '#3d3a79', '#8a5f8c'], stars: 520, cloud: '155,140,205', orb: 'moon', orbAt: [5.5, 4.45],
    far: ['#2b2d66', '#5d5a9c'], near: ['#1a2149', '#3c4579'], fog: 0x232a5c,
    hemi: [0x7686d8, 0x1c1620, 1.35], sun: [0x93a7ff, 1.35, 9, 14, -4], fill: [0x6a74c0, 0.5],
    fire: 38, lamp: 1, glow: 1, halo: 1, shaft: [0x8ea2ff, 0.08], fireflies: 34, motes: 80,
    exposure: 1.12, shade: [0.9, 0.97, 1.17], light: [1.09, 1.0, 0.9], bloom: 1, threshold: 0.75, vignette: 0.52,
  },
  dawn: {
    sky: ['#32396f', '#7d6ba6', '#e69aa0', '#ffd0a0'], stars: 70, cloud: '255,200,205', orb: 'sun', orbAt: [-6.5, 3.9],
    far: ['#6c5c8e', '#d99aa6'], near: ['#3d3f66', '#8f7090'], fog: 0x9a7494,
    hemi: [0xd8c4ff, 0x4a3438, 1.7], sun: [0xffbe94, 2.1, -12, 9, 3], fill: [0x8a90d0, 0.7],
    fire: 20, lamp: 0.45, glow: 0.55, halo: 0.6, shaft: [0xffc4a0, 0.07], fireflies: 0, motes: 60,
    exposure: 1.0, shade: [0.95, 0.96, 1.1], light: [1.08, 1.0, 0.93], bloom: 0.75, threshold: 0.95, vignette: 0.66,
  },
  day: {
    sky: ['#3f7fd6', '#6fa9ea', '#a8d2f4', '#e2f1f8'], stars: 0, cloud: '255,255,255', orb: 'sun', orbAt: [5.8, 4.6],
    far: ['#7d9ccc', '#b4cce8'], near: ['#4f7898', '#84aab6'], fog: 0x9fc2e2,
    hemi: [0xd6ebff, 0x6a5a44, 1.9], sun: [0xfff0d2, 2.7, 7, 13, 6], fill: [0xaac4ee, 0.55],
    fire: 8, lamp: 0, glow: 0.22, halo: 0.22, shaft: [0xfff2cc, 0.05], fireflies: 0, motes: 46,
    exposure: 0.92, shade: [0.96, 0.99, 1.06], light: [1.05, 1.01, 0.95], bloom: 0.45, threshold: 1.25, vignette: 0.76,
  },
  dusk: {
    sky: ['#2c2160', '#74397c', '#d3606a', '#ffb066'], stars: 90, cloud: '255,150,130', orb: 'sun', orbAt: [4.6, 3.7],
    far: ['#5a2f66', '#c8667a'], near: ['#32224f', '#7c4670'], fog: 0x6e3a68,
    hemi: [0xffae90, 0x30202e, 1.55], sun: [0xff9456, 2.3, 12, 7, -3], fill: [0x7a62b0, 0.65],
    fire: 28, lamp: 0.8, glow: 0.7, halo: 0.75, shaft: [0xffa46a, 0.08], fireflies: 16, motes: 60,
    exposure: 1.05, shade: [0.97, 0.93, 1.12], light: [1.12, 0.98, 0.88], bloom: 0.85, threshold: 0.85, vignette: 0.58,
  },
};
