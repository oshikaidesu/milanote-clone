import type { Shape, ShapeType } from '@/types/canvas';

/** パステル系のランダムな色を #RRGGBB で返す（HSL: 彩度 45–65%, 明度 82–92%） */
export function getRandomPastelColor(): string {
  const h = Math.floor(Math.random() * 360);
  const s = 45 + Math.floor(Math.random() * 21);
  const l = 82 + Math.floor(Math.random() * 11);
  return hslToHex(h, s, l);
}

function hslToHex(h: number, s: number, l: number): string {
  s /= 100;
  l /= 100;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; b = 0; }
  else if (h < 120) { r = x; g = c; b = 0; }
  else if (h < 180) { r = 0; g = c; b = x; }
  else if (h < 240) { r = 0; g = x; b = c; }
  else if (h < 300) { r = x; g = 0; b = c; }
  else { r = c; g = 0; b = x; }
  const toHex = (n: number) => {
    const hex = Math.round((n + m) * 255).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  };
  return '#' + toHex(r) + toHex(g) + toHex(b);
}

/** 図形の既定サイズから、中心 (cx, cy) に配置するときの左上座標を返す */
export function getPositionForCenter(
  cx: number,
  cy: number,
  type: ShapeType,
  subType?: Shape['subType']
): { x: number; y: number } {
  switch (type) {
    case 'text':
      switch (subType) {
        case 'heading':
          return { x: cx - 100, y: cy - 20 };
        case 'stickyNote':
          return { x: cx - 100, y: cy - 100 };
        case 'textCard':
          return { x: cx - 200, y: cy - 29 };
        case 'comment':
          return { x: cx - 125, y: cy - 50 };
        case 'checklist':
          return { x: cx - 125, y: cy - 50 };
        case 'table':
          return { x: cx - 150, y: cy - 40 };
        case 'plain':
        default:
          return { x: cx - 75, y: cy - 20 };
      }
    case 'arrow':
      return { x: cx - 50, y: cy - 50 };
    case 'image':
      return { x: cx - 100, y: cy - 100 };
    case 'audio':
      return { x: cx - 160, y: cy - 50 };
    case 'emoji':
      return { x: cx - 32, y: cy - 32 };
    default:
      return { x: cx, y: cy };
  }
}

/** 指定座標（左上）に既定サイズの Shape を生成する */
export function createShapeAtPosition(
  newPos: { x: number; y: number },
  type: ShapeType,
  subType?: Shape['subType'],
  options?: { author?: string; authorAvatarUrl?: string | null; emoji?: string }
): Shape | null {
  const authorMeta = {
    author: options?.author ?? 'Unknown',
    authorAvatarUrl: options?.authorAvatarUrl ?? null,
  };
  const baseShape = {
    id: String(Date.now()),
    x: newPos.x,
    y: newPos.y,
    shadowBlur: 0,
    rotation: 0,
    ...authorMeta,
  };
  if (type === 'text') {
    const textBase = {
      ...baseShape,
      type: 'text' as const,
      fill: '#000000',
      fontFamily: 'Noto Sans JP',
    };
    switch (subType) {
      case 'heading':
        return { ...textBase, subType, text: 'Heading', fontSize: 32, fontStyle: 'bold', width: 200 };
      case 'stickyNote':
        return { ...textBase, subType, text: 'Sticky note...', fontSize: 18, width: 200, height: 200, backgroundColor: '#FFFFA5', padding: 20, fontFamily: 'Caveat' };
      case 'textCard':
        return { ...textBase, subType, text: 'New Text Card', fontSize: 14, width: 400, height: 58, backgroundColor: getRandomPastelColor(), stroke: '#E0E0E0', cornerRadius: 8, padding: 16, shadowBlur: 10, textColor: '#333333', opacity: 1 };
      case 'comment':
        return { ...textBase, subType, text: 'Add a comment...', fontSize: 14, width: 250, height: 100, backgroundColor: '#ffffff', stroke: '#E0E0E0', cornerRadius: 8, padding: 16, shadowBlur: 10, textColor: '#333333' };
      case 'checklist':
        return { ...textBase, subType, items: [{ id: String(Date.now()), text: 'To-do item', checked: false }], width: 250, backgroundColor: '#ffffff', stroke: '#E0E0E0', cornerRadius: 8, padding: 16, shadowBlur: 10, textColor: '#000000' };
      case 'table':
        return { ...textBase, subType, tableData: [[{ text: 'Header 1' }, { text: 'Header 2' }], [{ text: 'Cell 1' }, { text: 'Cell 2' }]], columnWidths: [150, 150], rowHeights: [40, 40], stroke: '#000000', strokeWidth: 1, cornerRadius: 8, backgroundColor: '#FFFFFF' };
      case 'plain':
      default:
        return { ...textBase, subType: 'plain', text: 'Plain Text', fontSize: 16, width: 150 };
    }
  }
  const shapeBase = { ...baseShape, fill: getRandomPastelColor(), shadowBlur: 5 };
  switch (type) {
    case 'arrow':
      return { ...shapeBase, type, subType, width: 100, height: 100, fill: '#000000', stroke: '#000000' };
    case 'image':
      return { ...shapeBase, type, width: 200, height: 200, src: 'https://via.placeholder.com/200' };
    case 'audio':
      return { ...shapeBase, type, fill: '#1e1e2e', width: 320, height: 100, shadowBlur: 4 };
    case 'emoji':
      return { ...baseShape, type, fill: 'transparent', emoji: options?.emoji ?? '😀', width: 64, height: 64, shadowBlur: 0, fontSize: 48 };
    default:
      return null;
  }
}

