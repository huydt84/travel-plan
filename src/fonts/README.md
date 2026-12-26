# Fonts

The files Google Fonts serves for Noto Sans (variable) and Barlow Condensed (500, 600, 700), one per subset, used by `app/fonts.js`.

- Noto Sans: Copyright 2022 The Noto Project Authors (https://github.com/notofonts/latin-greek-cyrillic)
- Barlow Condensed: Copyright 2017 The Barlow Project Authors (https://github.com/jpt/barlow)

Both are licensed under the SIL Open Font License 1.1: https://openfontlicense.org

Three groups of files are cut from Google's with fontTools, dropping hinting and layout features the styles do not use:

- `*-core`: the characters the app's own texts use, from `latin`. Other Latin characters load the complete `latin` file.
- `*-vietnamese`: Google's Vietnamese subset.
- `*-macron`: the long vowels of romanized Japanese, from `latin-ext`.

The Noto Sans files among them are limited to weights 400–900 first; the styles use nothing lighter.

```sh
fonttools varLib.instancer noto-sans-latin.woff2 wght=400:900 -o noto-sans-400-900.ttf
pyftsubset noto-sans-400-900.ttf --unicodes="$RANGE" --layout-features=ccmp,kern,mark,mkmk,locl,liga,calt,tnum,pnum,lnum \
  --name-IDs='*' --notdef-outline --no-hinting --flavor=woff2 --output-file=noto-sans-core.woff2
```

`$RANGE` is the matching `unicode-range` in `app/fonts.js`.
