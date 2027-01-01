/* These images describe generic foods only. Barcode records always go through photo(). */
import { c as html, b as raw } from './chunk-4O7IN74N-v119.js';
import { food } from './fs-art-v119.mjs';

export const KINDS = ['bread', 'milk', 'yogurt', 'cereal', 'cheese', 'pasta'];
const photos = new Set([...KINDS, 'apple', 'banana', 'tomato', 'lettuce', 'orange', 'lentils', 'egg',
  'carrot', 'seabass', 'chicken', 'walnuts', 'oats', 'avocado', 'strawberry']);

export function grocery(id, size = 56) {
  const name = id === 'wholebread' ? 'bread' : id;
  return photos.has(name) ? html`<img class="grocery" src="/assets/market-v1/${name}.webp" width="${size}" height="${size}" decoding="async" loading="lazy" fetchpriority="low" alt="">` : raw(food(id, size));
}
