import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Picker from '@emoji-mart/react';
import data from '@emoji-mart/data/sets/15/twitter.json';
import { useCanvasStore } from '@/store/canvasStore';
import { useAuthStore } from '@/store/authStore';
import type { Shape } from '@/types/canvas';

/** 絵文字文字列 → Twemoji CDN の画像URL */
function twemojiUrl(emoji: string): string {
  const codePoints = [...emoji]
    .map(c => c.codePointAt(0)!.toString(16))
    .filter(cp => cp !== 'fe0f'); // variation selector を除外
  return `https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/${codePoints.join('-')}.svg`;
}

interface ReactionOverlayProps {
  shapes: Shape[];
}

/**
 * キャンバス上の全シェイプのリアクションバーを
 * DOM レベル（Konva の外）でまとめてレンダリングする。
 * stageRef からスクリーン座標を計算して position:fixed で配置。
 */
export const ReactionOverlay: React.FC<ReactionOverlayProps> = ({ shapes }) => {
  const { toggleReaction, stageRef, stageScale, stageX, stageY } = useCanvasStore();
  const user = useAuthStore((s) => s.user);
  const [pickerTarget, setPickerTarget] = useState<{ shapeId: string; screenX: number; screenY: number } | null>(null);
  const pickerRef = useRef<HTMLDivElement>(null);

  const userId = user?.id ?? null;
  const isLoggedIn = !!userId;

  useEffect(() => {
    if (!pickerTarget) return;
    const handler = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerTarget(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [pickerTarget]);

  const handlePickerSelect = (e: { native: string }) => {
    if (!userId || !pickerTarget) return;
    toggleReaction(pickerTarget.shapeId, e.native, userId);
    setPickerTarget(null);
  };

  const stage = stageRef?.current;
  if (!stage) return null;

  const container = stage.container();
  const containerRect = container.getBoundingClientRect();

  // キャンバス座標 → スクリーン座標
  const toScreen = (cx: number, cy: number) => ({
    x: containerRect.left + cx * stageScale + stageX,
    y: containerRect.top + cy * stageScale + stageY,
  });

  const targets = shapes.filter(s => s.type === 'text' || s.type === 'image' || s.type === 'audio');

  return createPortal(
    <>
      {targets.map(s => {
        const reactions = s.reactions ?? {};
        const entries = Object.entries(reactions);
        const hasReactions = entries.length > 0;
        if (!hasReactions && !isLoggedIn) return null;

        let shapeH = s.height ?? 60;
        if (s.subType === 'comment') shapeH += 14;
        // TextCard に OGP プレビューがある場合は ogpHeight 分を加算
        if (s.type === 'text' && s.linkPreviews) {
          const cardW = (s.width ?? 250) - (s.padding ?? 16) * 2;
          const OGP_IMG_H = (w: number) => Math.round(w * 0.5625);
          const OGP_TITLE_H = 28;
          const OGP_CARD_PAD = 8;
          const OGP_GAP = 8;
          const entries = Object.entries(s.linkPreviews);
          if (entries.length > 0) {
            const isYT = (url: string) => /youtube\.com|youtu\.be/i.test(url);
            const singleH = (url: string) =>
              isYT(url) ? OGP_IMG_H(cardW) : OGP_IMG_H(cardW) + OGP_TITLE_H + OGP_CARD_PAD;
            shapeH += entries.reduce(
              (sum, [url], i) => sum + singleH(url) + (i > 0 ? OGP_GAP : 0),
              10 // OGP_BOTTOM_GAP
            );
          }
        }

        const { x: sx, y: sy } = toScreen(s.x, s.y + shapeH + 4);

        return (
          <div
            key={s.id}
            style={{
              position: 'fixed',
              left: sx,
              top: sy,
              display: 'flex',
              flexWrap: 'wrap',
              gap: 4,
              alignItems: 'center',
              pointerEvents: 'auto',
              zIndex: 40,
            }}
            onMouseDown={e => e.stopPropagation()}
          >
            {/* 既存リアクションバッジ */}
            {entries.map(([emoji, users]) => {
              const reacted = userId ? users.includes(userId) : false;
              return (
                <button
                  key={emoji}
                  title={users.join(', ')}
                  onClick={e => {
                    e.stopPropagation();
                    if (userId) toggleReaction(s.id, emoji, userId);
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                    padding: '2px 7px',
                    borderRadius: 12,
                    border: `1.5px solid ${reacted ? '#67a3ff' : '#d1d5db'}`,
                    background: reacted ? 'rgba(103,163,255,0.18)' : 'rgba(255,255,255,0.92)',
                    cursor: isLoggedIn ? 'pointer' : 'default',
                    fontSize: 13 * stageScale,
                    lineHeight: 1,
                    backdropFilter: 'blur(4px)',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <img
                    src={twemojiUrl(emoji)}
                    alt={emoji}
                    style={{ width: 14 * stageScale, height: 14 * stageScale, display: 'inline-block' }}
                    draggable={false}
                  />
                  <span style={{ fontSize: 11 * stageScale, color: reacted ? '#2563eb' : '#555' }}>
                    {users.length}
                  </span>
                </button>
              );
            })}

            {/* ＋ボタン */}
            {isLoggedIn && (
              <button
                onClick={e => {
                  e.stopPropagation();
                  setPickerTarget({ shapeId: s.id, screenX: sx, screenY: sy });
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 26 * stageScale,
                  height: 22 * stageScale,
                  borderRadius: 11,
                  border: '1.5px solid #d1d5db',
                  background: 'rgba(255,255,255,0.92)',
                  cursor: 'pointer',
                  fontSize: 14 * stageScale,
                  color: '#666',
                  backdropFilter: 'blur(4px)',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
                }}
                title="リアクションを追加"
              >
                +
              </button>
            )}
          </div>
        );
      })}

      {/* EmojiPicker（ボタンの真下。画面下端で収まらない場合は上に出す） */}
      {pickerTarget && (() => {
        const PICKER_H = 150;
        const PICKER_W = 200;
        const margin = 8;
        const belowY = pickerTarget.screenY + 30;
        const fitsBelow = belowY + PICKER_H + margin <= window.innerHeight;
        const top = fitsBelow ? belowY : pickerTarget.screenY - PICKER_H - 30;
        const left = Math.min(pickerTarget.screenX, window.innerWidth - PICKER_W - margin);
        return (
        <div
          ref={pickerRef}
          style={{
            position: 'fixed',
            left,
            top,
            zIndex: 45,
          }}
        >
          <Picker
            data={data}
            set="twitter"
            onEmojiSelect={handlePickerSelect}
            theme="light"
            locale="ja"
            previewPosition="none"
            skinTonePosition="none"
            navPosition="none"
            perLine={5}
            emojiSize={20}
            emojiButtonSize={28}
            maxFrequentRows={1}
            style={{
              '--em-emoji-picker-height': '220px',
              '--em-emoji-picker-width': '220px',
              boxShadow: '0 4px 16px rgba(0,0,0,0.15)',
              borderRadius: '8px',
            } as React.CSSProperties}
          />
        </div>
        );
      })()}
    </>,
    document.body
  );
};
