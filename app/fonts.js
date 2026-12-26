import localFont from "next/font/local";

// The same Noto Sans and Barlow Condensed files Google Fonts serves, hosted here
// so we control subset priority. Google declares `latin-ext` after `vietnamese`
// with overlapping ranges, so every ă, đ, ơ or ư downloaded the whole extended
// Latin file (164 KB for Noto Sans) although the Vietnamese file has the glyph.
// One family per subset lets `foundation.css` order them explicitly: extended
// subsets are fetched only for characters no earlier subset covers.
// The `core` files hold the characters the app's own texts use (ASCII, the accented
// vowels Vietnamese shares with Latin-1, ¥ and common punctuation) at the weights
// the styles use. Any other Latin character still loads the complete `latin` file.
// Romanized Japanese (Tōkyō, Jūjō) needs only the ten macron vowels of that file,
// so they are cut out of it as a 3 KB subset of their own.
// Weight 500 is its own family because only a few small labels use it; the 600 and
// 700 headings are on every screen and stay preloaded.
// next/font needs literal options, hence the repetition. Licence: SIL OFL 1.1 (src/fonts/README.md).

const bodyCore = localFont({
  src: "../src/fonts/noto-sans-core.woff2",
  weight: "400 900",
  variable: "--font-body-core",
  display: "swap",
  preload: true,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+20-7E,U+A0,U+A5,U+B0,U+B7,U+C0-C3,U+C8-CA,U+CC-CD,U+D2-D5,U+D7,U+D9-DA,U+DD,U+E0-E3,U+E8-EA,U+EC-ED,U+F2-F5,U+F9-FA,U+FD,U+2013-2014,U+2018-201A,U+201C-201E,U+2022,U+2026" }],
});

const bodyLatin = localFont({
  src: "../src/fonts/noto-sans-latin.woff2",
  weight: "100 900",
  variable: "--font-body-latin",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF,U+131,U+152-153,U+2BB-2BC,U+2C6,U+2DA,U+2DC,U+304,U+308,U+329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD" }],
});

const bodyVietnamese = localFont({
  src: "../src/fonts/noto-sans-vietnamese.woff2",
  weight: "400 900",
  variable: "--font-body-vietnamese",
  display: "swap",
  preload: true,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+102-103,U+110-111,U+128-129,U+168-169,U+1A0-1A1,U+1AF-1B0,U+300-301,U+303-304,U+308-309,U+323,U+329,U+1EA0-1EF9,U+20AB" }],
});

const bodyMacron = localFont({
  src: "../src/fonts/noto-sans-macron.woff2",
  weight: "400 900",
  variable: "--font-body-macron",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+100-101,U+112-113,U+12A-12B,U+14C-14D,U+16A-16B" }],
});

const bodyLatinExt = localFont({
  src: "../src/fonts/noto-sans-latin-ext.woff2",
  weight: "100 900",
  variable: "--font-body-latin-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+100-2BA,U+2BD-2C5,U+2C7-2CC,U+2CE-2D7,U+2DD-2FF,U+304,U+308,U+329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF" }],
});

const bodyCyrillic = localFont({
  src: "../src/fonts/noto-sans-cyrillic.woff2",
  weight: "100 900",
  variable: "--font-body-cyrillic",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+301,U+400-45F,U+490-491,U+4B0-4B1,U+2116" }],
});

const bodyCyrillicExt = localFont({
  src: "../src/fonts/noto-sans-cyrillic-ext.woff2",
  weight: "100 900",
  variable: "--font-body-cyrillic-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+460-52F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F" }],
});

const bodyGreek = localFont({
  src: "../src/fonts/noto-sans-greek.woff2",
  weight: "100 900",
  variable: "--font-body-greek",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+370-377,U+37A-37F,U+384-38A,U+38C,U+38E-3A1,U+3A3-3FF" }],
});

const bodyGreekExt = localFont({
  src: "../src/fonts/noto-sans-greek-ext.woff2",
  weight: "100 900",
  variable: "--font-body-greek-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+1F00-1FFF" }],
});

const bodyDevanagari = localFont({
  src: "../src/fonts/noto-sans-devanagari.woff2",
  weight: "100 900",
  variable: "--font-body-devanagari",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+900-97F,U+1CD0-1CF4,U+1CF7-1CF9,U+200C-200D,U+20A8,U+20B9,U+20F0,U+25CC,U+A830-A839,U+A8E0-A8FF,U+11B00-11B0A" }],
});

const displayCore = localFont({
  src: [
    { path: "../src/fonts/barlow-condensed-600-core.woff2", weight: "600" },
    { path: "../src/fonts/barlow-condensed-700-core.woff2", weight: "700" },
  ],
  variable: "--font-display-core",
  display: "swap",
  preload: true,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+20-7E,U+A0,U+A5,U+B0,U+B7,U+C0-C3,U+C8-CA,U+CC-CD,U+D2-D5,U+D7,U+D9-DA,U+DD,U+E0-E3,U+E8-EA,U+EC-ED,U+F2-F5,U+F9-FA,U+FD,U+2013-2014,U+2018-201A,U+201C-201E,U+2022,U+2026" }],
});

const displayLatin = localFont({
  src: [
    { path: "../src/fonts/barlow-condensed-600-latin.woff2", weight: "600" },
    { path: "../src/fonts/barlow-condensed-700-latin.woff2", weight: "700" },
  ],
  variable: "--font-display-latin",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF,U+131,U+152-153,U+2BB-2BC,U+2C6,U+2DA,U+2DC,U+304,U+308,U+329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD" }],
});

const displayMediumCore = localFont({
  src: "../src/fonts/barlow-condensed-500-core.woff2",
  weight: "500",
  variable: "--font-display-medium-core",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+20-7E,U+A0,U+A5,U+B0,U+B7,U+C0-C3,U+C8-CA,U+CC-CD,U+D2-D5,U+D7,U+D9-DA,U+DD,U+E0-E3,U+E8-EA,U+EC-ED,U+F2-F5,U+F9-FA,U+FD,U+2013-2014,U+2018-201A,U+201C-201E,U+2022,U+2026" }],
});

const displayMediumLatin = localFont({
  src: "../src/fonts/barlow-condensed-500-latin.woff2",
  weight: "500",
  variable: "--font-display-medium-latin",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF,U+131,U+152-153,U+2BB-2BC,U+2C6,U+2DA,U+2DC,U+304,U+308,U+329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD" }],
});

const displayVietnamese = localFont({
  src: [
    { path: "../src/fonts/barlow-condensed-600-vietnamese.woff2", weight: "600" },
    { path: "../src/fonts/barlow-condensed-700-vietnamese.woff2", weight: "700" },
  ],
  variable: "--font-display-vietnamese",
  display: "swap",
  preload: true,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+102-103,U+110-111,U+128-129,U+168-169,U+1A0-1A1,U+1AF-1B0,U+300-301,U+303-304,U+308-309,U+323,U+329,U+1EA0-1EF9,U+20AB" }],
});

const displayMediumVietnamese = localFont({
  src: "../src/fonts/barlow-condensed-500-vietnamese.woff2",
  weight: "500",
  variable: "--font-display-medium-vietnamese",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+102-103,U+110-111,U+128-129,U+168-169,U+1A0-1A1,U+1AF-1B0,U+300-301,U+303-304,U+308-309,U+323,U+329,U+1EA0-1EF9,U+20AB" }],
});

const displayMacron = localFont({
  src: [
    { path: "../src/fonts/barlow-condensed-600-macron.woff2", weight: "600" },
    { path: "../src/fonts/barlow-condensed-700-macron.woff2", weight: "700" },
  ],
  variable: "--font-display-macron",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+100-101,U+112-113,U+12A-12B,U+14C-14D,U+16A-16B" }],
});

const displayLatinExt = localFont({
  src: [
    { path: "../src/fonts/barlow-condensed-600-latin-ext.woff2", weight: "600" },
    { path: "../src/fonts/barlow-condensed-700-latin-ext.woff2", weight: "700" },
  ],
  variable: "--font-display-latin-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+100-2BA,U+2BD-2C5,U+2C7-2CC,U+2CE-2D7,U+2DD-2FF,U+304,U+308,U+329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF" }],
});

const displayMediumMacron = localFont({
  src: "../src/fonts/barlow-condensed-500-macron.woff2",
  weight: "500",
  variable: "--font-display-medium-macron",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+100-101,U+112-113,U+12A-12B,U+14C-14D,U+16A-16B" }],
});

const displayMediumLatinExt = localFont({
  src: "../src/fonts/barlow-condensed-500-latin-ext.woff2",
  weight: "500",
  variable: "--font-display-medium-latin-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+100-2BA,U+2BD-2C5,U+2C7-2CC,U+2CE-2D7,U+2DD-2FF,U+304,U+308,U+329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF" }],
});

export const fontVariables = [
  bodyCore,
  bodyLatin,
  bodyVietnamese,
  bodyMacron,
  bodyLatinExt,
  bodyCyrillic,
  bodyCyrillicExt,
  bodyGreek,
  bodyGreekExt,
  bodyDevanagari,
  displayCore,
  displayLatin,
  displayVietnamese,
  displayMacron,
  displayLatinExt,
  displayMediumCore,
  displayMediumLatin,
  displayMediumVietnamese,
  displayMediumMacron,
  displayMediumLatinExt,
].map((font) => font.variable).join(" ");
