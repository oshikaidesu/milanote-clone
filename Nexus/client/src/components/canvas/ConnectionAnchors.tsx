import React from 'react';
import { Group, Line } from 'react-konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import type { Shape } from '@/types/canvas';

type AnchorSide = 'top' | 'bottom' | 'left' | 'right';

interface AnchorPoint {
  side: AnchorSide;
  edgeX: number;
  edgeY: number;
  iconX: number;
  iconY: number;
}

interface ConnectionAnchorsProps {
  shape: Shape;
  onAnchorMouseDown: (side: AnchorSide, x: number, y: number, e: KonvaEventObject<MouseEvent>) => void;
  onAnchorHover: (hovering: boolean) => void;
}

const OFFSET = 24;
const ARROW_W = 10; // 三角の幅（半分）
const ARROW_H = 14; // 三角の高さ

function getAnchors(shape: Shape): AnchorPoint[] {
  const x = shape.x;
  const y = shape.y;
  const w = shape.width ?? 0;
  const h = shape.height ?? 0;

  if (shape.type === 'circle' && shape.radius != null) {
    const r = shape.radius;
    return [
      { side: 'top',    edgeX: x,     edgeY: y - r, iconX: x,              iconY: y - r - OFFSET },
      { side: 'bottom', edgeX: x,     edgeY: y + r, iconX: x,              iconY: y + r + OFFSET },
      { side: 'left',   edgeX: x - r, edgeY: y,     iconX: x - r - OFFSET, iconY: y              },
      { side: 'right',  edgeX: x + r, edgeY: y,     iconX: x + r + OFFSET, iconY: y              },
    ];
  }

  return [
    { side: 'top',    edgeX: x + w / 2, edgeY: y,         iconX: x + w / 2,     iconY: y - OFFSET         },
    { side: 'bottom', edgeX: x + w / 2, edgeY: y + h,     iconX: x + w / 2,     iconY: y + h + OFFSET     },
    { side: 'left',   edgeX: x,         edgeY: y + h / 2, iconX: x - OFFSET,    iconY: y + h / 2          },
    { side: 'right',  edgeX: x + w,     edgeY: y + h / 2, iconX: x + w + OFFSET, iconY: y + h / 2         },
  ];
}

/** 各方向に向いた三角形の頂点を返す（先端が外向き） */
function trianglePoints(side: AnchorSide, cx: number, cy: number): number[] {
  switch (side) {
    case 'top':
      // 先端が上
      return [cx, cy - ARROW_H / 2, cx - ARROW_W, cy + ARROW_H / 2, cx + ARROW_W, cy + ARROW_H / 2];
    case 'bottom':
      // 先端が下
      return [cx, cy + ARROW_H / 2, cx - ARROW_W, cy - ARROW_H / 2, cx + ARROW_W, cy - ARROW_H / 2];
    case 'left':
      // 先端が左
      return [cx - ARROW_H / 2, cy, cx + ARROW_H / 2, cy - ARROW_W, cx + ARROW_H / 2, cy + ARROW_W];
    case 'right':
      // 先端が右
      return [cx + ARROW_H / 2, cy, cx - ARROW_H / 2, cy - ARROW_W, cx - ARROW_H / 2, cy + ARROW_W];
  }
}

/** ヒット判定用の少し大きめな透明矩形の座標 */
function hitRect(side: AnchorSide, cx: number, cy: number) {
  const pad = 8;
  const hw = ARROW_W + pad;
  const hh = ARROW_H / 2 + pad;
  if (side === 'top' || side === 'bottom') {
    return { x: cx - hw, y: cy - hh, width: hw * 2, height: hh * 2 };
  }
  return { x: cx - hh, y: cy - hw, width: hh * 2, height: hw * 2 };
}

export const ConnectionAnchors: React.FC<ConnectionAnchorsProps> = ({ shape, onAnchorMouseDown, onAnchorHover }) => {
  const anchors = getAnchors(shape);

  return (
    <Group listening={true}>
      {anchors.map((anchor) => {
        const hr = hitRect(anchor.side, anchor.iconX, anchor.iconY);
        return (
          <React.Fragment key={anchor.side}>
            {/* 三角矢印（見た目） */}
            <Line
              points={trianglePoints(anchor.side, anchor.iconX, anchor.iconY)}
              closed
              fill="#3b82f6"
              stroke="#3b82f6"
              strokeWidth={1}
              listening={false}
              opacity={0.85}
            />
            {/* 透明なヒット領域（クリック・ホバー用） */}
            <Line
              points={[
                hr.x, hr.y,
                hr.x + hr.width, hr.y,
                hr.x + hr.width, hr.y + hr.height,
                hr.x, hr.y + hr.height,
              ]}
              closed
              fill="transparent"
              stroke="transparent"
              strokeWidth={0}
              onMouseEnter={(e) => {
                const stage = e.target.getStage();
                if (stage) stage.container().style.cursor = 'crosshair';
                onAnchorHover(true);
              }}
              onMouseLeave={(e) => {
                const stage = e.target.getStage();
                if (stage) stage.container().style.cursor = 'default';
                onAnchorHover(false);
              }}
              onMouseDown={(e: KonvaEventObject<MouseEvent>) => {
                e.cancelBubble = true;
                e.evt.stopPropagation();
                onAnchorMouseDown(anchor.side, anchor.edgeX, anchor.edgeY, e);
              }}
            />
          </React.Fragment>
        );
      })}
    </Group>
  );
};
