import React, { useEffect, useRef } from 'react';
import { Group, Rect, Text, RegularPolygon } from 'react-konva';
import { Html } from 'react-konva-utils';
import type { Shape } from '@/types/canvas';
import { useCanvasStore } from '@/store/canvasStore';

interface CommentCardProps {
  shape: Shape;
  editingShapeId: string | null;
  [key: string]: any;
}

const HEADER_HEIGHT = 28;

export const CommentCard: React.FC<CommentCardProps> = ({ shape, editingShapeId, ...props }) => {
  const { updateShapeAndPushHistory, setEditingShapeId, stageScale } = useCanvasStore();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isEditing = editingShapeId === shape.id;

  const {
    text = 'Add a comment...',
    width = 250,
    height = 100,
    backgroundColor = '#ffffff',
    stroke = '#E0E0E0',
    cornerRadius = 8,
    padding = 16,
    shadowBlur = 10,
    fontSize = 14,
    fontFamily = 'Noto Sans JP',
    author = 'User',
  } = shape;

  const bgHex = backgroundColor.replace('#', '');
  const r = parseInt(bgHex.slice(0, 2), 16) || 255;
  const g = parseInt(bgHex.slice(2, 4), 16) || 255;
  const b = parseInt(bgHex.slice(4, 6), 16) || 255;
  const textColor = (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.5 ? '#111111' : '#f5f5f5';

  const contentWidth = width - padding * 2;
  const contentHeight = height - padding * 2 - HEADER_HEIGHT;

  useEffect(() => {
    if (isEditing && textareaRef.current) {
      const el = textareaRef.current;
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, [isEditing]);

  const handleCommit = () => {
    if (!isEditing) return;
    const newText = textareaRef.current?.value ?? text;
    updateShapeAndPushHistory({ id: shape.id, text: newText });
    setEditingShapeId(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    e.stopPropagation();
    if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
      handleCommit();
    }
  };

  const tailY = height + 6;

  return (
    <Group {...props}>
      {/* 背景（常に表示） */}
      <Rect
        width={width}
        height={height}
        fill={backgroundColor}
        stroke={isEditing ? '#67a3ff' : stroke}
        strokeWidth={isEditing ? 2 : 1}
        cornerRadius={cornerRadius}
        shadowColor="rgba(0,0,0,0.1)"
        shadowBlur={shadowBlur}
        shadowOffsetX={0}
        shadowOffsetY={4}
      />
      {/* コメントバブルの尻尾 */}
      <RegularPolygon
        sides={3}
        radius={8}
        fill={backgroundColor}
        stroke={stroke}
        strokeWidth={1}
        x={padding + 12}
        y={tailY}
        rotation={180}
        shadowColor="rgba(0,0,0,0.08)"
        shadowBlur={shadowBlur}
        shadowOffsetY={2}
      />

      {/* ヘッダー: 作者 */}
      <Text
        text={author}
        fontFamily={fontFamily}
        fontSize={fontSize}
        fontStyle="bold"
        fill="#555555"
        x={padding}
        y={padding}
        width={contentWidth - 56}
        ellipsis
        listening={false}
      />
      {/* ヘッダー: ラベル */}
      <Text
        text="コメント"
        fontFamily={fontFamily}
        fontSize={11}
        fill="#999999"
        x={width - padding - 52}
        y={padding + 2}
        listening={false}
      />

      {/* 本文テキスト（非編集時） */}
      {!isEditing && (
        <Text
          text={text || ' '}
          x={padding}
          y={padding + HEADER_HEIGHT}
          width={contentWidth}
          height={contentHeight}
          fill={textColor}
          fontSize={fontSize}
          fontFamily={fontFamily}
          lineHeight={1.4}
          wrap="word"
          align="left"
          listening={false}
        />
      )}

      {/* インライン編集textarea（編集中のみ） */}
      {isEditing && (
        <Html
          groupProps={{ x: padding, y: padding + HEADER_HEIGHT }}
          divProps={{ style: { pointerEvents: 'auto' } }}
        >
          <textarea
            ref={textareaRef}
            defaultValue={text === 'Add a comment...' ? '' : text}
            onKeyDown={handleKeyDown}
            onBlur={handleCommit}
            style={{
              width: `${contentWidth / stageScale}px`,
              minHeight: `${contentHeight / stageScale}px`,
              fontSize: `${fontSize / stageScale}px`,
              fontFamily,
              color: textColor,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              resize: 'none',
              overflow: 'hidden',
              lineHeight: 1.4,
              padding: 0,
              margin: 0,
              transform: `scale(${stageScale})`,
              transformOrigin: 'top left',
            }}
          />
        </Html>
      )}
    </Group>
  );
};
