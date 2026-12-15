/**
 * 画面を切り替えている間に、すぐ出す仮の画面。
 * これがあると、リンクを押した瞬間に画面が切り替わり（先読みもされる）、押しても反応しない時間がなくなる。
 * すぐ終わるときにちらつかないよう、少し遅れて浮かび上がる。
 */
export default function Loading() {
  return (
    <div className="route-loading" role="status" aria-label="読み込み中">
      <div className="route-loading-bar" />
      <div className="fixed inset-x-0 top-0 z-10 h-[env(safe-area-inset-top)] bg-surface" />
      <div className="sticky top-[env(safe-area-inset-top)] z-10 border-b border-line bg-surface px-[max(16px,env(safe-area-inset-left))]">
        <div className="mx-auto flex h-[52px] max-w-[640px] items-center">
          <span className="skel h-4 w-28" />
        </div>
      </div>
      <div className="mx-auto grid max-w-[640px] gap-4 px-[max(16px,env(safe-area-inset-left))] pt-4">
        <div className="panel grid gap-3 p-4">
          <span className="skel h-4 w-1/3" />
          <span className="skel h-3 w-3/4" />
          <span className="skel h-3 w-2/3" />
        </div>
        <div className="panel grid gap-3 p-4">
          <span className="skel h-4 w-1/4" />
          <span className="skel h-10 w-full" />
        </div>
      </div>
    </div>
  );
}
