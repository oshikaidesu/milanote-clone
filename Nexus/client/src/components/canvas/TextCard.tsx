import React, { useState, useEffect, useRef } from 'react';
import { Group, Rect, Text, Image as KonvaImage } from 'react-konva';
import { Html } from 'react-konva-utils';
import type { KonvaEventObject } from 'konva/lib/Node';
import type { Shape } from '@/types/canvas';
import { useCanvasStore } from '@/store/canvasStore';
import { fetchOgp } from '@/lib/api';
import { toast } from 'sonner';
import type { Text as TextType } from 'konva/lib/shapes/Text';

const isYouTubeUrl = (url: string) => /youtube\.com|youtu\.be/i.test(url);

function getYouTubeEmbedUrl(url: string): string | null {
  try {
    const u = new URL(url);
    let videoId: string | null = null;
    if (u.hostname.includes('youtu.be')) {
      videoId = u.pathname.slice(1).split('/')[0];
    } else {
      videoId = u.searchParams.get('v');
    }
    if (!videoId) return null;
    return `https://www.youtube.com/embed/${videoId}?autoplay=0`;
  } catch {
    return null;
  }
}


const TextWithLinks = ({
  text, x, y, width, fontSize, fontFamily, fontStyle, textDecoration, align, lineHeight, textColor,
}: {
  text: string; x: number; y: number; width: number;
  fontSize: number; fontFamily: string; fontStyle: string;
  textDecoration: string; align: string; lineHeight: number; textColor: string;
}) => {
  return (
    <Text
      text={text}
      x={x}
      y={y}
      width={width}
      fill={textColor}
      fontFamily={fontFamily}
      fontSize={fontSize}
      fontStyle={fontStyle}
      textDecoration={textDecoration}
      align={align}
      lineHeight={lineHeight}
      wrap="word"
      listening={false}
    />
  );
};

const OGP_IMG_HEIGHT = (width: number) => Math.round(width * 0.5625);
const OGP_TITLE_HEIGHT = 28;
const OGP_CARD_PADDING = 8;
const OGP_GAP = 8;

const OgpRow = ({ url, data, x, y, width }: { url: string; data: { title?: string | null; description?: string | null; image?: string | null; url?: string }; x: number; y: number; width: number }) => {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const isYT = isYouTubeUrl(url);
  const embedUrl = isYT ? getYouTubeEmbedUrl(url) : null;

  useEffect(() => {
    if (isYT || !data.image) return;
    const el = new window.Image();
    el.crossOrigin = 'anonymous';
    el.src = data.image;
    el.onload = () => setImg(el);
  }, [data.image, isYT]);

  const imgH = OGP_IMG_HEIGHT(width);
  const titleText = (data.title || url).slice(0, 50);

  if (isYT && embedUrl) {
    return (
      <Group x={x} y={y} listening={false}>
        <Rect width={width} height={imgH} fill="#000" cornerRadius={6} listening={false} />
        <Html groupProps={{ x: 0, y: 0 }} divProps={{ style: { width: `${width}px`, height: `${imgH}px`, borderRadius: '6px', overflow: 'hidden', pointerEvents: 'auto' } }}>
          <iframe
            src={embedUrl}
            width={width}
            height={imgH}
            style={{ border: 'none', display: 'block', borderRadius: 6 }}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </Html>
      </Group>
    );
  }

  const cardHeight = imgH + OGP_TITLE_HEIGHT + OGP_CARD_PADDING;
  const handleClick = (e: { cancelBubble?: boolean }) => {
    e.cancelBubble = true;
    window.open(url, '_blank');
  };

  // ドメイン名をプレースホルダーとして表示
  let domain = '';
  try { domain = new URL(url).hostname.replace(/^www\./, ''); } catch { domain = url; }

  return (
    <Group x={x} y={y} onClick={handleClick} onTap={handleClick} listening={true}>
      <Rect width={width} height={cardHeight} fill="#1e1e1e" cornerRadius={6} listening={true} />
      {/* 画像エリア */}
      {img
        ? <KonvaImage image={img} x={0} y={0} width={width} height={imgH} cornerRadius={[6, 6, 0, 0]} listening={false} />
        : (
          <Group listening={false}>
            <Rect width={width} height={imgH} fill="#2d2d3a" cornerRadius={[6, 6, 0, 0]} />
            {/* グラデーション風の装飾バー */}
            <Rect x={0} y={0} width={width} height={4} fill="#6366f1" cornerRadius={[6, 6, 0, 0]} />
            {/* リンクアイコン（チェーン風） */}
            <Text
              text="🔗"
              x={0}
              y={imgH / 2 - 18}
              width={width}
              fontSize={28}
              align="center"
              listening={false}
            />
            {/* ドメイン名 */}
            <Text
              text={domain}
              x={OGP_CARD_PADDING}
              y={imgH / 2 + 14}
              width={width - OGP_CARD_PADDING * 2}
              fontSize={11}
              fontFamily="Noto Sans JP"
              fill="#9ca3af"
              align="center"
              ellipsis
              listening={false}
            />
          </Group>
        )
      }
      {/* タイトルバー */}
      <Rect x={0} y={imgH} width={width} height={OGP_TITLE_HEIGHT + OGP_CARD_PADDING} fill="#252530" cornerRadius={[0, 0, 6, 6]} listening={false} />
      <Text text={titleText} x={OGP_CARD_PADDING} y={imgH + 6} width={width - OGP_CARD_PADDING * 2} fontSize={12} fontFamily="Noto Sans JP" fill="#e5e7eb" ellipsis listening={false} />
    </Group>
  );
};

// 背景色の輝度から黒/白テキスト色を自動選択
function autoTextColor(bgHex: string): string {
  try {
    const hex = bgHex.replace('#', '');
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    // 相対輝度（W3C式）
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.5 ? '#111111' : '#f5f5f5';
  } catch {
    return '#111111';
  }
}

const defaultStyles = {
  backgroundColor: '#F9F9F9',
  stroke: '#E0E0E0',
  strokeWidth: 1,
  cornerRadius: 8,
  shadowColor: 'black',
  shadowBlur: 10,
  shadowOpacity: 0.2,
  shadowOffsetX: 0,
  shadowOffsetY: 2,
  textColor: '#333333',
  fontFamily: 'Noto Sans JP',
  fontSize: 14,
  padding: 16,
  opacity: 1,
  fontStyle: 'normal',
  textDecoration: 'normal',
  align: 'left',
};

interface TextCardProps {
  shape: Shape;
  editingShapeId: string | null;
  id: string;
  draggable: boolean;
  rotation?: number;
  onClick: (e: KonvaEventObject<MouseEvent>) => void;
  onTap: (e: KonvaEventObject<MouseEvent>) => void;
  onDragEnd: (e: KonvaEventObject<DragEvent>) => void;
  onTransformEnd: (e: KonvaEventObject<Event>) => void;
  onDblClick: (e: KonvaEventObject<MouseEvent>) => void;
}

// Konva Text ノードの実際の折り返し行数を使って textarea の高さを同期する
function syncTextareaHeight(
  el: HTMLTextAreaElement,
  textNode: import('konva/lib/shapes/Text').Text | null,
  fontSize: number,
) {
  const lineH = fontSize * 1.5;
  if (textNode) {
    // Konva Text ノードのテキストを現在の入力値に更新して行数を取得
    textNode.text(el.value);
    const lineCount = textNode.textArr?.length ?? 1;
    el.style.height = `${lineCount * lineH}px`;
  } else {
    // フォールバック：改行数のみ
    const lines = el.value.split('\n').length;
    el.style.height = `${lines * lineH}px`;
  }
}

export const TextCard: React.FC<TextCardProps> = ({ shape, editingShapeId, ...commonProps }) => {
  const { updateShape, updateShapeAndPushHistory, setEditingShapeId } = useCanvasStore();
  const textRef = useRef<TextType>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isEditing = editingShapeId === shape.id;
  const padding = shape.padding ?? defaultStyles.padding;
  const width = shape.width ?? 250;
  const height = shape.height ?? 58;

  const linkPreviews = shape.linkPreviews ? Object.entries(shape.linkPreviews) : [];
  const cardW = width - padding * 2;
  const singleCardHeight = (url: string) => {
    if (isYouTubeUrl(url)) return OGP_IMG_HEIGHT(cardW);
    return OGP_IMG_HEIGHT(cardW) + OGP_TITLE_HEIGHT + OGP_CARD_PADDING;
  };
  const OGP_TOP_GAP = 0;
  const OGP_BOTTOM_GAP = 10;
  const ogpHeight = linkPreviews.length > 0
    ? OGP_TOP_GAP + linkPreviews.reduce((sum, [url], i) => sum + singleCardHeight(url) + (i > 0 ? OGP_GAP : 0), 0) + OGP_BOTTOM_GAP
    : 0;
  const totalHeight = height + ogpHeight;

  // テキスト高さの自動調整
  // manualHeight=true の場合は縮小しないが、テキストが溢れる場合は拡張する（テキスト量が下限）
  useEffect(() => {
    const textNode = textRef.current;
    if (textNode) {
      const fontSize = shape.fontSize ?? defaultStyles.fontSize;
      const lh = 1.5;
      const lineCount = textNode.textArr?.length ?? 1;
      const textH = lineCount * fontSize * lh;
      const requiredContentHeight = textH + padding * 2;
      if (shape.manualHeight) {
        // 手動リサイズ済み：テキストが溢れる場合のみ拡張
        if (requiredContentHeight > height + 1) {
          updateShape({ id: shape.id, height: requiredContentHeight });
        }
      } else {
        // 自動モード：テキスト量に合わせて伸縮
        if (Math.abs(requiredContentHeight - height) > 1) {
          updateShape({ id: shape.id, height: requiredContentHeight });
        }
      }
    }
  }, [shape.text, width, shape.fontSize, shape.fontFamily, padding, height, shape.id, updateShape, shape.manualHeight]);

  // 編集開始時にtextareaにフォーカス＆初期高さ設定
  useEffect(() => {
    if (isEditing && textareaRef.current) {
      const el = textareaRef.current;
      syncTextareaHeight(el, textRef.current, shape.fontSize ?? defaultStyles.fontSize);
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
  }, [isEditing, shape.fontSize]);

  const handleCommit = () => {
    if (!isEditing) return;
    const text = textareaRef.current?.value ?? shape.text ?? '';
    updateShapeAndPushHistory({ id: shape.id, text });
    setEditingShapeId(null);

    // OGPフェッチ
    const rawMatches = text.match(/https?:\/\/[^\s)\]}"'>]+/g) ?? [];
    const currentUrls = new Set(
      rawMatches.map((r) => r.replace(/[.,;:!?)\]}'"]+$/, '')).filter((u) => /^https?:\/\//.test(u))
    );
    const prev = shape.linkPreviews ?? {};
    const pruned: typeof prev = {};
    for (const [u, v] of Object.entries(prev)) {
      if (currentUrls.has(u)) pruned[u] = v;
    }
    const newUrls = [...currentUrls].filter((u) => !(u in prev));
    if (newUrls.length === 0) {
      useCanvasStore.getState().updateShape({ id: shape.id, linkPreviews: pruned });
      return;
    }
    newUrls.forEach(async (url) => {
      try {
        const ogp = await fetchOgp(url);
        const s = useCanvasStore.getState().shapes.find((sh) => sh.id === shape.id);
        const cur = { ...pruned, ...(s?.linkPreviews ?? {}) };
        for (const key of Object.keys(cur)) {
          if (!currentUrls.has(key)) delete cur[key];
        }
        cur[url] = { title: ogp.title, description: ogp.description, image: ogp.image, url: ogp.url };
        useCanvasStore.getState().updateShape({ id: shape.id, linkPreviews: { ...cur } });
      } catch (err) {
        console.warn('OGP取得失敗:', url, err);
        toast.error(`OGP取得に失敗しました: ${url}`);
      }
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    e.stopPropagation();
    if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
      handleCommit();
    }
  };

  const placeholders = ['New Text Card', 'Add a comment...', 'Heading', 'Sticky note...', 'Plain Text'];
  const displayText = placeholders.includes(shape.text ?? '') ? '' : (shape.text ?? '');

  const fontSize = shape.fontSize ?? defaultStyles.fontSize;
  const fontFamily = shape.fontFamily ?? defaultStyles.fontFamily;
  const bgColor = shape.backgroundColor ?? defaultStyles.backgroundColor;
  const textColor = autoTextColor(bgColor);

  return (
    <Group
      width={width}
      height={totalHeight}
      opacity={shape.opacity ?? defaultStyles.opacity}
      {...commonProps}
    >
      {/* 背景カード（編集中も常に表示） */}
      <Rect
        width={width}
        height={totalHeight}
        fill={bgColor}
        stroke={isEditing ? '#67a3ff' : (shape.stroke ?? defaultStyles.stroke)}
        strokeWidth={isEditing ? 2 : defaultStyles.strokeWidth}
        cornerRadius={shape.cornerRadius ?? defaultStyles.cornerRadius}
        shadowColor={defaultStyles.shadowColor}
        shadowBlur={shape.shadowBlur ?? defaultStyles.shadowBlur}
        shadowOpacity={defaultStyles.shadowOpacity}
        shadowOffsetX={defaultStyles.shadowOffsetX}
        shadowOffsetY={defaultStyles.shadowOffsetY}
      />

      {/* 高さ計算用の透明Text */}
      <Text
        ref={textRef}
        text={shape.text ?? ''}
        width={width - padding * 2}
        x={padding}
        y={padding}
        fill="transparent"
        fontFamily={fontFamily}
        fontSize={fontSize}
        fontStyle={shape.fontStyle ?? defaultStyles.fontStyle}
        textDecoration={shape.textDecoration ?? defaultStyles.textDecoration}
        align={shape.align ?? defaultStyles.align}
        lineHeight={1.5}
        listening={false}
        wrap="word"
      />

      {/* 通常表示テキスト（編集中は非表示） */}
      {!isEditing && (
        <TextWithLinks
          text={shape.text ?? ''}
          x={padding}
          y={padding}
          width={width - padding * 2}
          fontSize={fontSize}
          fontFamily={fontFamily}
          fontStyle={shape.fontStyle ?? defaultStyles.fontStyle}
          textDecoration={shape.textDecoration ?? defaultStyles.textDecoration}
          align={shape.align ?? defaultStyles.align}
          lineHeight={1.5}
          textColor={textColor}
        />
      )}

      {/* インライン編集textarea（編集中のみ） */}
      {isEditing && (
        <Html
          groupProps={{ x: padding, y: padding }}
          divProps={{ style: { pointerEvents: 'auto' } }}
        >
          <textarea
            ref={textareaRef}
            defaultValue={displayText}
            onKeyDown={handleKeyDown}
            onBlur={handleCommit}
            onChange={(e) => {
              syncTextareaHeight(e.target, textRef.current, fontSize);
            }}
            style={{
              width: `${width - padding * 2}px`,
              minHeight: `${height - padding * 2}px`,
              fontSize: `${fontSize}px`,
              fontFamily,
              color: textColor,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              resize: 'none',
              overflow: 'hidden',
              lineHeight: `${fontSize * 1.5}px`,
              padding: 0,
              margin: 0,
              textAlign: (shape.align ?? 'left') as 'left' | 'center' | 'right',
              boxSizing: 'content-box',
            }}
          />
        </Html>
      )}

      {/* OGPプレビュー */}
      {linkPreviews.map(([url, data], i) => {
        const prevCardsHeight = linkPreviews
          .slice(0, i)
          .reduce((sum, [u]) => sum + singleCardHeight(u) + OGP_GAP, 0);
        return (
          <OgpRow
            key={url}
            url={url}
            data={data}
            x={padding}
            y={height + OGP_TOP_GAP + prevCardsHeight}
            width={cardW}
          />
        );
      })}

    </Group>
  );
};
