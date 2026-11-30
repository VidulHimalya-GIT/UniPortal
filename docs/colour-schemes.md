# Colour schemes

Every colour in UniPortal reads from the variables in the `:root` block at the top of `src/app/globals.css`. To switch scheme, replace the first block of variables (canvas to on-accent) with one below. The status colours (danger, success, warn, info) stay the same in every scheme so "Cancelled", "Pinned" and sync results keep their meaning.

The shipped IIT scheme uses IIT red as its accent, the one exception to keeping red off the accent. It works because every status also carries a word ("Cancelled", "failed", "delete") and cancelled classes are struck through, so no status depends on colour alone. The other schemes below avoid red and amber accents. Each one also needs the shell variables (`--night` to `--gold`) from the IIT block; keep those as they are.

Each scheme was rendered on the sign-in, dashboard and timetable pages and passed the same axe WCAG 2.1 A/AA rules CI runs. Minimum ratios: body and muted text 5.6:1 or better on every background, white on the accent 5.3:1 or better, input borders 3:1 or better.

## IIT (shipped): IIT red on cool paper, with the old intranet's near-black sidebar.

```css
:root {
  --canvas: #f4f5f6;
  --surface: #ffffff;
  --sunken: #eceef0;
  --ink: #202226;
  --ink-soft: #3a3d42;
  --muted: #5b6068;
  --line: #e4e5e8;
  --line-strong: #878c94;
  --accent: #c41230;
  --accent-hover: #a30f27;
  --accent-soft: #fff0f2;
  --on-accent: #ffffff;
}
```

## Harbour: navy on cool grey. Formal and calm, the safest fit for a university.

```css
:root {
  --canvas: #f4f6f9;
  --surface: #ffffff;
  --sunken: #e9edf3;
  --ink: #142033;
  --ink-soft: #2e3b4f;
  --muted: #4f5d72;
  --line: #d5dce6;
  --line-strong: #8794a8;
  --accent: #1f3a68;
  --accent-hover: #2c4f8a;
  --accent-soft: #e6ecf6;
  --on-accent: #ffffff;
}
```

## Library: bottle green on warm paper. Reads like a printed handbook; softest on the eyes for long reading.

```css
:root {
  --canvas: #f6f4ef;
  --surface: #fffdf9;
  --sunken: #ece8df;
  --ink: #1d1c19;
  --ink-soft: #3a3833;
  --muted: #5e5a52;
  --line: #ddd8cc;
  --line-strong: #8f897c;
  --accent: #1d5a45;
  --accent-hover: #26735a;
  --accent-soft: #e3efe9;
  --on-accent: #ffffff;
}
```

## Lagoon: deep teal on cool grey-green. Fresh without being playful.

```css
:root {
  --canvas: #f2f6f6;
  --surface: #ffffff;
  --sunken: #e4eded;
  --ink: #132426;
  --ink-soft: #2b3d40;
  --muted: #4c6064;
  --line: #d0dcdd;
  --line-strong: #7c9194;
  --accent: #0d5c63;
  --accent-hover: #127780;
  --accent-soft: #e0f0f1;
  --on-accent: #ffffff;
}
```

## Graphite: cobalt on neutral grey. The most neutral; lets content and status colours carry the page.

```css
:root {
  --canvas: #f5f5f4;
  --surface: #ffffff;
  --sunken: #e9e9e7;
  --ink: #18181b;
  --ink-soft: #333338;
  --muted: #57575e;
  --line: #dcdcda;
  --line-strong: #8c8c90;
  --accent: #2647a8;
  --accent-hover: #3459c4;
  --accent-soft: #e8edfb;
  --on-accent: #ffffff;
}
```

