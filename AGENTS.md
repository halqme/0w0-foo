# エージェント作業ルール

- 依頼された範囲に絞り、小さく変更してください。
- 既存の変更を保持し、依頼なく既存内容を上書き・削除しないでください。
- 内容や個人情報は、依頼に必要な場合を除いて変更しないでください。
- コマンドは[`package.json`](package.json)とLinearの[0w0.foo 開発とデプロイ](https://linear.app/raspier/document/0w0foo-開発とデプロイ-044ac06ee2a7)を参照してください。実在しないスクリプトを追加・案内しないでください。
- 変更箇所に合わせて検証してください。Astro関連の変更では専用の`check:astro`も実行してください。検証できない場合はその旨を明記してください。
- UIを変更する前にLinearの[0w0.foo デザイン](https://linear.app/raspier/document/0w0foo-デザイン-1613d3061571)を確認し、既存のPanda CSSトークンを使ってください。詳細なUI仕様はそのドキュメントを参照し、ここに重複して記載しないでください。
- ブログ記事を変更する場合は[`src/content.config.ts`](src/content.config.ts)のschemaを確認し、公開・非公開の意図を保ってください。
- `git commit`、`git push`、デプロイは、ユーザーから明示的に依頼された場合に限り実行してください。
