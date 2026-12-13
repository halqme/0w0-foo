import { bars, Chart } from "@hinotejs/chart";
import { Code } from "@hinotejs/code";
import { Qr } from "@hinotejs/qr";
import {
  Center,
  Column,
  Hinote,
  type LayoutProps,
  Link,
  Morph,
  Progress,
  Row,
  Script,
  States,
  Step,
} from "@hinotejs/core";

import { codeTheme } from "../../src/plugins/highlight.ts";
import { theme } from "../theme.ts";
import { fetchBenchmark } from "./benchmark.ts";
import reactions from "./components/reactions.client.tsx";
import requestLog from "./components/request-log.client.tsx";
import style from "./style.css" with { type: "text" };

const repository = "https://github.com/halqme/hinote";

const Brand = () => (
  <Morph name="brand">
    <p class="brand" aria-label="hinote">
      <span>hi</span>
      <span>no</span>
      <span>te</span>
    </p>
  </Morph>
);

// Every slide but the cover and the end: the title is the claim, the brand
// stays in the corner, and a bar at the bottom shows how far the talk is.
const Content = ({ children, slide }: LayoutProps) => (
  <Column gap={5} class="content">
    <header class="content-head">
      <h2>{slide.title}</h2>
      <Brand />
    </header>
    {children}
    <Progress slide={slide} class="progress" />
  </Column>
);

const app = new Hinote({
  document: {
    title: "なんと、Honoでつくるプレゼンテーション",
    lang: "ja",
    aspect: "16:9",
    pageNumber: true,
    trailingSlash: true,
  },
  theme,
  transition: {
    name: "slide",
    duration: 450,
    easing: "cubic-bezier(.2,.8,.2,1)",
  },
  css: style,
}).layout("default", Content);

app.slide(
  {
    title: "なんと、Honoでつくるプレゼンテーション",
    layout: false,
    class: "cover",
    pageNumber: false,
    transition: { name: "zoom", duration: 600 },
    notes:
      "Hono Advent Calendar 2026 の14日目。\n\nこのスライド自体が @hinotejs/core で書かれていて、0w0.fooに静的サイトとして置いてある。`→` で進む。",
  },
  <Center gap={4}>
    <p class="eyebrow">Hono Advent Calendar 2026 · 14日目</p>
    <Brand />
    <h1>なんと、Honoでつくるプレゼンテーション</h1>
    <p class="lead">
      <a href="/blog/hono-as-slide" target="_blank">
        本編
      </a>
    </p>
  </Center>,
);

app.slide(
  {
    title: "HTMLのスライドには、発表に使う道具が足りない",
    notes:
      "LLMが1枚のHTMLとしてスライドを直接出せるようになった。\n\nでも実際にプレゼンをするのは人。発表者ビューやレーザーポインタ、複数ウィンドウの同期といった発表道具まで毎回安定して付いてくるとは限らない。",
  },
  <Row gap={5} align="center" class="grow">
    <div class="file">
      <p class="file-name">slides.html</p>
      <p class="file-body">&lt;section&gt;…&lt;/section&gt; × 20</p>
    </div>
    <ul class="missing">
      <Step as="li" effect="left">
        スライドノートと発表者ビュー
      </Step>
      <Step as="li" effect="left">
        レーザーポインタ
      </Step>
      <Step as="li" effect="left">
        複数ウィンドウの同期
      </Step>
      <Step as="li" effect="left">
        ベタ書きの1枚HTMLより直しやすい形
      </Step>
    </ul>
  </Row>,
);

app.slide(
  {
    title: "スライドを関数にすると、デッキはHonoアプリになる",
    notes:
      "各スライドをJSXの関数にして、デッキ全体をHonoのSSRアプリとして扱う。`Hinote` は `Hono` を継承したクラスで、`app.slide()` を呼ぶたびにルートが生える。別ファイルへの分割・合成やasyncコンポーネントもそのまま書ける。",
  },
  <Row gap={5} align="start" class="grow">
    <Code
      lang="tsx"
      theme={codeTheme}
      class="code"
      highlight={["all", "3", "5-6"]}
    >{`
      import { Hinote } from "hinote";

      const app = new Hinote();

      app.slide({ title: "表紙" }, <h1>なんと、Honoで</h1>);
      app.slide({ title: "本題" }, <Body />);

      export default app;
    `}</Code>
    <Column gap={3} class="aside">
      <Step at={1} effect="up" class="callout">
        <code>class Hinote extends Hono</code>
      </Step>
      <Step at={2} effect="up" as="ul" class="routes">
        <li>
          <code>GET /1</code> 表紙
        </li>
        <li>
          <code>GET /2</code> 本題
        </li>
        <li>
          <code>GET /presenter/1</code> 発表者ビュー
        </li>
      </Step>
    </Column>
  </Row>,
);

app.slide(
  {
    title: "スライドをめくるたびに、ルートへリクエストが飛ぶ",
    notes:
      "右のログは、このページで実際に飛んだリクエスト。前後のスライドは先読みされるので、めくる前に並ぶこともある。\n\n戻ってからもう一度めくると、行が増えるのが見える。",
  },
  <Row gap={5} align="start" class="grow">
    <Column gap={3} class="aside">
      <p>
        次のスライドは、そのルートを <code>fetch</code> して差し替えます。
      </p>
      <p class="muted">
        右は、このページで実際に飛んだリクエストです。前後のスライドは先読みされます。
      </p>
    </Column>
    <div class="request-log" aria-live="polite" />
    <Script module={requestLog} />
  </Row>,
);

app.slide(
  {
    title: "ウィンドウ間の同期は、streamSSEとPOSTで書ける",
    notes:
      "スライドがHonoサーバーとして動いているからこそ、厄介な複数ウィンドウ同期も `hono/streaming` の `streamSSE` と普通のPOSTで書ける。POSTは `bodyLimit` と `validator` を通してからプロセス内のMapハブに流す。",
  },
  <Row gap={5} align="start" class="grow">
    <Code
      lang="ts"
      theme={codeTheme}
      class="code"
      highlight={["all", "1-7", "9-14"]}
    >{`
      this.get("/_hinote/events", disableSSG(), (c) =>
        streamSSE(c, async (stream) => {
          const disconnect = syncHub().connect(channel, id, (message) =>
            stream.writeSSE({ data: JSON.stringify(message) }),
          );
          stream.onAbort(disconnect);
        }));

      this.post("/_hinote/sync",
        bodyLimit({ maxSize: MAX_MESSAGE_BYTES }),
        validator("json", (body, c) =>
          isSyncPost(body) ? body : c.body(null, 400)),
        (c) => syncHub().broadcast(/* … */),
      );
    `}</Code>
    <Column gap={3} class="aside">
      <Step at={1} effect="up" as="p">
        受信は <code>hono/streaming</code> の <code>streamSSE</code>
      </Step>
      <Step at={2} effect="up" as="p">
        送信はPOSTを <code>bodyLimit</code> と <code>validator</code> に通すだけ
      </Step>
      <p class="muted small">0.8.1 の実装から抜粋</p>
    </Column>
  </Row>,
);

const Node = (props: { name?: string; label: string; detail?: string }) => {
  const box = (
    <div class="node">
      <span class="node-label">{props.label}</span>
      {props.detail ? <code class="node-detail">{props.detail}</code> : null}
    </div>
  );
  return props.name ? <Morph name={props.name}>{box}</Morph> : box;
};
const Arrow = () => <span class="arrow" aria-hidden="true" />;

app.slide(
  {
    title: "静的に書き出すと、同期はBroadcastChannelに切り替わる",
    notes:
      "サーバーを立てずに配りたいときは `hono/ssg` の `toSSG` で静的書き出しできる。SSGのときは `isSSGContext(c)` が真になるので、サーバーのいらない `BroadcastChannel` に切り替える。\n\n同じルート定義のまま、サーバーと静的サイトで同期方式が変わる。",
  },
  <Column gap={5} class="grow">
    <div class="scenes">
      <States>
        <Column gap={3}>
          <p class="scene">
            <code>hinote dev</code>：サーバーが中継する
          </p>
          <div class="flow">
            <Node name="presenter" label="発表者ビュー" />
            <Arrow />
            <Node label="POST" detail="/_hinote/sync" />
            <Arrow />
            <Node name="hub" label="Hono" detail="syncHub" />
            <Arrow />
            <Node label="SSE" detail="/_hinote/events" />
            <Arrow />
            <Node name="audience" label="観客のページ" />
          </div>
        </Column>
        <Column gap={3}>
          <p class="scene">
            <code>hinote build</code>：ブラウザのタブ同士で直接つながる
          </p>
          <div class="flow">
            <Node name="presenter" label="発表者ビュー" />
            <Arrow />
            <Node name="hub" label="BroadcastChannel" />
            <Arrow />
            <Node name="audience" label="観客のページ" />
          </div>
        </Column>
      </States>
    </div>
    <Code lang="ts" theme={codeTheme} class="code">{`
      const sync = c.var.sync
        ? isSSGContext(c) ? "broadcast" : "server"
        : this.live ? "reload" : undefined;
    `}</Code>
  </Column>,
);

app.slide(
  {
    id: "reactions",
    title: "このページも静的サイトだけど、タブ同士はつながっている",
    notes:
      "0w0.fooのこのデッキは `hinote build --presenter`（または `HINOTE_PRESENTER=1 hinote build`）で書き出しているので、同じブラウザのタブ同士が `BroadcastChannel` で同期する。\n\nボタンは `hinote.send()` を呼ぶだけ。HTML全体をハイドレートせず、`hono/jsx/dom` とHono 5の `signal` で必要な要素へ後からマウントしている。",
  },
  <Row gap={5} align="start" class="grow">
    <Column gap={3} class="aside">
      <p>
        このスライドを
        <Link to="reactions" target="_blank">
          別のタブ
        </Link>
        でも開いて、ボタンを押してみてください。
      </p>
      <p class="muted">
        押したリアクションは、開いているすべてのタブに飛びます。
      </p>
    </Column>
    <div class="reactions" />
    <Script module={reactions} />
  </Row>,
);

app.slide(
  {
    title: "前にミドルウェアを置けば、スライドにペイウォールが置ける",
    notes:
      "スライドをめくるたびにそのルートへリクエストが飛ぶので、デッキの前に置いたHonoのミドルウェアが1枚ごとに走る。\n\nCookieがないと2枚目以降を見せないペイウォールや、認証、アクセスログ、時間での公開制御もそのまま書ける。",
  },
  <Row gap={5} align="start" class="grow">
    <Code lang="ts" theme={codeTheme} class="code" highlight={["all", "1-4"]}>{`
      app.use("/:slide{[0-9]+}", async (c, next) => {
        if (Number(c.req.param("slide")) < 2 || getCookie(c, TICKET) === "1")
          return next();
        return c.html(paywall, 402);
      });

      app.route("/", deck);
    `}</Code>
    <States>
      <Morph name="paywall">
        <div class="window">
          <p class="window-bar">/1</p>
          <p class="window-body">1枚目は誰でも見られる</p>
        </div>
      </Morph>
      <Morph name="paywall">
        <div class="window is-locked">
          <p class="window-bar">/2 · 402 Payment Required</p>
          <p class="window-body">The rest stays on the server</p>
        </div>
      </Morph>
    </States>
  </Row>,
);

const benchmark = await fetchBenchmark();
const packages = benchmark.tools;
const [hinoteRow] = packages;
const slidevRow = packages.at(-1)!;
const packageChart = (count: number) =>
  bars(packages.slice(0, count), {
    x: "tool",
    y: "packages",
    domain: [
      0,
      Math.ceil(Math.max(...packages.map((row) => row.packages)) / 100) * 100,
    ],
    yLabel: "インストールされるパッケージ数",
  });

app.slide(
  {
    title: `インストールされるのは${hinoteRow.packages}パッケージ。Slidevの${Math.round(slidevRow.packages / hinoteRow.packages / 10) * 10}分の1`,
    notes: `コードや数式などの表現部品は別パッケージに分け、コア自体は \`@hinotejs/core\` だけで既存Honoアプリへ組み込める軽さを保っている。\n\nBunで空のキャッシュからインストールしたときのパッケージ数（${benchmark.measuredOn}計測、hinoteは${hinoteRow.version}）。ビルドは ${packages.map((row) => `${row.tool} ${row.buildSeconds}秒`).join("、")}。`,
  },
  <Column gap={3} class="grow">
    <Chart
      label="ツールごとのインストールされるパッケージ数"
      steps={[1, 2, 4].map(packageChart)}
      height={600}
    />
    <p class="muted small">
      Bunで空のキャッシュからインストール · {benchmark.measuredOn} 計測 ·
      halqme.github.io/hinote
    </p>
  </Column>,
);

app.slide(
  {
    title: "次のLTは、Honoで書いてみてください",
    layout: false,
    class: "closing",
    pageNumber: false,
    transition: { name: "zoom", duration: 600 },
    notes:
      "発表者ツールから静的書き出し・アクセス制御・クライアントUIまで大半をHonoの機能に任せられた。BunでもNodeでも動く。リポジトリはQRコードから。",
  },
  <Row gap={8} align="center" justify="center" class="grow">
    <Column gap={4}>
      <Brand />
      <h2>次のLTは、Honoで書いてみてください</h2>
      <Code lang="sh" theme={codeTheme} class="code">{`
        bunx hinote init my-talk
        cd my-talk
        bunx hinote dev
      `}</Code>
    </Column>
    <Column gap={2} align="center">
      <Qr value={repository} size="320px" />
      <p class="muted small">github.com/halqme/hinote</p>
    </Column>
  </Row>,
);

export default app;
