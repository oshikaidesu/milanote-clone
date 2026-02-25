import React from 'react';
import { Group, Text } from 'react-konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import type { Shape } from '@/types/canvas';

interface EmojiShapeProps {
  shape: Shape;
  id: string;
  draggable: boolean;
  rotation?: number;
  onClick: (e: KonvaEventObject<MouseEvent>) => void;
  onTap: (e: KonvaEventObject<MouseEvent>) => void;
  onDragEnd: (e: KonvaEventObject<DragEvent>) => void;
  onTransformEnd: (e: KonvaEventObject<Event>) => void;
  onDblClick?: (e: KonvaEventObject<MouseEvent>) => void;
  [key: string]: unknown;
}

export const EmojiShape: React.FC<EmojiShapeProps> = ({ shape, ...commonProps }) => {
  const fontSize = shape.fontSize ?? 48;
  const emoji = shape.emoji ?? '😀';

  return (
    <Group
      width={shape.width ?? fontSize}
      height={shape.height ?? fontSize}
      {...commonProps}
    >
      <Text
        text={emoji}
        fontSize={fontSize}
        width={shape.width ?? fontSize}
        height={shape.height ?? fontSize}
        align="center"
        verticalAlign="middle"
        listening={false}
      />
    </Group>
  );
};
