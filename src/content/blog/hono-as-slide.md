---
title: なんと、Honoでつくるプレゼンテーション
emoji: 📽️
type: tech
topics:
  - hono
  - presentation
published: true
published_at: 2026-12-14
---

このエントリは [Hono Advent Calendar 2026](https://qiita.com/advent-calendar/2026/hono) 14日目の記事です。

スライド作成、流行ってますね。

@[tweet](https://x.com/__cp20__/status/2126968499117641902)

LLMのおかげでものすごくわくわくするスライドが簡単に作れるようになりました。

ちょっと前まではMarpだったりSlidevだったり、Markdownベースのスライド作成フレームワークが多かったですが、最近はもうHTMLをそのまま吐き出させるのが一般的になりました。ClaudeのArtifactなんかもスライド一枚一枚はただのHTMLです。
引用したしーぴーさんのスライドもHTMLですね。

これは明らかにLLMがその程度のHTML生成でミスすることが減ったと言うことでしょう。喜ばしいことです。
一方で、LLMはそれでもいいかもしれませんが、プレゼンをするのはLLMじゃなくて人です。ポンだしHTMLにはスライドに必要なものが揃っていても、プレゼンに必要なものが常に含まれるとは限りません。
たとえばスライドノートやレーザポインタみたいなちょっとした発表者ツールはあってほしいです。それに、ちょっとスライド修正したいな、みたいなときにビライチのHTMLから修正する気になれないです。

じゃあ自分で作ればいいんですよね。今の時代。
ここでオレオレスライドジェネレーターに求める要件を考えてみましょう。

- スライドが編集しやすい
- AIネイティブな表現力
- 簡単な発表者ツールがある
  - レーザーポインタとか
  - 複数のウィンドウで表示しているスライドが同期していると良い

最後のが厄介ですね。なかなかいまのスライドフレームワークにはないですし面倒くさそうだけどあったら絶対嬉しい。~~じゃあパワポでいいやん。~~

前2つは何かイケそうな気がします。ずばりJSXです。
各スライドが関数になればいいんです！HTMLレベルの表現力とスライドごとのメリハリがユーザにもLLMにも分かりやすく扱える気がします。人の手でJSXでスライドとか書ける気がしませんが、LLMなら全く問題ないでしょう。

JSXの配信と言えばやはりHono。`hono/jsx` でスライドが描けたらめっちゃ楽しそう！
それで`hono/jsx`が使えるなら例の厄介な問題も解決できる気がします。要はスライドをただのSSRアプリとしてみてみようというわけです。

というわけで作ってみました。 Hono製スライドフレームワーク、Hinoteです。

この記事の要点も、Hinoteでスライドにしました。

@[slides](/slides/hono-as-slide/ "なんと、Honoでつくるプレゼンテーション")

```tsx
import { Hinote } from "hinote";

import { Brand } from "../parts.tsx";

const app = new Hinote();

app.slide(
  {
    title: "Slides you write as Hono JSX",
    class: "cover",
    transition: "none",
    notes: "A deck is a TypeScript file, and the page is plain HTML.",
  },
  <div class="cover-body">
    <p class="dateline">A showcase deck · Hono JSX · Bun and Node</p>
    <Brand />
    <p class="cover-line">
      Slides you write as <em>Hono JSX</em>, rendered on the server and
      presented in the browser.
    </p>
  </div>,
);

export default app;
```

もうほぼHonoです。
hinote cli はrolldownを内包し、 hinote dev deck.tsx でのスライドの立ち上げ、プレゼンタービューの表示などをサポートしますが、実際には bun runなどの他のバンドラ経由でもスライドの立ち上げは可能ですし、静的なスライドのみの公開を目的とするならば @hinotejs/core のみを依存として自前のバンドラを利用して自身のHonoアプリに `app.route("/", deck);` の形で登録して公開することも可能です。そのくらい単なるHonoの拡張でしかありません。Honoすげえ。

https://github.com/halqme/hinote

> [!DETAILS] バージョンについて……
> この記事は、発表者ビュー（`presenter` / `HINOTE_PRESENTER`）とページ同期（`sync` / `HINOTE_SYNC`）が分かれた hinote に合わせています（npm の `0.8.1` 直後の main）。`@hinotejs/core` などへのパッケージ分割は 0.6.0 で公開されています。

以下、Hinoteの中身をざっと紹介しつつ、Honoのどこがすごいのかを語っていきます。

## 本当にただのHonoアプリ

ガチです。Hinoteクラスは以下のようになっています。

```ts
export class Hinote<E extends HinoteEnv = {}> extends Hono<E> {
  readonly kind = "deck";
  // ...
}
```

`Hinote` は `Hono` を継承したクラスです。`app.slide()` を呼ぶたびに、そのスライドのルートが生えていきます。

- `/1`, `/2`, `/3`, … がスライド
- `/presenter/1`, `/presenter/2`, … が発表者ビュー
- `/` と `/presenter` は1枚目

各ルートはそのスライド1枚分のHTMLだけを返します。
ブラウザ側で次のスライドに進むと、ランタイムが次のスライドのルートを `fetch` して、View Transitionで差し替えます。

`app.slide()` には別の `Hinote` を丸ごと渡すこともできます。

```tsx
const app = new Hinote({
  document: { title: "hinote showcase", lang: "en", pageNumber: true },
  theme,
  css: style,
});
app.slide(cover);
app.slide(contents);
// ...

export default app;
```

`cover` や `code` はそれぞれ別ファイルで `new Hinote({ section: "Code" })` したデッキです。
セクションごとにファイルを分けて、最後に親で並べるだけ。これ、`app.route()` でサブアプリを生やすのとほぼ同じ感覚です。

CSS Cascade Layerのおかげで、テーマやトランジション、CSSもネストしたデッキ単位で設定でき、スライドごとのカスタマイズが効くようにできています。

スライドの本体は `hono/jsx` のJSXそのものなので、asyncな関数も書けます。
ファイルを読んだり、APIを叩いたりした結果をそのままスライドにできます。

## 例の厄介な要件も、Honoでいける

さて、最初に「厄介」と言っていた、複数ウィンドウの同期です。
発表者ビューでスライドを送ったら観客側も進んでほしいし、レーザーポインタも映ってほしい。

普通に考えればBroadcast Channel APIで同じブラウザ内で動かすか、WebSocketとかかなと思ったんですが、もっとHonoらしくできました。

```ts
this.get("/_hinote/events", disableSSG(), (c) => {
  if (!c.var.sync && !this.live) return c.notFound();
  const id = c.req.query("id") ?? crypto.randomUUID();
  const channel = c.req.query("channel") ?? "";
  return streamSSE(c, async (stream) => {
    const disconnect = syncHub().connect(channel, id, (message) => {
      void stream.writeSSE({ data: JSON.stringify(message) });
    });
    stream.onAbort(disconnect);
    // ...
  });
});

this.post(
  "/_hinote/sync",
  (c, next) => (c.var.sync ? next() : c.notFound()),
  bodyLimit({ maxSize: MAX_MESSAGE_BYTES, onError: (c) => c.body(null, 413) }),
  validator("json", (body: unknown, c) =>
    isSyncPost(body) ? body : c.body(null, 400),
  ),
  (c) => {
    const { channel, from, message } = c.req.valid("json");
    syncHub().broadcast(channel, message, from);
    return c.body(null, 204);
  },
);
```

受信は `hono/streaming` の `streamSSE`、送信は普通のPOST。
POSTのほうは `hono/body-limit` でサイズを絞って、`hono/validator` で形をチェックしてからハブに流しています。
ハブ自体はプロセス内のMapで、ページを接続順に覚えておいて送り主以外に配るだけです。

発表者ビュー（ノートや `/presenter`）とページ同士の追従は別スイッチです。前者は `presenter()` / `HINOTE_PRESENTER=1`、後者は `sync()` / `HINOTE_SYNC=1` で、ルートはそれぞれ `c.var.presenter` と `c.var.sync` を見ます。ホスト側でノートだけ認証の後ろ、聴衆は追従だけ、といった組み合わせが取れます。

ページ側は `EventSource` で購読して、操作したら `fetch` でPOSTするだけ。これでスライドの位置、ステップ、レーザーポインタが全部のウィンドウで揃います。
`hinote dev` は localhost では両方を立てるので、`/presenter` にタイマー、時計、次のスライドのプレビュー、スライドノート、レーザーポインタが並んだ発表者ビューが出ます。欲しかったやつです。

ちなみにハブは `globalThis` に置いてあります。`bun --hot` や `hinote dev` でデッキが評価し直されても、開いているページに「リロードして」と伝えられるようにするためです。デッキを保存したら開いているスライドが勝手に更新されます。

## 静的なスライドとしても出力したい！

静的サイトとして書き出す `hinote build` の中身はこうです。

```ts
const app = new Hono();
app.route("/", deck);
const result = await toSSG(app, { mkdir, writeFile }, { dir: outDir });
```

デッキがHonoアプリなので、`hono/ssg` をつかえば全ルートを叩いて `1.html`, `2.html`, … を書き出してくれます。`document: { trailingSlash: true }` にすると、ルートが `/2/` になるので `2/index.html` で書き出されます。ファイルの形を決めているのも `hono/ssg` です。
SSEのルートみたいにSSR特有のものはもちろん `disableSSG()` で除外しています。この作法も完全にHonoのままです。

さらに、ハンドラの中で `isSSGContext(c)` を見て、SSGで書き出されるときは同期の方式を `BroadcastChannel` に切り替えています。静的ホストにはSSEを担ってくれるサーバーがいないので、同じブラウザのウィンドウ同士で直接やり取りしてもらえばいいですね。

```ts
const sync: Sync | undefined = c.var.sync
  ? isSSGContext(c)
    ? "broadcast"
    : "server"
  : this.live
    ? "reload"
    : undefined;
```

同じルート定義から、サーバーで動かすときと静的に書き出すときで振る舞いを変えられる。
発表者ビューのページは `hinote build --presenter`（または `HINOTE_PRESENTER=1 hinote build`）のときだけ作られます。静的ホストには SSE の相手がいないので、その書き出しでは追従も一緒にオンになり、同じブラウザのタブ同士が `BroadcastChannel` で同期します。上のスライドもこうして書き出しています。

![ピクチャーインピクチャーで開いたスライドと記事に埋め込んだスライドが、同じ7枚目を表示している。片方で押したリアクションの炎の絵文字が、両方のウィンドウに飛んでいる。](./assets/60EC59D5-61C3-4FDB-8E48-099A3F5FF2FA.png)

ほかにも `hinote build --single` で全スライド入りのHTML1枚にもできます。

## スライドごとにミドルウェアが効く

ここが個人的に一番おもしろいところです。

スライドをめくるたびにそのスライドのルートへリクエストが飛ぶので、デッキの前に置いたHonoのミドルウェアが1枚ごとに走ります。
リポジトリの `examples/paywall` は、Cookieがないと2枚目以降を見せないデモです。

```ts
import { Hono } from "hono";
import { getCookie } from "hono/cookie";
import { html } from "hono/html";

import deck from "./deck.tsx";

const app = new Hono();

app.use("/:slide{[0-9]+}", async (c, next) => {
  if (Number(c.req.param("slide")) < 2 || getCookie(c, TICKET) === "1")
    return next();
  return c.html(
    html`<!doctype html>
      <title>The rest stays on the server</title>
      <h1>The rest stays on the server</h1>
      <p><a href="/unlock">Unlock this demo</a></p>`,
    402,
  );
});

app.route("/", deck);
```

画期的ですね。スライドにペイウォールを置ける時代です。
アクセスログを取る、認証をかける、特定のスライドだけ時間で公開する、みたいなこともできそうです。

## LLMに書かせる前提のつくり

最初の要件の「AIネイティブな表現力」について。

スライドが関数なので、LLMはReactのコンポーネントを書くのと同じ感覚でスライドを書けます。とはいえLLMも書き間違えるので、エラーには「どう直せばいいか」まで書くようにしました。

```ts
throw new HinoteError(".slide() got options and no body.", {
  code: "slide-shape",
  hint: 'Put the body after the options: app.slide({ title: "Results" }, <h1>Results</h1>).',
});
```

オプション名をtypoしたときは、近い名前をdid you meanで出します。
`hinote check` を走らせると、全スライドの問題がエラーコードとヒント付きで並びます。エージェントはそれを読んで自分で直してくれます。

使い方のガイドもパッケージに同梱していて、`hinote skills get core` で出せます。エージェントに「まずこれ読んで」と渡しておけばOKです。

## コンポーネント

コード、数式、図、チャート、アイコン、QRコードは別パッケージに分けてあります。これらは
ぶっちゃけただのHonoアプリなのでセルフで依存を追加すれば良いんですが、あれば便利だと思うので作っています。

- `@hinotejs/code`：シンタックスハイライト。ステップごとに行を強調できる
- `@hinotejs/katex`：LaTeXをMathMLに
- `@hinotejs/d2`、`@hinotejs/mermaid`：図をSVGに
- `@hinotejs/chart`：TanStack Chartsのチャートをステップごとに描く
- `@hinotejs/icon`：Iconifyのアイコン
- `@hinotejs/qr`：QRコード

```tsx
import { Math } from "@hinotejs/katex";

app.slide(<Math tex="\int_{-\infty}^{\infty} e^{-x^2}\,dx = \sqrt{\pi}" />);
```

中身はだいたい、スライドのレンダリング中にSVGやHTMLを作って、`hono/html` の `raw` で埋め込むだけのコンポーネントです。

## ハイドレーション

ブラウザで動かしたいものは `*.client.tsx` にクライアントモジュールとして書いて、スライドに `<Script module={...} />` で載せます。

```tsx
// components/poll.client.tsx
/** @jsxImportSource hono/jsx/dom */
import { clientModule, renderInto } from "hinote";
import { signal } from "hono/jsx/signal";

export default clientModule(import.meta.url, (hinote) => {
  const votes = signal(0);
  hinote.on("poll:vote", () => {
    votes.value++;
  });

  const Poll = () => (
    <button onClick={() => hinote.send("poll:vote")}>Vote ({votes})</button>
  );
  hinote.mount(".poll", (slot) => renderInto(<Poll />, slot));
});
```

厳密にはサーバーで描いたHTMLをハイドレートするのではなく、スライドの中の要素に後からマウントする形です。
サーバーはこのモジュールを読み込んでURLを知るだけで、`setup` はそのモジュールを使う最初のスライドが表示されたときに、ページ内で1回だけ走ります。バンドルはCLIがRolldownでやってくれます。

こっちは `hono/jsx/dom` で書けます。状態は `hono/jsx/signal` のsignalに置けば、変わったところだけ描き直されます。サーバーもブラウザもHonoのJSXで書けるのはガチで嬉しいですね。

## おわりに

スライドの1枚1枚がHonoのルートで、デッキがHonoのアプリ。そう割り切ったら、発表者ツールも静的書き出しもスライドごとのアクセス制御も、Honoの機能でほとんど書けました。
自分で書いたのは、スライドを並べてルートを生やす部分と、ブラウザでスライドをめくる部分くらいです。Honoすげえ。

BunでもNodeでも試せます。

```sh
bunx hinote init my-talk
cd my-talk
bunx hinote dev
```

Slidev、Marp、hono-decksとのインストールやビルド時間の比較は[ベンチマークのレポート](https://halqme.github.io/hinote/)に置いています。

ぜひ次のLTはHonoで作ってみてください。
