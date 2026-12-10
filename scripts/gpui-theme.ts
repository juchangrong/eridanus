/**
 * Writes the Eridanus theme for GPUI Kit (gpui-component), gpui/themes/eridanus.json,
 * from the tokens in src/index.css, so a GPUI desktop app and an Eridanus
 * console share one palette.
 *
 * - `:root` becomes "Eridanus Light" and `.dark` "Eridanus Dark".
 * - oklch values are converted to sRGB hex, translucent ones to #rrggbbaa.
 * - States Eridanus draws with opacity or color-mix (hover fills, badge tints,
 *   the table row hover) are flattened onto the surface they sit on, so the
 *   file holds the colors a user actually sees.
 * - Every text pair is checked for 4.5:1 and the focus ring for 3:1 after
 *   rounding to 8-bit, the same promise the base makes for the web.
 *
 * `bun scripts/gpui-theme.ts` writes the file; `--check` fails if the file
 * is out of date or a pair falls short, without writing.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const CSS = join(root, "src", "index.css");
export const THEME_FILE = join(root, "gpui", "themes", "eridanus.json");
const SCHEMA =
  "https://github.com/longbridge/gpui-kit/raw/refs/heads/main/.theme-schema.json";

/** Linear-light sRGB with alpha, each channel 0 to 1. */
interface Rgba {
  r: number;
  g: number;
  b: number;
  a: number;
}

/** The custom properties of the first top-level block with this selector. */
function tokens(css: string, selector: string): Map<string, string> {
  const start = css.search(
    new RegExp(`^${selector.replace(".", "\\.")} \\{`, "m"),
  );
  if (start < 0) throw new Error(`index.css has no ${selector} block`);
  const body = css.slice(start, css.indexOf("}", start));
  return new Map(
    [...body.matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [
      m[1]!,
      m[2]!.trim(),
    ]),
  );
}

const toSrgb = (x: number) =>
  x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
const toLinear = (x: number) =>
  x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);

/** oklch(L C H) or oklch(L C H / A), gamut-clipped to sRGB. */
function parseOklch(value: string): Rgba {
  const m = value.match(
    /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*(?:\/\s*([\d.]+)(%?))?\s*\)$/,
  );
  if (!m) throw new Error(`not an oklch color: ${value}`);
  const [L, C, H] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const a = m[4] === undefined ? 1 : Number(m[4]) / (m[5] ? 100 : 1);
  const h = (H * Math.PI) / 180;
  const A = C * Math.cos(h);
  const B = C * Math.sin(h);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const mm = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const clip = (x: number) => Math.min(1, Math.max(0, x));
  return {
    r: clip(4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s),
    g: clip(-1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s),
    b: clip(-0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s),
    a,
  };
}

/** Rounds to what the hex string will hold, so checks see the shipped value. */
function quantize(c: Rgba): Rgba {
  const q = (x: number) => toLinear(Math.round(toSrgb(x) * 255) / 255);
  return { r: q(c.r), g: q(c.g), b: q(c.b), a: Math.round(c.a * 255) / 255 };
}

function hex(c: Rgba): string {
  const byte = (x: number) =>
    Math.round(x * 255)
      .toString(16)
      .padStart(2, "0");
  const rgb = `#${byte(toSrgb(c.r))}${byte(toSrgb(c.g))}${byte(toSrgb(c.b))}`;
  return c.a >= 1 ? rgb : rgb + byte(c.a);
}

/** `top` at `alpha` (times its own) composited over the opaque `under`, as
 * the browser does it: in gamma-encoded sRGB. */
function over(top: Rgba, under: Rgba, alpha = 1): Rgba {
  const a = top.a * alpha;
  const mix = (t: number, u: number) =>
    toLinear(toSrgb(t) * a + toSrgb(u) * (1 - a));
  return {
    r: mix(top.r, under.r),
    g: mix(top.g, under.g),
    b: mix(top.b, under.b),
    a: 1,
  };
}

/** CSS color-mix(in oklch, a, b p) for the neutrals, where hue barely moves:
 * mixed in OKLab, which is the same for near-grey colors. */
function mixOklab(a: Rgba, b: Rgba, p: number): Rgba {
  const lab = (c: Rgba) => {
    const l = Math.cbrt(
      0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b,
    );
    const m = Math.cbrt(
      0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b,
    );
    const s = Math.cbrt(
      0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b,
    );
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ];
  };
  const [L1, A1, B1] = lab(a);
  const [L2, A2, B2] = lab(b);
  const [L, A, B] = [
    L1! + (L2! - L1!) * p,
    A1! + (A2! - A1!) * p,
    B1! + (B2! - B1!) * p,
  ];
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  const clip = (x: number) => Math.min(1, Math.max(0, x));
  return {
    r: clip(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    g: clip(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    b: clip(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
    a: 1,
  };
}

const luminance = (c: Rgba) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
function contrast(a: Rgba, b: Rgba) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

const TRANSPARENT: Rgba = { r: 0, g: 0, b: 0, a: 0 };
const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 };

function theme(vars: Map<string, string>, mode: "light" | "dark") {
  const v = (name: string) => {
    const value = vars.get(name);
    if (!value) throw new Error(`index.css has no --${name} for ${mode}`);
    return quantize(parseOklch(value));
  };
  const dark = mode === "dark";
  const bg = v("background");
  const fg = v("foreground");
  const muted = v("muted");
  const mutedFg = v("muted-foreground");
  const accent = v("accent");
  const primary = v("primary");
  const secondary = v("secondary");
  const border = v("border");
  const sidebar = v("sidebar");
  const status = {
    danger: v("destructive"),
    success: v("success"),
    warning: v("warning"),
    info: v("info"),
  };
  // tone-badge: bg-<tone>/10, dark:bg-<tone>/20.
  const tint = (c: Rgba) => quantize(over(c, bg, dark ? 0.2 : 0.1));
  const flat = (c: Rgba, alpha: number, under = bg) =>
    quantize(over(c, under, alpha));
  // The primary button under the pointer, hover:bg-primary/80, and pressed.
  const hover = (c: Rgba) => flat(c, 0.8);
  const active = (c: Rgba) => flat(c, 0.7);
  // secondary: color-mix(in oklch, var(--secondary), var(--foreground) 5%).
  const secondaryHover = quantize(mixOklab(secondary, fg, 0.05));
  const secondaryActive = quantize(mixOklab(secondary, fg, 0.1));
  const rowHover = flat(muted, 0.5);
  // The schema requires cyan and magenta, which Eridanus has no use for:
  // hues of their own at the info color's lightness, held to the same checks.
  const infoL = vars.get("info")?.match(/oklch\(\s*([\d.]+)/)?.[1];
  const cyan = quantize(
    parseOklch(`oklch(${infoL} ${dark ? 0.11 : 0.09} 215)`),
  );
  const magenta = quantize(
    parseOklch(`oklch(${infoL} ${dark ? 0.15 : 0.2} 330)`),
  );

  const colors: Record<string, Rgba> = {
    background: bg,
    foreground: fg,
    border,
    "input.border": v("input"),
    ring: v("ring"),
    caret: fg,
    "selection.background": flat(status.info, dark ? 0.35 : 0.2),
    overlay: { ...BLACK, a: 0.3 },
    "window.border": border,

    "primary.background": primary,
    "primary.foreground": v("primary-foreground"),
    "primary.hover.background": hover(primary),
    "primary.active.background": active(primary),
    "secondary.background": secondary,
    "secondary.foreground": v("secondary-foreground"),
    "secondary.hover.background": secondaryHover,
    "secondary.active.background": secondaryActive,
    "muted.background": muted,
    "muted.foreground": mutedFg,
    "accent.background": accent,
    "accent.foreground": v("accent-foreground"),

    "popover.background": v("popover"),
    "popover.foreground": v("popover-foreground"),

    "sidebar.background": sidebar,
    "sidebar.foreground": v("sidebar-foreground"),
    "sidebar.border": v("sidebar-border"),
    "sidebar.accent.background": v("sidebar-accent"),
    "sidebar.accent.foreground": v("sidebar-accent-foreground"),
    "sidebar.primary.background": v("sidebar-primary"),
    "sidebar.primary.foreground": v("sidebar-primary-foreground"),
    // The app shell puts the window chrome on the sidebar's ground.
    "title_bar.background": sidebar,
    "title_bar.border": v("sidebar-border"),

    "list.background": bg,
    "list.even.background": bg,
    "list.head.background": bg,
    "list.hover.background": accent,
    "list.active.background": accent,
    "list.active.border": accent,
    "list.highlight.foreground": fg,

    "table.background": bg,
    "table.even.background": bg,
    "table.head.background": bg,
    "table.head.foreground": mutedFg,
    "table.hover.background": rowHover,
    "table.active.background": muted,
    "table.active.border": border,
    "table.row.border": border,
    "table.foot.background": rowHover,
    "table.foot.foreground": fg,

    "tab_bar.background": bg,
    "tab_bar.segmented.background": muted,
    "tab.background": bg,
    "tab.foreground": mutedFg,
    "tab.active.background": bg,
    "tab.active.foreground": fg,

    "accordion.background": bg,
    "accordion.hover.background": rowHover,
    "group_box.background": rowHover,
    "group_box.foreground": fg,
    "group_box.title.foreground": mutedFg,
    "description_list.label.background": rowHover,
    "description_list.label.foreground": mutedFg,

    link: fg,
    "link.hover": fg,
    "link.active": mutedFg,

    "skeleton.background": muted,
    // switch: data-unchecked:bg-input/90, the thumb bg-background.
    "switch.background": flat(v("input"), 0.9),
    "switch.thumb.background": bg,
    "slider.background": primary,
    "slider.thumb.background": bg,
    "progress.bar.background": primary,
    "scrollbar.background": TRANSPARENT,
    "scrollbar.thumb.background": { ...mutedFg, a: 0.4 },
    "scrollbar.thumb.hover.background": { ...mutedFg, a: 0.6 },
    "drag.border": v("ring"),
    "drop_target.background": { ...accent, a: 0.5 },

    "chart.1": v("chart-1"),
    "chart.2": v("chart-2"),
    "chart.3": v("chart-3"),
    "chart.4": v("chart-4"),
    "chart.5": v("chart-5"),
    "chart.bullish": status.success,
    "chart.bearish": status.danger,
    "chart.grid": border,

    "base.red": status.danger,
    "base.red.light": tint(status.danger),
    "base.green": status.success,
    "base.green.light": tint(status.success),
    "base.yellow": status.warning,
    "base.yellow.light": tint(status.warning),
    "base.blue": status.info,
    "base.blue.light": tint(status.info),
    "base.cyan": cyan,
    "base.cyan.light": tint(cyan),
    "base.magenta": magenta,
    "base.magenta.light": tint(magenta),
  };
  // Status fills carry the page color as their text: dark fills with white in
  // the light theme, light fills with the dark ground in the dark one.
  for (const [name, c] of Object.entries(status)) {
    colors[`${name}.background`] = c;
    colors[`${name}.foreground`] = bg;
    // Toward the text color, so the white or dark label keeps its contrast.
    colors[`${name}.hover.background`] = quantize(mixOklab(c, fg, 0.1));
    colors[`${name}.active.background`] = quantize(mixOklab(c, fg, 0.2));
  }

  /** [text, ground, minimum], ground first composited onto the page. */
  const checks: [string, string, number][] = [
    ["foreground", "background", 4.5],
    ["foreground", "muted.background", 4.5],
    ["foreground", "secondary.background", 4.5],
    ["popover.foreground", "popover.background", 4.5],
    ["muted.foreground", "background", 4.5],
    ["muted.foreground", "muted.background", 4.5],
    ["muted.foreground", "popover.background", 4.5],
    ["muted.foreground", "sidebar.background", 4.5],
    ["muted.foreground", "table.hover.background", 4.5],
    ["accent.foreground", "accent.background", 4.5],
    ["primary.foreground", "primary.background", 4.5],
    ["primary.foreground", "primary.hover.background", 4.5],
    ["primary.foreground", "primary.active.background", 4.5],
    ["secondary.foreground", "secondary.background", 4.5],
    ["secondary.foreground", "secondary.hover.background", 4.5],
    ["secondary.foreground", "secondary.active.background", 4.5],
    ["sidebar.foreground", "sidebar.background", 4.5],
    ["sidebar.accent.foreground", "sidebar.accent.background", 4.5],
    ["sidebar.primary.foreground", "sidebar.primary.background", 4.5],
    ["table.head.foreground", "table.head.background", 4.5],
    ["tab.foreground", "tab_bar.background", 4.5],
    ["tab.active.foreground", "tab_bar.segmented.background", 4.5],
    ...(["danger", "success", "warning", "info"] as const).flatMap(
      (name): [string, string, number][] => [
        [`${name}.foreground`, `${name}.background`, 4.5],
        [`${name}.foreground`, `${name}.hover.background`, 4.5],
        [`${name}.foreground`, `${name}.active.background`, 4.5],
        [`${name}.background`, "background", 4.5],
        [`${name}.background`, "table.hover.background", 4.5],
      ],
    ),
    ["base.red", "base.red.light", 4.5],
    ["base.green", "base.green.light", 4.5],
    ["base.yellow", "base.yellow.light", 4.5],
    ["base.blue", "base.blue.light", 4.5],
    ["base.cyan", "base.cyan.light", 4.5],
    ["base.magenta", "base.magenta.light", 4.5],
    ["ring", "background", 3],
  ];
  const failures = checks.flatMap(([text, ground, min]) => {
    const ratio = contrast(colors[text]!, over(colors[ground]!, bg));
    return ratio + 1e-9 < min
      ? [
          `${mode}: ${text} on ${ground} is ${ratio.toFixed(2)}:1, under ${min}:1`,
        ]
      : [];
  });

  const radius = parseFloat(vars.get("radius") ?? "0.5") * 16;
  return {
    failures,
    config: {
      name: `Eridanus ${dark ? "Dark" : "Light"}`,
      mode,
      // Corners: --radius for controls the theme reaches; dialogs and
      // notifications at rounded-[min(var(--radius-4xl),24px)].
      radius: Math.round(radius),
      "radius.lg": Math.round(Math.min(radius * 2.6, 24)),
      colors: Object.fromEntries(
        Object.entries(colors)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([k, c]) => [k, hex(c)]),
      ),
    },
  };
}

export function buildTheme() {
  const css = readFileSync(CSS, "utf8");
  const light = theme(tokens(css, ":root"), "light");
  const dark = theme(tokens(css, ".dark"), "dark");
  const json = `${JSON.stringify(
    {
      $schema: SCHEMA,
      name: "Eridanus",
      author: "Eridanus",
      url: "https://github.com/juchangrong/eridanus",
      themes: [light.config, dark.config],
    },
    null,
    2,
  )}\n`;
  return { json, failures: [...light.failures, ...dark.failures] };
}

if (import.meta.main) {
  const { json, failures } = buildTheme();
  for (const f of failures) console.error(f);
  if (process.argv.includes("--check")) {
    let current = "";
    try {
      current = readFileSync(THEME_FILE, "utf8");
    } catch {
      // Missing counts as out of date.
    }
    if (current !== json) {
      console.error(
        "gpui/themes/eridanus.json is out of date with src/index.css: run bun run gpui:theme",
      );
      process.exit(1);
    }
  } else {
    writeFileSync(THEME_FILE, json);
    console.log(`wrote ${THEME_FILE.slice(root.length + 1)}`);
  }
  if (failures.length) process.exit(1);
}
