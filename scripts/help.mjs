export const topics = {
  guide: ['使い方ガイド', 'Xでの起動から投稿の取得、候補の選択、削除の最終確認までを画面と例で説明します。'],
  filters: ['絞り込み・除外条件の一覧', '本文や日時、添付ファイル、反応数をツイ消しツールがどう判定するかを解説します。'],
  examples: ['目的別の設定例', '残したい投稿を巻き込まないように、期間や投稿の種類を組み合わせる4つの例です。'],
  safety: ['通信先とデータの保存', '投稿を取得する前に、XとFxTwitterに渡る情報やブラウザに残るデータを確認できます。'],
  troubleshooting: ['動かないときの対処法', '起動、取得制限、削除中の通信エラーなど、止まった段階に合わせて確認してください。'],
  faq: ['よくある質問', '取得できる範囲やリポスト解除、停止後の扱い、端末の変更について回答します。'],
  changelog: ['開発の歩みと更新方法', '初版からv3までの経緯と、以前の登録コードが使えない場合の更新方法を紹介します。'],
  about: ['開発者と問い合わせ先', '公開コードの確認方法と、不具合を報告するときに必要な情報をまとめています。']
};

export function helpPage(slug, origin, content) {
  const [title, description] = topics[slug];
  const links = Object.entries(topics).map(([key, [label]]) =>
    `<a href="/${key}"${key === slug ? ' aria-current="page"' : ''}>${label}</a>`
  );
  return `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title} | ツイ消しツール</title>
  <meta name="description" content="${description}">
  <link rel="canonical" href="${origin}/${slug}">
  <link rel="icon" href="/favicon.svg">
  <link rel="stylesheet" href="/help.css">
</head>
<body>
  <header><a href="/">ツイ消しツール</a><a href="#topics">ガイド一覧</a></header>
  <main>
    <h1>${title}</h1>
    <p>${description}</p>
    ${content}
  </main>
  <nav id="topics" aria-label="ガイド一覧">${links.join('\n')}</nav>
  <footer><a href="/">配布ページ</a><a href="/terms">利用規約</a><a href="/privacy">プライバシーポリシー</a></footer>
</body>
</html>
`;
}
