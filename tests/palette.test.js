import { graphite, light } from "../src/palette";
function luminance(hex) {
  return [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
    const c = parseInt(hex.slice(i * 2 + 1, i * 2 + 3), 16) / 255;
    return (
      sum + weight * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
    );
  }, 0);
}
test.each([
  ["grafito", graphite],
  ["clara", light],
])("contraste de %s", (_, p) => {
  const pairs = [
    ...["canvas", "surface"].flatMap((bg) =>
      ["ink", "muted", "highlight", "error"].map((fg) => [fg, bg, 4.5]),
    ),
    ["avatarInk", "avatar", 4.5],
    ["avatarInk", "avatarAlt", 4.5],
    ["onPrimary", "primary", 4.5],
    ["onDisabled", "disabled", 4.5],
    ...["canvas", "surface"].flatMap((bg) =>
      ["focus", "line", "primary"].map((fg) => [fg, bg, 3]),
    ),
  ];
  for (const [fg, bg, min] of pairs) {
    const [lo, hi] = [luminance(p[fg]), luminance(p[bg])].sort((a, b) => a - b);
    expect((hi + 0.05) / (lo + 0.05)).toBeGreaterThanOrEqual(min);
  }
});
