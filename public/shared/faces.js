// アイコンに選べるコマの絵柄と地色のid。絵は js/icons.js が描く。
export const FACES = ['hat', 'car', 'ship', 'crown', 'key', 'cup', 'guitar', 'plane', 'camera', 'knight', 'cat', 'tree'];
export const BACKS = ['#a8281f', '#1d4f8c', '#2c6e49', '#b67a14', '#64407f', '#2d2b2a', '#7d5236', '#2b7480'];

// 最初から使えるスタンプ。管理者は画面からいつでも追加・停止できる。
export const FIRST_STAMPS = [
  ['おめでとう！', 'crown', 0], ['お見事！', 'knight', 1], ['ドンマイ！', 'cup', 2], ['うらやましい', 'ship', 4],
  ['お手やわらかに', 'hat', 5], ['まだまだこれから', 'plane', 3], ['あなたの番です', 'key', 7], ['もう一回！', 'car', 0],
].map(([label, face, b], i) => ({ id: `first-${i}`, label, icon: { kind: 'face', face, back: BACKS[b] } }));

export function cleanFace(icon) {
  return {
    kind: 'face',
    face: FACES.includes(icon?.face) ? icon.face : FACES[0],
    back: BACKS.includes(icon?.back) ? icon.back : BACKS[0],
  };
}
