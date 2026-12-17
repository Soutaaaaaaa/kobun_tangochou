#!/usr/bin/env bash
# 古典学習帳のリポジトリ以外（隣にある勉強クエストなど）を書き換えないようにする見張り。
# PreToolUse で動く。止めるときは理由を JSON で返す。読むだけの操作は止めない。
input=$(cat)
project=$(realpath -m "${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}")
parent=$(dirname "$project")

deny() {
  jq -n --arg r "$1" '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:$r}}'
  exit 0
}
msg="このセッションで編集してよいのは古典学習帳（$project）だけ。ほかのリポジトリは読むだけにして、変更が必要ならユーザーに内容を伝えて確認する。"

# 隣のフォルダ（このリポジトリ以外）の中なら真
in_sibling() {
  local p
  p=$(realpath -m "$1")
  [[ "$p" == "$parent"/* && "$p" != "$project" && "$p" != "$project"/* ]]
}

tool=$(jq -r '.tool_name // ""' <<<"$input")
case "$tool" in
  Edit|Write|NotebookEdit|MultiEdit)
    f=$(jq -r '.tool_input.file_path // .tool_input.notebook_path // ""' <<<"$input")
    [[ -n "$f" ]] && in_sibling "$f" && deny "$msg（対象: $f）"
    ;;
  Bash)
    # ヒアドキュメントの中身（コミットメッセージなど）は文章なので見ない
    cmd=$(jq -r '.tool_input.command // ""' <<<"$input" | awk '
      skip { if ($0 ~ "^[[:space:]]*" tag "$") skip=0; next }
      { print; if (match($0, /<<-?[[:space:]]*["\047]?[A-Za-z_][A-Za-z0-9_]*/)) {
          tag=substr($0, RSTART, RLENGTH); sub(/^<<-?[[:space:]]*["\047]?/, "", tag); skip=1 } }')
    cwd=$(jq -r '.cwd // ""' <<<"$input")
    write_re='git[^|;&]*[[:space:]](commit|push|add|rm|mv|reset|restore|checkout|switch|merge|rebase|stash|apply|am|cherry-pick|revert|tag|pull)([[:space:]]|$)|sed[[:space:]]+-i|(^|[^0-9&])>{1,2}[^&]|[[:space:]]tee[[:space:]]|(^|[;&|[:space:]])(rm|mv|cp|touch|mkdir|ln)[[:space:]]|npm[[:space:]]+(i|install|ci|uninstall)([[:space:]]|$)'
    grep -Eq "$write_re" <<<"$cmd" || exit 0
    # いまいるフォルダが隣のリポジトリ
    [[ -n "$cwd" ]] && in_sibling "$cwd" && deny "$msg（いまのフォルダ: $cwd）"
    # コマンドが隣のリポジトリを指している（/home/user/xxx・../xxx・~/xxx・cd xxx・-C xxx）
    for d in "$parent"/*/; do
      d=${d%/}
      [[ "$d" == "$project" || ! -e "$d/.git" ]] && continue
      n=$(basename "$d")
      if grep -Fq "$d" <<<"$cmd" || grep -Eq "(\.\./|~/|(^|[[:space:]])(cd|-C)[[:space:]]+)$n([/[:space:];&|'\"]|$)" <<<"$cmd"; then
        deny "$msg（$n を書き換えるコマンド）"
      fi
    done
    ;;
esac
exit 0
