# 古典学習帳

古典の単語を学ぶアプリ。古文単語400（No.1–400）と古文単語315（No.1–315＋関連語）が使えます（体系漢文は工事中）。Next.js (App Router) + TypeScript + Tailwind CSS + Supabase。スマホ表示を優先しています。

## できること

- **アカウント**：アカウント名とパスワードで新規作成・ログイン。学習記録はアカウントごとに保存。
- **古文単語315**：トップの「単語帳」で切り替え。見出し語315語を20語ずつ16セクション（関連語は数えない）。索引の関・同・反・類の語は「94.a」のような番号の関連語として入れ、セクション画面・ランダム出題の「関連語もカードやクイズに出す」で出題に含めるか選べる（`src/lib/words315-raw.ts`、コツは `src/lib/tips315-raw.ts`）。学習記録の番号は 10000＋番号×10＋関連語の順。
- **315 おまけ**：索引で番号のない慣用句・言い換え・代名詞など170語を、意味の近いグループ（「死ぬ」の言い換え、「出家する」の言い換え など26グループ）にまとめ、8セクションで練習できる。覚え方のコツは1語ごとと、グループごと。クイズの選択肢はおまけの中から作り、同じグループの語は選択肢にしない（`src/lib/extra315-raw.ts`）。学習記録の番号は 20000＋通し番号。
- **20セクション**：最頻出語 1–100／頻出語 101–240／敬語 241–275／重要語 276–400。約20語ずつで、区分をまたがない。
- **単語カード**：フリック（タップ）でめくる → 覚えたら左、まだなら右へフリック。漢字表記はめくった後にだけ表示。めくった後に下へスクロールすると「似た意味の単語」（訳語が共通する語、`src/lib/similar.ts`）。縦の動きはスクロール、横の動きだけをカード操作として扱い、めくった直後の勢いあまったフリックは無視する。
- **中断・再開**：カード・クイズ・今日の復習は「中断」でいつでも止められる。1問ごとに自動保存され、トップの「中断中の学習」や同じ画面から続きを再開できる。中断中の学習とタイムアタックの自己ベストはアカウントにも保存され（`kg_saves`、`0030_kg_sync.sql`・`0031_kg_saves.sql`。URL に「sync」を含むと止めるブラウザがあるため 0031 で名前を変えた）、ログインしたほかの端末でも続きから再開・自己ベストの確認ができる（新しく保存した方／良い方の記録を残す。SQL が未実行ならこの端末だけに保存）。
- **覚え方のコツ**：単語カードをめくったとき（カードの裏）・クイズで間違えたときに、意味①②…の1つずつに付けた「手がかり→意味」のコツを表示（5冊とおまけの全部の語、`src/lib/tips-raw.ts`・`tips315-raw.ts`・`tips-extra-raw.ts`・`tips-kanbun-raw.ts`）。設定画面（トップ右上の歯車）でオン／オフ。
- **四択クイズ**：形の似た語・意味の紛らわしい語を優先して選択肢に入れる。
- **ランダム出題**：既存の区分・セクションを複数選ぶか、番号（例：120〜180）を直接指定して、カード／クイズでランダムに出題。
- **今日の復習（40問）**：数日前に間違えた単語・苦手リスト・しばらく学習していない単語を優先して約7割、残りは普通の単語を混ぜて出題。
- **苦手リスト**：間違えた単語は自動で追加。2回連続で正解すると外れる（カードの「覚えた」も正解に数える）。手動でも出し入れ可。
- **出やすさの傾斜（非表示）**：今日の復習と苦手リストからの出題では、間違えた割合が高い単語・しばらく学習していない単語が少しだけ出やすい（`src/lib/weight.ts`、最大でおよそ2倍）。
- **連続学習日数・カレンダー**：トップに連続日数を重ねたほのお（日数が増えるほど大きくなる。今日まだ学習していないと灰色）。カレンダーで日ごとの学習量・最長連続記録を確認できる。1問でも答えた日を「学習した日」として数える。
- **設定**：見た目（「動かない見た目」＝端末に合わせる／ライト／ダーク／和紙／桜／抹茶／墨、「動く見た目」＝夜桜／雪／宇宙）、文字の大きさ（小・標準・大・特大）、動きを減らす、振動、覚え方のコツの表示、中断した学習を開いたときの動き（毎回確認／自動で続きから／いつも最初から）、クイズで正解したら自動で次へ。初期状態に戻すボタンつき。設定はアカウントに保存され（`kg_prefs.settings`、`0029_kg_settings_sync.sql`）、ログインしたどの端末でも同じになる（ほかの端末で変えた設定は、画面に戻ってきたときに反映。SQL が未実行ならこの端末だけに保存）。クイズは 1〜4 キーで選び Enter で次へ。
- **百鬼夜行モード**：設定の「モード」で選ぶと、トップが妖怪退治のゲームになる（既定は「ふつうの単語帳」で、見た目は変わらない）。1戦は単語カード10語（苦手3・まだ5・覚えた2が目安）。戦い方はトップと「挑戦」の画面で「カード」「タイプ」を切り替える（設定 `hyakkiType`）。タイプは意味をすべて入力すると攻撃（1.5倍）で、判定はタイムアタックと同じ `answer-match.ts`、持ち時間は30秒＋意味1つごとに12秒、語の割合はカードと同じ、学習記録は `quiz` で残す。覚えたら攻撃、続けると会心、「まだ」の語は最後に取り返せる。体力は戦いをまたいで残る。倒すとその場で次の妖怪が出て（余ったダメージは次に入る）、次の武器が手に入る。強敵を倒したあとの残りの語は、いつもの妖怪の続きと戦う。武器は霊玉で強化。おみくじ（霊玉30、または1日の最初の戦いのあと1回無料。超大吉2%・大吉8%・吉30%・小吉60%、10回以内に必ず大吉以上、50回以内に必ず超大吉）で、武器か、2つまで身につけられる宝物が出る。どれも4%で金（攻撃+3）、1%でダイヤ（攻撃+8）の版になる。妖怪や強敵からもらう武器は、手に入れたあとだけおみくじに入る。同じ物が出ると段が上がる。絵は `art*.ts`、金・ダイヤは同じ絵にフィルターをかけて作る。強敵（鵺・酒呑童子・八岐大蛇、1戦15語）は1戦で倒しきらないと体力が元に戻り、特別な武器を落とす。お金はかからない。ほかの遊び：1戦5語正解でたまる「奥義」、妖怪ごとの弱点（武器2倍）としかけ、2本目の武器（強みだけ足す）、蔵の力（1種1%、金・ダイヤは上乗せ）、組（17種）、覚醒（10段の武器に霊玉300）、今日の依頼（毎日3つ）、「挑戦」の画面に百物語（全100話、タイプだけ）・今週の大妖怪（3体が週がわり、傷は1週間残る）・怨霊（3回以上まちがえた苦手語。日をあけて3回正解で成仏）・例文の戦い・強敵。強敵は倒すたび体力1.5倍。タイプの「一発勝負」（設定 `hyakkiOnce`）は1回まちがえたらその語が「まだ」、攻撃2倍。武器は31種・宝物は31種で、武器はどれも強みがちがい、数字で表せるものは `WEAPONS`、条件つきのものは `edgeOf`（2本とも効く）。奥義は9種類。弱点・奥義・組・依頼の中身は `src/lib/hyakki-data.ts`。装備の画面（`Arms.tsx`）は、相手ごとに1戦のダメージの目安と、おすすめの装備（いちばん強い・まちがえても強い・霊玉を集める）を出す。計算は `hyakki.ts` の `trial`（実際の戦いと同じ式を決まった10語でなぞる）と `advise`（持ち物から探す）。「おまかせ」は戦うたびに `advise` の装備に変える。官位は正解したことのある単語の数から計算するだけ。学習記録はふつうの単語カードと同じ `record_answer` で残す。画面は `src/components/hyakki/`、ルールは `src/lib/hyakki.ts`、保存の形は `src/lib/hyakki-save.ts`（`kg_saves` の `game:hyakki`、`0032_kg_saves_game.sql`。SQL が未実行ならこの端末だけに保存）。ふつうのトップは `/words` からも開ける。とちゅうでやめた戦いは、トップの「続きから」で再開できる。
- **1日の目標**：設定で目標問題数（なし／10〜100問／好きな数）を決めると、トップに「今日の目標」が出て、達成した瞬間にお祝いが出る。数えるのはカレンダーと同じ解答数（カード・クイズ・今日の復習。タイムアタックは数えない）。目標はアカウントごとに保存（`kg_prefs`）。
- **毎日の通知**：設定でオンにすると、決まった時刻（日本時間）に今日の残りの問題数を Web Push で知らせる。「終わっていない日だけ」も選べる。iPhone はホーム画面に追加したアプリからだけ使える（iOS 16.4 以降）。送るのは勉強クエストと同じ Edge Function `bq-send-reminders`（毎分の pg_cron でいっしょに送る）。通知の登録は `kg_push_subscriptions`（勉強クエストとは別）。必要な設定：Vercel の環境変数 `NEXT_PUBLIC_VAPID_PUBLIC_KEY`（Supabase の Secrets の `VAPID_PUBLIC_KEY` と同じ値）、Supabase の Secrets `KG_APP_URL`（このアプリの URL。通知を押したときに開く）。
- **アカウント**：アカウント名とパスワードの変更（学習記録は引き継ぎ）。
- **管理者**：管理者アカウントは「管理」画面から全アカウントの進捗・苦手リスト・よく間違える単語・最近の解答を見られる（閲覧のみ）。
- **学習履歴**：単語ごとに「最後に学習した日時」「最後に正解した日時」「最後に間違えた日時」「正解数・不正解数」を保存。解答1回ごとのログ（study_logs）も保存。

## セットアップ

### 1. Supabase

1. [Supabase](https://supabase.com) でプロジェクトを作成。
2. **SQL Editor** で `supabase/migrations/` の `0001_init.sql` → `0002_grants.sql` → `0003_account_admin.sql` → `0004_weak_streak.sql` → `0005_study_days.sql` → `0006_kobun315.sql` → `0007_kobun315_extra.sql` → `0008_kanbun_known.sql`（以降の番号のものも順に）の順に中身を実行（テーブル・RLS・関数・権限・管理者機能を作成）。
   - GitHub の Secrets に `SUPABASE_ACCESS_TOKEN` と `SUPABASE_DB_PASSWORD` を登録しておけば、`supabase/migrations/` に追加した SQL は GitHub Actions（`.github/workflows/supabase-migrate.yml`）が push のたびに自動で実行する（実行済みのものは実行しない）。
3. **Authentication → Sign In / Providers → Email** で **「Confirm email」をオフ** にする。
   - Supabase のログインはメールアドレスが必須なので、アプリ内部では `…@kobun-tango.local` という実在しないアドレスを作って使っています（メールは送られません）。ログイン時はアカウント名からこのアドレスを引くので、アカウント名を変えてもログインできます。
   - もし Supabase がこのアドレスを受け付けない場合は、環境変数 `NEXT_PUBLIC_AUTH_EMAIL_DOMAIN` で別のドメインを指定してください。
4. **Settings → API** から Project URL と anon key を控える。

### 2. ローカルで動かす

```bash
cp .env.example .env.local   # URL と anon key を書き込む
npm install
npm run dev                  # http://localhost:3000
```

### 3. 公開する（例：Vercel）

GitHub のこのリポジトリを Vercel にインポートし、環境変数 `NEXT_PUBLIC_SUPABASE_URL` と `NEXT_PUBLIC_SUPABASE_ANON_KEY` を設定してデプロイします。

## 構成

```
src/
  app/
    login, signup          ログイン・新規作成（Server Actions: app/auth-actions.ts）
    (main)/                ログインが必要な画面
      page.tsx             トップ（セクション一覧・進捗）
      section/[id]         セクション詳細・単語一覧
      random               範囲を選んでランダム出題
      study                カード／クイズ（URLパラメータで範囲・出題数などを指定）
      review               今日の復習
      weak                 苦手リスト・間違えた記録
      calendar             学習カレンダー・連続日数
      account              アカウント名・パスワードの変更、ログアウト
      admin                管理者用：アカウント一覧・各アカウントの詳細
  components/              FlashCards, Quiz, WordList, ProgressProvider など
  lib/
    words-raw.ts           単語データ（番号|見出し|漢字|品詞|意味;意味…）
    words.ts               カテゴリ・セクション分け
    distractors.ts         紛らわしい選択肢の選び方
    review.ts              今日の復習の出題ロジック
    supabase/              Supabase クライアント（ブラウザ・サーバー・middleware）
  middleware.ts            未ログインなら /login へ
supabase/migrations/       DB スキーマ
```

### データベース

| テーブル | 内容 |
|---|---|
| `profiles` | アカウント名・管理者フラグ（サインアップ時に自動作成） |
| `word_progress` | ユーザー×単語ごとの状態：苦手か、正解数・不正解数、連続正解数、最終学習・最終正解・最終不正解の日時 |
| `study_logs` | 解答1回ごとの記録（単語・正誤・カード/クイズ/今日の復習・日時） |

どのテーブルも Row Level Security で本人の行しか読み書きできません（管理者は全員分を読み取りのみ可）。

### 勉強クエスト（別アプリ）用のテーブルと通知

同じ Supabase プロジェクトを、受験勉強の計画アプリ「勉強クエスト」（リポジトリ `benkyo-quest`）も使います。そのための部品もこのリポジトリに置いています。

- `supabase/migrations/0010_benkyo_quest.sql`：名前が `bq_` で始まるテーブル（設定・科目・試験・時間帯・週の計画・ブロック・勉強の記録・通知の宛先など）、週の計画を1回のトランザクションで保存する関数 `bq_save_plan`（2台同時に保存したら後の方を断る）と、`study_logs` から日ごとの解答数を数えるビュー `bq_word_counts`。どれも本人の行しか読み書きできない。古典学習帳のテーブルは変えていない。
- `supabase/migrations/0020_benkyo_quest_shares.sql`：ほかの人の週の表を見る仕組み（`bq_shares` と関数 `bq_share_request`・`bq_share_list`・`bq_share_accept`・`bq_share_remove`・`bq_shared_week`）。アカウント名で申請し、相手が許可したら、その人の週の予定（科目・時刻・クリアしたか・書き込み）だけを見られる。見るだけで、書き換えはできない。どちらからでも取り消せる。
- `supabase/migrations/0021_benkyo_quest_revenge_cap.sql`：1日に入れるリベンジの上限（`bq_settings.revenge_daily_max`、null＝上限なし）と、今週あきらめたリベンジ（`bq_weeks.gave_up`）。
- `supabase/migrations/0022_benkyo_quest_timer_pause.sql`：タイマーの一時停止（`bq_active_timer.paused_at`＝止めた時刻、`paused_ms`＝止めていた合計）。
- `supabase/migrations/0023_benkyo_quest_past_scores.sql`：過去問の満点と目標点（`bq_materials.score_max`・`score_target`）。回ごとの点数は `items` の中。
- `supabase/migrations/0024_benkyo_quest_break.sql`：休憩のすすめ（`bq_settings.break_every`＝何分ごと・null はすすめない、`break_minutes`＝休憩の長さ）。
- `supabase/migrations/0025_benkyo_quest_pace.sql`：予定の組み方（`bq_settings.pace_target`＝おまかせの週の目標を直近2週の実績に合わせる・false はいつも8割、`max_block`＝自動で組む予定の1回の長さの上限・30〜180分の15分きざみ）。
- `supabase/migrations/0026_benkyo_quest_push_owner.sql`：通知の登録の保存（`bq_save_push_subscription`）。同じ端末でほかの人がログインし直したとき、その端末の登録を今の人へ付けかえる。
- `supabase/functions/bq-send-reminders/`：開始時刻の通知と15分後のひと押しを送る Edge Function。`.github/workflows/supabase-functions.yml` が push のたびにテスト（`deno test`）してから配置する。必要な Secrets：`VAPID_PUBLIC_KEY`、`VAPID_PRIVATE_KEY`、`VAPID_SUBJECT`、`CRON_SECRET`、`APP_URL`。
- 1分ごとに呼ぶ設定（pg_cron）と鍵の作り方は、`benkyo-quest` の README の「使えるようにする手順」を見てください。
- SQL のテストは `bash supabase/tests/run_local.sh`（手元の PostgreSQL で `0010` を流して確かめる）。

### 管理者の追加・解除

SQL Editor で実行します。アカウント名は小文字で保存されるので、小文字で書いてください。

```sql
update public.profiles set is_admin = true  where username = 'admin';   -- 管理者にする
update public.profiles set is_admin = false where username = 'admin';   -- 解除する
```

解答の記録は `record_answer` 関数で、状態の更新とログの追加を1回で行います。
