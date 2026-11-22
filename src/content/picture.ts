// Mode 2 (SPEC §4.7, §10.5): the six things in the original park picture, and the pointing words matched by program.
// Shared by browser and server (no imports, data only).
export const PICTURE_ELEMENTS: { id: string; label: string }[] = [
  { id: 'slide', label: '中間一座黃色的溜滑梯' },
  { id: 'kid', label: '溜滑梯上一個穿紅衣服的小孩' },
  { id: 'dog', label: '左下角一隻咖啡色的狗' },
  { id: 'elder', label: '右邊長椅上坐著一位老人' },
  { id: 'tree', label: '背景一棵大樹' },
  { id: 'balloon', label: '天空中一顆藍色氣球' },
];

/** Pointing words a listener who cannot see the picture cannot follow. */
export const DEICTIC_WORDS = ['這邊', '那邊', '這裡', '那裡', '這個', '那個', '這樣', '那樣'];
export const DEICTIC_TIP = '說出位置或樣子，例如「左下角」「紅色的」';
