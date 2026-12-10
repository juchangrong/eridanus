import { useLocale } from "@/components/eridanus/locale-provider";
import { Badge } from "@/components/ui/badge";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import theme from "../../../gpui/themes/eridanus.json";
import { describe, type DocEntry, groupTitle, REPOSITORY } from "../catalog";
import { CodeBlock } from "../components/code-block";
import { InlineCode, Prose } from "../components/prose";
import { TableOfContents, type TocItem } from "../components/toc";
import { useT } from "../i18n";
import { docHref } from "../router";
import { H2, HEADING, Pager } from "./doc-page";

const FILE = "gpui/themes/eridanus.json";
const RAW = `https://raw.githubusercontent.com/${REPOSITORY}/main/${FILE}`;

const DOWNLOAD = `mkdir -p themes
curl -fsSL -o themes/eridanus.json ${RAW}`;

// The loader from GPUI Kit's Theme docs, with the Eridanus theme's name.
const LOAD = `use std::path::PathBuf;
use gpui_kit::{App, SharedString};
use gpui_kit::component::{Theme, ThemeRegistry};

pub fn init(cx: &mut App) {
    // "Eridanus Light" or "Eridanus Dark".
    let theme_name = SharedString::from("Eridanus Light");
    if let Err(err) = ThemeRegistry::watch_dir(PathBuf::from("./themes"), cx, move |cx| {
        if let Some(theme) = ThemeRegistry::global(cx)
            .themes()
            .get(&theme_name)
            .cloned()
        {
            Theme::update(cx, |current| current.apply_config(&theme));
        }
    }) {
        tracing::error!("Failed to watch themes directory: {}", err);
    }
}`;

/** The tokens worth seeing side by side; the file holds all of GPUI's. */
const SWATCHES = [
  "background",
  "foreground",
  "muted.background",
  "muted.foreground",
  "border",
  "primary.background",
  "primary.foreground",
  "secondary.background",
  "accent.background",
  "sidebar.background",
  "danger.background",
  "success.background",
  "warning.background",
  "info.background",
  "ring",
] as const;

type Colors = Record<string, string>;
const [light, dark] = theme.themes as { name: string; colors: Colors }[];

function Swatch({ color }: { color: string }) {
  return (
    <span className="flex items-center gap-2">
      <span
        aria-hidden
        className="size-5 shrink-0 rounded-full border"
        style={{ backgroundColor: color }}
      />
      <span className="font-mono text-xs">{color}</span>
    </span>
  );
}

export function GpuiThemePage({ entry }: { entry: DocEntry }) {
  const locale = useLocale();
  const zh = locale === "zh-CN";
  const t = useT();
  const description = describe(entry, locale);
  const toc: TocItem[] = [
    { id: "palette", title: t("色板", "Palette"), depth: 2 },
    { id: "installation", title: t("安装", "Installation"), depth: 2 },
    { id: "coverage", title: t("覆盖范围", "What it covers"), depth: 2 },
    { id: "updating", title: t("更新", "Updating"), depth: 2 },
  ];

  return (
    <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_13rem]">
      <article className="flex min-w-0 flex-col gap-10 pb-16">
        <header className="flex flex-col gap-3">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink href={docHref()}>
                  {t("文档", "Docs")}
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>{groupTitle(entry.group, locale)}</BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>{entry.title}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <div className="flex flex-wrap items-center gap-3">
            <h1 id="page-title" tabIndex={-1} className={`${HEADING} text-3xl`}>
              {entry.title}
            </h1>
            <Badge variant="outline" className="font-mono">
              {entry.type}
            </Badge>
          </div>
          <p
            lang={description.lang}
            className="m-0 max-w-2xl text-base text-pretty text-muted-foreground"
          >
            <Prose text={description.text} />
          </p>
        </header>

        <section aria-labelledby="palette" className="flex flex-col gap-5">
          <H2 id="palette">{t("色板", "Palette")}</H2>
          <p className="m-0 max-w-2xl text-sm text-pretty text-muted-foreground">
            {zh ? (
              <>文件里有 GPUI Kit 的全部 112 个颜色键；这里列出主要的几个。</>
            ) : (
              <>
                The file sets all 112 of GPUI Kit's color keys; the main ones
                are listed here.
              </>
            )}
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("键", "Key")}</TableHead>
                <TableHead>{light?.name}</TableHead>
                <TableHead>{dark?.name}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {SWATCHES.map((key) => (
                <TableRow key={key}>
                  <TableCell className="font-mono text-xs">{key}</TableCell>
                  <TableCell>
                    <Swatch color={light?.colors[key] ?? ""} />
                  </TableCell>
                  <TableCell>
                    <Swatch color={dark?.colors[key] ?? ""} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>

        <section aria-labelledby="installation" className="flex flex-col gap-5">
          <H2 id="installation">{t("安装", "Installation")}</H2>
          <p className="m-0 max-w-2xl text-sm text-pretty text-muted-foreground">
            {zh ? (
              <>
                主题不经过 shadcn CLI。在 GPUI 应用的根目录下载文件到{" "}
                <InlineCode>themes/</InlineCode>：
              </>
            ) : (
              <>
                The theme does not go through the shadcn CLI. In the GPUI app's
                root, download the file into <InlineCode>themes/</InlineCode>:
              </>
            )}
          </p>
          <CodeBlock code={DOWNLOAD} />
          <p className="m-0 max-w-2xl text-sm text-pretty text-muted-foreground">
            {zh ? (
              <>
                然后用 <InlineCode>ThemeRegistry</InlineCode>{" "}
                加载目录，按名称应用主题。要固定版本，把地址里的{" "}
                <InlineCode>main</InlineCode> 换成发布标签。
              </>
            ) : (
              <>
                Then load the folder with <InlineCode>ThemeRegistry</InlineCode>{" "}
                and apply the theme by name. To pin a version, put a release tag
                in place of <InlineCode>main</InlineCode> in the address.
              </>
            )}
          </p>
          <CodeBlock code={LOAD} title="src/theme.rs" />
        </section>

        <section aria-labelledby="coverage" className="flex flex-col gap-5">
          <H2 id="coverage">{t("覆盖范围", "What it covers")}</H2>
          {zh ? (
            <ul className="m-0 flex max-w-2xl flex-col gap-2 ps-5 text-sm text-pretty">
              <li>
                颜色、状态色（<InlineCode>danger</InlineCode> 对应{" "}
                <InlineCode>destructive</InlineCode>）、侧栏、图表和圆角：
                <InlineCode>radius</InlineCode> 取{" "}
                <InlineCode>--radius</InlineCode>，
                <InlineCode>radius.lg</InlineCode>{" "}
                取对话框的圆角。网页上用透明度或混色画的状态（悬停、徽标底色、表格行悬停）已在文件里换算成实色。
              </li>
              <li>
                每一对文字和底色都检查到 4.5:1，焦点环对背景 3:1，与 base
                在网页上的承诺相同。
              </li>
              <li>
                字号和字体不设：GPUI 的 <InlineCode>font.size</InlineCode>{" "}
                是窗口的 rem，设成 13
                会把间距和控件一起缩小；界面文字本来就用系统字体。
              </li>
              <li>
                主题带不过去的是组件行为：控件是胶囊形（GPUI 中用{" "}
                <InlineCode>rounded_full</InlineCode>）、28px
                工具栏控件、状态不只靠颜色、徽标是浅底色字而不是实心块。这些在你的
                GPUI 组件里照{" "}
                <a
                  href={docHref("ui-guidelines")}
                  className="underline underline-offset-4"
                >
                  Eridanus UI guidelines
                </a>{" "}
                去做。
              </li>
            </ul>
          ) : (
            <ul className="m-0 flex max-w-2xl flex-col gap-2 ps-5 text-sm text-pretty">
              <li>
                Colors, status colors (<InlineCode>danger</InlineCode> is{" "}
                <InlineCode>destructive</InlineCode>), the sidebar, charts and
                corners: <InlineCode>radius</InlineCode> is{" "}
                <InlineCode>--radius</InlineCode> and{" "}
                <InlineCode>radius.lg</InlineCode> the dialogs' corner. States
                the web draws with opacity or color-mix (hover, badge tints, the
                table row hover) are flattened to solid colors in the file.
              </li>
              <li>
                Every text and ground pair is checked to 4.5:1 and the focus
                ring to 3:1 on the background, the promise the base makes on the
                web.
              </li>
              <li>
                No font size or family: GPUI's{" "}
                <InlineCode>font.size</InlineCode> is the window's rem, so 13
                would shrink spacing and controls with it, and interface text
                already uses the system font.
              </li>
              <li>
                What a theme cannot carry is component behaviour: pill controls
                (<InlineCode>rounded_full</InlineCode> in GPUI), 28px toolbar
                controls, status that never relies on color alone, badges as
                tinted text rather than solid blocks. Build those into your GPUI
                components following the{" "}
                <a
                  href={docHref("ui-guidelines")}
                  className="underline underline-offset-4"
                >
                  Eridanus UI guidelines
                </a>
                .
              </li>
            </ul>
          )}
        </section>

        <section aria-labelledby="updating" className="flex flex-col gap-5">
          <H2 id="updating">{t("更新", "Updating")}</H2>
          <p className="m-0 max-w-2xl text-sm text-pretty text-muted-foreground">
            {zh ? (
              <>
                文件由 <InlineCode>bun run gpui:theme</InlineCode> 从{" "}
                <InlineCode>src/index.css</InlineCode> 生成，
                <InlineCode>bun check</InlineCode>{" "}
                会在两者不一致或对比度不达标时失败。不要手改
                JSON，改令牌后重新生成。
              </>
            ) : (
              <>
                <InlineCode>bun run gpui:theme</InlineCode> generates the file
                from <InlineCode>src/index.css</InlineCode>, and{" "}
                <InlineCode>bun check</InlineCode> fails when the two disagree
                or a pair falls short. Change the tokens and regenerate rather
                than editing the JSON.
              </>
            )}
          </p>
        </section>

        <Pager entry={entry} />
      </article>
      <aside className="sticky top-24 hidden max-h-[calc(100svh-7rem)] self-start overflow-y-auto xl:block">
        <TableOfContents items={toc} />
      </aside>
    </div>
  );
}
