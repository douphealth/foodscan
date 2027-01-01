/* The countries whose foods we keep in small files of our own (assets/choices-r…/<country>/, assets/search-r…/<country>.json), and what is known about each. One table, read by the choices,
 * the search, the best of a kind and the rule for "easy to find", so a new country is one line here and one run of tools/build-choices.mjs.
 *   home    barcodes given out in the country (GS1 prefixes)
 *   floor   look-ups that count as "known here", a barcode of the country counted five times (fs-findable). Made by tools/build-choices.mjs from the country's own file: two countries cannot be compared
 *   thin    fewer than 1500 foods to choose from (114): when such a file has nothing better, the live comparison is asked too
 * Greece has a catalogue, a search and a book of prices of its own; its floor is not used. Every other country of the world works too: with the live search and the live comparison. */
export const LANDS = {
  greece: { home: /^52[01]/, floor: 0 },
  'united-states': { home: /^(?:0[013]|0[6-9]|1[0-3])/, floor: 25 },
  'united-kingdom': { home: /^50/, floor: 40 },
  germany: { home: /^4[0-4]/, floor: 60 },
  france: { home: /^3[0-7]/, floor: 200 },
  spain: { home: /^84/, floor: 40 },
  italy: { home: /^8[0-3]/, floor: 30 },
  netherlands: { home: /^87/, floor: 10 },
  belgium: { home: /^54/, floor: 10 },
  switzerland: { home: /^76/, floor: 10 },
  austria: { home: /^9[01]/, floor: 10 },
  ireland: { home: /^(?:539|50)/, floor: 10 },
  canada: { home: /^(?:0[013]|0[6-9]|1[0-3]|75[45])/, floor: 10 },
  australia: { home: /^9[34]/, floor: 10 },
  'new-zealand': { home: /^9[34]/, floor: 10 },
  poland: { home: /^590/, floor: 10 },
  portugal: { home: /^560/, floor: 10 },
  brazil: { home: /^(?:789|790)/, floor: 10 },
  mexico: { home: /^750/, floor: 10 },
  norway: { home: /^70/, floor: 10 },
  sweden: { home: /^73/, floor: 10 },
  denmark: { home: /^57/, floor: 10 },
  finland: { home: /^64/, floor: 10 },
  'czech-republic': { home: /^859/, floor: 10 },
  romania: { home: /^594/, floor: 10 },
  hungary: { home: /^599/, floor: 10 },
  croatia: { home: /^385/, floor: 10 },
  india: { home: /^890/, floor: 10 },
  cyprus: { home: /^529/, floor: 10, thin: true },
  slovakia: { home: /^858/, floor: 10, thin: true },
  slovenia: { home: /^383/, floor: 10, thin: true },
  bulgaria: { home: /^380/, floor: 10 },
  serbia: { home: /^860/, floor: 10, thin: true },
  lithuania: { home: /^477/, floor: 10, thin: true },
  latvia: { home: /^475/, floor: 10, thin: true },
  estonia: { home: /^474/, floor: 10, thin: true },
  luxembourg: { home: /^54/, floor: 10 },
  turkey: { home: /^86[89]/, floor: 10, thin: true },
  ukraine: { home: /^482/, floor: 10, thin: true }
};
export const MARKETS = Object.keys(LANDS);
