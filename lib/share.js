// What WhatsApp asks of a page before it shows a link with its title and its picture, as Meta documents it:
// https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/
export const SHARE = { tagsWithinBytes: 300_000, imageBytes: 600_000, imageWidth: 300, imageRatio: 4 };
export const SHARE_TAGS = ["og:title", "og:description", "og:url", "og:image"];

// SVG, AVIF and HEIC are pictures too, but imageSize() does not read them.
const OTHER_PICTURE = /^[^]{4}ftyp(avi[fs]|hei[cfmsx]|hev[cx]|mif1|msf1)|^BM[^]{4}\0{4}|<svg[\s>]/i;
const KB = (n) => `${Math.ceil(n / 1000)} KB`;
export const isAbsolute = (address) => /^https?:\/\/[^\s/]/i.test(address ?? "") && URL.canParse(address);

// `share` is the part of parsePage() that holds the four tags: { content, inHead, endsAt, asName } or null.
export function checkShare(share) {
  const out = [];
  for (const tag of SHARE_TAGS) {
    const t = share[tag];
    if (!t) { out.push({ rule: tag, message: `missing <meta property="${tag}">` }); continue; }
    if (t.asName) out.push({ rule: tag, message: `written as name="${tag}": it must be property="${tag}"` });
    if (!t.content) out.push({ rule: tag, message: "it is there, but empty" });
    if (!t.inHead) out.push({ rule: tag, message: "it is outside <head>" });
    if (t.endsAt > SHARE.tagsWithinBytes) out.push({ rule: tag, message: `it comes ${KB(t.endsAt)} into the page: WhatsApp reads the first ${KB(SHARE.tagsWithinBytes)}` });
  }
  for (const tag of ["og:url", "og:image"]) {
    const address = share[tag]?.content;
    if (address && !isAbsolute(address)) out.push({ rule: tag, message: `"${address.slice(0, 80)}" is not a whole address, such as https://example.com/page` });
  }
  return out;
}

// A download or a copy that stopped half way: the file does not have the end that its format asks for.
function isCut(b) {
  const text = new TextDecoder("latin1").decode(b);
  if (text.startsWith("PNG", 1)) return !text.includes("IEND");
  if (text.startsWith("RIFF")) return new DataView(b.buffer, b.byteOffset).getUint32(4, true) + 8 > b.length;
  if (b[0] !== 0xff) return false;
  // JPEG: a scan, and its end mark after it. The segments before the scan are skipped whole: a camera puts a small JPEG inside one.
  let i = 2;
  while (b[i] === 0xff && b[i + 1] !== 0xda) i += b[i + 1] === 0xff ? 1 : 2 + (b[i + 2] << 8 | b[i + 3]);
  return !text.includes("\xff\xd9", i);
}

// The problems of a picture file, and whether its width and height could be read. Takes a Uint8Array.
export function checkImage(file) {
  const bytes = file.length, { width, height } = imageSize(file) ?? {};
  const out = [];
  const bad = (message) => out.push({ rule: "og:image", message });
  if (bytes >= SHARE.imageBytes) bad(`the picture weighs ${KB(bytes)}: it must be under ${KB(SHARE.imageBytes)}`);
  if (width && width < SHARE.imageWidth) bad(`the picture is ${width} pixels wide: it needs ${SHARE.imageWidth} or more`);
  if (width && width / height > SHARE.imageRatio) bad(`the picture is ${width} by ${height}: it can be at most ${SHARE.imageRatio} times as wide as it is high`);
  const measured = Boolean(width && height);
  if (!bytes) bad("the picture is an empty file");
  else if (measured ? isCut(file) : !OTHER_PICTURE.test(new TextDecoder("latin1").decode(file.subarray(0, 1024)))) bad("the file is not a picture, or it is cut short");
  return { problems: out, measured };
}

// Width and height from the first bytes of a PNG, GIF, WebP or JPEG; null for anything else. Takes a Uint8Array.
export function imageSize(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const text = (from, to) => String.fromCharCode(...b.subarray(from, to));
  try {
    if (text(1, 4) === "PNG") return { width: v.getUint32(16), height: v.getUint32(20) };
    if (text(0, 4) === "GIF8") return { width: v.getUint16(6, true), height: v.getUint16(8, true) };
    if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") {
      const kind = text(12, 16);
      if (kind === "VP8X") return { width: 1 + (v.getUint32(24, true) & 0xffffff), height: 1 + (v.getUint32(26, true) >>> 8) };
      if (kind === "VP8L") { const n = v.getUint32(21, true); return { width: 1 + (n & 0x3fff), height: 1 + ((n >>> 14) & 0x3fff) }; }
      if (kind === "VP8 ") return { width: v.getUint16(26, true) & 0x3fff, height: v.getUint16(28, true) & 0x3fff };
    }
    if (v.getUint16(0) === 0xffd8) {
      for (let i = 2; ;) {
        if (b[i] !== 0xff) return null;
        const marker = b[i + 1];
        if (marker === 0xff) { i++; continue; } // fill bytes before a marker
        // SOF0 to SOF15 hold the size; C4, C8 and CC are other things
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { width: v.getUint16(i + 7), height: v.getUint16(i + 5) };
        i += 2 + v.getUint16(i + 2);
      }
    }
  } catch (e) { if (!(e instanceof RangeError)) throw e; } // a file cut short
  return null;
}
