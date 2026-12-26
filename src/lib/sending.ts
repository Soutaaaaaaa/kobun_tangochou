/** サーバーへ送っている途中の答えの数。0 になるまで、画面を読み込み直さない（VersionWatch。途中で読み込み直すと、送信が取り消されて記録が消えるため） */
export const sending = { open: 0 };
