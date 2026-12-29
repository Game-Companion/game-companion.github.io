// The ways a game may keep the number it shows.
const WAYS = [
  { name: "u8", size: 1, read: (bytes, at) => bytes[at] },
  { name: "u8, counted from 0", size: 1, read: (bytes, at) => bytes[at] + 1 },
  { name: "u8, decimal digits", size: 1, read: (bytes, at) => digits(bytes[at]) },
  { name: "u8, times 8", size: 1, read: (bytes, at) => bytes[at] / 8 },
  { name: "u16", size: 2, read: (bytes, at, isBig) => (isBig ? bytes[at] * 256 + bytes[at + 1] : bytes[at + 1] * 256 + bytes[at]) },
];

/** 0x25 is 25 for a game that keeps one digit in each half of a byte; -1 when a half is not a digit. */
function digits(byte) {
  const tens = byte >> 4, ones = byte & 15;
  return tens < 10 && ones < 10 ? tens * 10 + ones : -1;
}

/** The address on the console of a place counted from the start of its `areas`, put one after the other. */
function addressOf(areas, place) {
  let rest = place;
  const area = areas.find(({ size }) => {
    if (rest < size) return true;
    rest -= size;
    return false;
  });
  return area.at + rest;
}

/** The places that hold `number` now, among those `kept` by the searches before (null at the first). */
function narrow(kept, bytes, number, isBig) {
  if (kept) return kept.filter(({ at, way }) => way.read(bytes, at, isBig) === number);
  const found = [];
  for (const way of WAYS) {
    for (let at = 0; at + way.size <= bytes.length; at++) {
      if (way.read(bytes, at, isBig) === number) found.push({ at, way });
    }
  }
  return found;
}
