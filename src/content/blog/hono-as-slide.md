---
title: なんと、Honoでつくるプレゼンテーション
emoji: 📽️
type: tech
topics:
  - hono
  - typescript
  - presentation
published: true
published_at: 2026-12-14
---

このエントリは [Hono Advent Calendar 2026](https://qiita.com/advent-calendar/2026/hono) 14日目の記事です。
昨日はts-76さんの[Honoで作ったドキュメント系OSS](https://tslab.app/posts/hono-advent-docs-oss)でした。なんとスライド系エントリが二連発（重ねちゃってすみません）。

スライド作成、流行ってますね。とくにしーぴーさんのこのスライドはとても話題になっていました。

@[tweet](https://x.com/__cp20__/status/2126968499117641902)

LLMのおかげで1枚のHTMLとしてスライドを直接生成できるようになりました。ちょっと前まではMarpやSlidevのようなMarkdownベースのフレームワークが主流でしたが、最近はHTMLをそのまま吐き出させるやり方が増えたと思います。それだけLLMがHTML生成でミスしなくなったのは喜ばしいことです。ただ、スライドを作るのはLLMでも、実際にプレゼンをするのは人です。HTMLにスライドの見た目が揃っていても、本番で使う発表者ツールまで毎回安定して付いてくるとは限りませんし、そこにわざわざこだわりたいかといえば、そんなはずはありません。

じゃあ自分で作ればいいんですよね、今の時代。オレオレスライドジェネレーターに求める要件を整理すると、発表道具を自前で押さえつつHTML並みの表現力を保つ形になります。

- LLMが扱いやすい、HTML並みの自由な表現力
- ちゃんとした発表者ツールがある
  - スライドノートやレーザーポインタ
  - 発表者画面と投影画面など、複数のウィンドウでスライドが同期している
- ベタ書きの1枚HTMLよりは直しやすい

特に厄介なのが、発表者ツールの「複数ウィンドウの同期」です。いまのスライドフレームワークでも意外と揃っておらず、作るのも面倒そうですが、発表の現場には絶対ほしい機能です。~~じゃあパワポでいいやん。~~

マークダウンで生成する方法でも良いかもしれませんが、巨人が多すぎます。そこで発想を変えて、各スライドをJSXの関数にし、スライド全体（デッキ）をHonoのSSRアプリとして扱えば、これらの要件をひとつの仕組みで解決できそうな気がしました。HTMLレベルの表現力を保ちつつスライドごとに区切って扱えるので、LLMにも人にも見通しがよくなります。**人の手でJSXのスライドを書く気にはなれませんが、LLMならまったく問題ありません。**
そしてJSXをそのままHonoで動かしてしまえば、厄介に見えた複数ウィンドウの同期もサーバー経由で素直に実装できるはずです。

というわけで作ってみました。Hono製スライドフレームワーク、**Hinote** です。この記事の要点も、Hinote自身でスライドにしています。

@[slides](/slides/hono-as-slide/ "なんと、Honoでつくるプレゼンテーション")

コードはもう、ほぼHonoです。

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

https://github.com/halqme/hinote

hono-decksと同じくHonoでスライドを配りますが、デッキとHonoアプリの関係が違います。hono-decksでは、MDXで書いた複数のデッキを既存のHonoアプリに載せて配ります。Hinoteでは、デッキ自体がHonoアプリで、スライド1枚が1つのルートになります。そのため、ルーティングやミドルウェア、SSGといったHonoの機能がそのままスライド単位で効きます。

ここから先は、スライド1枚ごとにルートを生やす土台から、発表者ツールの同期・静的書き出し・アクセス制御・クライアントUIまでをHono本来の機能でどう実現したか、さらにLLM向けの設計やパッケージ構成を紹介していきます。

## スライド1枚ごとにルートを生やす

`Hinote` は `Hono` を継承したクラスになっており、`app.slide()` を呼ぶたびに各スライドと発表者ビューのルートが生えていきます。

```ts
export class Hinote<E extends HinoteEnv = {}> extends Hono<E> {
  readonly kind = "deck";
  // ...
}
```

生成されるルートは以下の通りです。

- `/1`, `/2`, `/3`, … がスライド本体
- `/presenter/1`, `/presenter/2`, … が発表者ビュー
- `/` と `/presenter` は1枚目

各ルートは対応するスライドのHTMLを返します。ブラウザ側で次のスライドへ進むと、ランタイムがそのスライドのルートを `fetch` し、View Transitionで画面を差し替えます。

デッキ自体がHonoアプリで中身が `hono/jsx` なので、別ファイルへの分割・合成からスタイル管理、非同期データ取得まで通常のWebアプリと同じ流儀で書けます。たとえば `app.slide()` には別の `Hinote` インスタンスを丸ごと渡せます。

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

`cover` や `contents` はそれぞれ別ファイルで `new Hinote({ section: "Contents" })` のように作ったデッキです。セクションごとにファイルを分けて親で並べるだけなので、`app.route()` でサブアプリを生やすのとほぼ同じ感覚で扱えます。CSS Cascade Layerを使っているため、テーマやトランジション、CSSもネストしたデッキ単位で上書きできます。さらにスライド本体は `hono/jsx` そのものなので、asyncな関数を書いてファイルを読んだりAPIを叩いたりした結果をそのままスライドに埋め込めます。

## 複数ウィンドウの同期

最初に厄介だと言っていた複数ウィンドウ間の同期も、スライドがHonoサーバーとして動いているので、SSEとPOSTというシンプルな組み合わせで実装できました。発表者ビューでスライドをめくったら観客側も進んでほしいし、レーザーポインタも映ってほしいところです。最初はBroadcast Channel APIやWebSocketを考えましたが、Honoらしく書ける形に落ち着きました。

受信は `hono/streaming` の `streamSSE`、送信は `bodyLimit` と `validator` を通した普通のPOSTです。裏側のハブはプロセス内の `Map` で、接続中のページを覚えて送り主以外に配るだけです。

ページ側は `EventSource` で購読し、操作が起きたら `fetch` でPOSTするだけで、スライドの位置や段階表示（ステップ）、レーザーポインタがすべてのウィンドウで揃います。ハブは `globalThis` に置いているため、`bun --hot` や `hinote dev` でのホットリロード時も接続を保ったまま開発できます。

ただしハブがプロセス内にあるので、この同期はCloudflare Workersでは動きません。そのうち抽象化してDurable Objectsなどに載せられるようにするかもしれませんが、いまWorkersで配るなら、次のように静的に書き出してAssetsに置くのがシンプルだと思います。

## 静的なスライドとして書き出す

そもそもスライドは、サーバーを立てずに静的サイトとして配りたい場面も多いはずです。くりかえしますが、HinoteはデッキがそのままHonoアプリなので、`hono/ssg` を使うだけで全スライドを静的HTMLとして書き出せます。

```ts
const app = new Hono();
app.route("/", deck);
const result = await toSSG(app, { mkdir, writeFile }, { dir: outDir });
```

`hinote build` の中身はほぼこれだけです。`toSSG` が全ルートを叩いて `1.html`, `2.html`, … を書き出してくれます。`document: { trailingSlash: true }` にすればルートが `/2/` になり、`2/index.html` として出力されます。SSEのルートなどサーバー専用のエンドポイントは `disableSSG()` で除外するだけなので、この作法も完全にHonoのままです。なお、配布用に全スライドを1枚のHTMLへまとめたい場合は `hinote build --single` も用意しています。

さらにハンドラ内で `isSSGContext(c)` を判別すれば、同じルート定義のまま実行環境に応じて同期方式も自動で切り替えられます。

```ts
const sync: Sync | undefined = c.var.sync
  ? isSSGContext(c)
    ? "broadcast"
    : "server"
  : this.live
    ? "reload"
    : undefined;
```

静的ホストにはSSEを中継するサーバーがいないため、SSGで書き出されるときだけ同期の仕組みをブラウザ標準の `BroadcastChannel` に切り替えます。発表者ビュー付きの静的出力（`hinote build --presenter` または `HINOTE_PRESENTER=1 hinote build`）を行うとこの同期も有効になり、同じブラウザ内のタブやウィンドウ同士でスライド遷移やリアクションが直接同期します。この記事の上部に埋め込んだスライドもこの方法で書き出しています。

![ピクチャーインピクチャーで開いたスライドと記事に埋め込んだスライドが、同じ7枚目を表示している。片方で押したリアクションの炎の絵文字が、両方のウィンドウに飛んでいる。](./assets/60EC59D5-61C3-4FDB-8E48-099A3F5FF2FA.png)

## スライドごとにミドルウェアが効く

逆に「スライドをめくるたびにルートへリクエストが飛ぶ」というSSRならではの構造を活かせば、Honoのミドルウェアでスライド1枚ごとのアクセス制御まで実現できます。個人的にここが一番おもしろいところです。

これはCookieがないと2枚目以降を見せないスライドです。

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

デッキの前に普通のHonoミドルウェアを1つ置くだけで、スライドにペイウォールを張れます。同じ仕組みで、アクセスログを取る、認証をかける、特定のスライドだけ時間で公開するといった制御もそのまま書けます。

## クライアント側の動きは `hono/jsx/dom` で後からマウントする

ここまで見てきた通り基本はサーバーでHTMLを返す構成ですが、スライドの中でインタラクティブに動かしたい部分だけは、HTML全体をハイドレートせず `hono/jsx/dom` で必要な要素へ後からマウントします。ブラウザで動かしたい処理は `*.client.tsx` にクライアントモジュールとして書き、スライド側のJSXから `<Script module={...} />` で読み込みます。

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

サーバー側はこのモジュールを読み込んでURLを知るだけで、`clientModule` に渡した初期化コールバックは、そのモジュールを使う最初のスライドが表示されたときにページ内で1回だけ走ります。`hinote.send()` / `hinote.on()` は先ほどのウィンドウ同期の仕組みにそのまま乗るため、ボタンを押したイベントも開いている全ウィンドウへ届きます。クライアント側も `hono/jsx/dom` で書けるうえ、Hono 5依存なので最新の `signal` もそのまま使えます。

## LLMに書かせる前提のつくり

Honoの機能でスライド基盤ができたところで、実際にLLMへJSXのスライドを書かせるための仕組みも整えています。スライドが関数なのでLLMはReactコンポーネントを書く感覚で書けますが、当然ミスもします。そこで、書き間違いを自律的に直せるようエラー自体に「どう直せばいいか」の修正ヒントを持たせました。

```ts
throw new HinoteError(".slide() got options and no body.", {
  code: "slide-shape",
  hint: 'Put the body after the options: app.slide({ title: "Results" }, <h1>Results</h1>).',
});
```

`hinote check` を走らせれば全スライドの問題がエラーコードとヒント付きで並ぶため、コーディングエージェントはそれを読んで自分で修正できます。使い方のガイドもパッケージに同梱しており、`hinote skills get core` で取り出せるので、エージェントに「まずこれ読んで」と渡しておけばOKです。
人間向けには、オプション名をtypoしたときに近い名前を did you mean で提示します。

## Honoアプリとして組み込みやすくするために

コードや数式などよく使う表現部品は別パッケージに分離し、フレームワーク本体自体は既存のHonoアプリへそのまま組み込める軽さを保っています。ただのHonoアプリなので都度自作しても構いませんが、あれば便利な部品を以下のように切り出しました。

- `@hinotejs/code`：シンタックスハイライト。ステップごとに行を強調できる
- `@hinotejs/katex`：LaTeXをMathMLに
- `@hinotejs/d2`、`@hinotejs/mermaid`：図をSVGに
- `@hinotejs/chart`：TanStack Charts。アニメーション付き
- `@hinotejs/icon`：Iconifyのアイコン
- `@hinotejs/qr`：QRコード

```tsx
import { Math } from "@hinotejs/katex";

app.slide(<Math tex="\int_{-\infty}^{\infty} e^{-x^2}\,dx = \sqrt{\pi}" />);
```

中身はだいたい、スライドのレンダリング中にSVGやHTMLを作って `hono/html` の `raw` で埋め込むだけのコンポーネントです。

本体側も同様に最小限の構成を保っています。`hinote` CLI は rolldown を内包して `hinote dev deck.tsx` での起動や発表者ビュー表示を面倒見ますが、`bun run` など別のランタイム・バンドラ経由でも動かせるようにしています。静的なスライドの公開だけなら `@hinotejs/core` のみに依存し、自前のHonoアプリへ `app.route("/", deck)` と登録して公開することもできます。このブログに埋め込んだスライドではCore+Viteを用いています。

## おわりに

このように発表者ツールから静的書き出し・アクセス制御・クライアントUIまで大半をHonoの機能に任せられたため、自分(というかLLM)で書いた部分はスライドを並べてルートを生やす部分と、ブラウザでめくる部分くらいに収まりました。coreはHono以外に外部パッケージへの依存がありません。Honoすげえ。

一方のhono-decksは、Slidevと同じ書き心地のMDXで人が書けて、1つのアプリに複数のデッキを載せられ、Workersの機能でPDF書き出しやスマホからのリモート操作まで扱えます。同じHonoベースのスライドツールでもかなり得意なところが違いますね。

Slidev、Marp、hono-decksとのインストールサイズやビルド時間の比較は[ベンチマークレポート](https://halqme.github.io/hinote/)に置いています。12月13日の計測では、Slidevと比べてhono勢（Hinote、hono-decksのどちらも）はnode_modulesが10分の1以下、ビルドも5倍以上速く終わりました。hono勢の圧倒的スピードをご確認ください。

BunでもNodeでも試せます。

```sh
bunx hinote init my-talk
cd my-talk
bunx hinote dev
```

みなさんもぜひ次のLTはHonoで作ってみてください。
