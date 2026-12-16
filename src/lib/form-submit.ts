import { startTransition, type FormEvent } from "react";

/**
 * フォームを送るが、入力欄は消さない。
 * <form action={…}> で送ると、React 19 は送ったあとに入力欄を空にするので、
 * パスワードの打ち間違いなどでエラーになったときに全部打ち直しになってしまう。
 */
export const submitKeepingFields = (dispatch: (fd: FormData) => void) => (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const fd = new FormData(e.currentTarget);
  startTransition(() => dispatch(fd));
};
