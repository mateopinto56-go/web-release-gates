// What the pages with a box to paste HTML have in common.
// The first click or tab into the box selects the example, so what you paste takes its place.
export function selectExample(box) {
  for (const event of ["focus", "click"]) box.addEventListener(event, () => { if (box.value === box.defaultValue) box.select(); }, { once: true });
}
// An address or a text without tags is not a page, and the rules would give it an answer all the same.
export const hasTags = (text) => /<[a-z!]/i.test(text);
