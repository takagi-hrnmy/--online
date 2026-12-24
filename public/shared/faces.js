// アイコンに選べるキャラクターと背景色のid。絵は js/icons.js が描く。
export const FACES = ['cat', 'dog', 'bear', 'rabbit', 'panda', 'frog', 'chick', 'fox', 'penguin', 'robot', 'boy', 'girl'];
export const BACKS = ['#ffd21f', '#ff8fb3', '#7fd3f7', '#9be07a', '#ffab5e', '#c7a6f5', '#ffffff', '#5b6b8c'];

// 最初から使えるスタンプ。管理者は画面からいつでも追加・停止できる。
export const FIRST_STAMPS = [
  ['おめでとう！', 'cat', 0], ['やったー！', 'chick', 2], ['ドンマイ！', 'bear', 4], ['うらやましい', 'frog', 3],
  ['おてやわらかに', 'rabbit', 1], ['まだまだこれから', 'fox', 6], ['はやく〜', 'penguin', 2], ['もう一回！', 'robot', 5],
].map(([label, face, b], i) => ({ id: `first-${i}`, label, icon: { kind: 'face', face, back: BACKS[b] } }));

export function cleanFace(icon) {
  return {
    kind: 'face',
    face: FACES.includes(icon?.face) ? icon.face : FACES[0],
    back: BACKS.includes(icon?.back) ? icon.back : BACKS[0],
  };
}
