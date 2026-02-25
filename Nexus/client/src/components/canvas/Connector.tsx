import React from 'react';
import { Line, Circle } from 'react-konva';
import { KonvaEventObject } from 'konva/lib/Node';
import type { Shape } from '@/types/canvas';
import { useCanvasStore } from '@/store/canvasStore';

interface ConnectorProps {
  shape: Shape;
  isSelected: boolean;
  selectShape: (id: string | null) => void;
  onSelectWithModifier?: (id: string, evt?: { shiftKey?: boolean }) => void;
}

type AnchorSide = 'top' | 'bottom' | 'left' | 'right';

function anchorCoord(s: { x: number; y: number; width?: number; height?: number; radius?: number; type: string }, side: AnchorSide, axis: 'x' | 'y'): number {
  const x = s.x;
  const y = s.y;
  const w = s.width ?? 0;
  const h = s.height ?? 0;
  const r = s.radius ?? 0;
  if (s.type === 'circle') {
    if (side === 'top')    return axis === 'x' ? x : y - r;
    if (side === 'bottom') return axis === 'x' ? x : y + r;
    if (side === 'left')   return axis === 'x' ? x - r : y;
    return axis === 'x' ? x + r : y;
  }
  if (side === 'top')    return axis === 'x' ? x + w / 2 : y;
  if (side === 'bottom') return axis === 'x' ? x + w / 2 : y + h;
  if (side === 'left')   return axis === 'x' ? x : y + h / 2;
  return axis === 'x' ? x + w : y + h / 2;
}

export const Connector: React.FC<ConnectorProps> = ({ shape, isSelected, selectShape, onSelectWithModifier }) => {
  const { shapes, updateShape, updateShapeAndPushHistory } = useCanvasStore();
  const { fromShapeId, toShapeId, stroke = 'black', strokeWidth = 2 } = shape;

  const fromShape = shapes.find(s => s.id === fromShapeId);
  const toShape = shapes.find(s => s.id === toShapeId);

  if (!fromShape || !toShape) {
    return null;
  }

  const startX = shape.fromAnchorSide
    ? anchorCoord(fromShape, shape.fromAnchorSide, 'x')
    : fromShape.x + (fromShape.width || 0) / 2;
  const startY = shape.fromAnchorSide
    ? anchorCoord(fromShape, shape.fromAnchorSide, 'y')
    : fromShape.y + (fromShape.height || 0) / 2;
  const endX = shape.toAnchorSide
    ? anchorCoord(toShape, shape.toAnchorSide, 'x')
    : toShape.x + (toShape.width || 0) / 2;
  const endY = shape.toAnchorSide
    ? anchorCoord(toShape, shape.toAnchorSide, 'y')
    : toShape.y + (toShape.height || 0) / 2;

  const controlX = shape.controlX || (startX + endX) / 2;
  const controlY = shape.controlY || (startY + endY) / 2;

  const points = [startX, startY, controlX, controlY, endX, endY];

  const handleDragMove = (e: KonvaEventObject<DragEvent>) => {
    updateShape({ id: shape.id, controlX: e.target.x(), controlY: e.target.y() });
  };

  const handleDragEnd = (e: KonvaEventObject<DragEvent>) => {
    updateShapeAndPushHistory({ id: shape.id, controlX: e.target.x(), controlY: e.target.y() });
  };

  return (
    <>
      {/* Visible Line */}
      <Line
        points={points}
        stroke={stroke}
        strokeWidth={strokeWidth}
        tension={0.5}
      />
      {/* Invisible Hit Area */}
      <Line
        points={points}
        stroke="transparent"
        strokeWidth={20} // Wider hit area
        tension={0.5}
        onClick={(e) => (onSelectWithModifier ? onSelectWithModifier(shape.id, { shiftKey: e.evt.shiftKey }) : selectShape(shape.id))}
        onTap={(e) => (onSelectWithModifier ? onSelectWithModifier(shape.id, { shiftKey: e.evt.shiftKey }) : selectShape(shape.id))}
      />
      {isSelected && (
        <Circle
          x={controlX}
          y={controlY}
          radius={5}
          fill="black"
          stroke="white"
          strokeWidth={1}
          draggable
          onDragMove={handleDragMove}
          onDragEnd={handleDragEnd}
        />
      )}
    </>
  );
};
