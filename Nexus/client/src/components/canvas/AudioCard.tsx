import React, { useState, useEffect, useCallback } from 'react';
import { Group, Rect } from 'react-konva';
import { Html } from 'react-konva-utils';
import type { KonvaEventObject } from 'konva/lib/Node';
import type { Shape } from '@/types/canvas';
import { downloadAudio } from '@/lib/api';

interface AudioCardProps {
  shape: Shape;
  isSelected: boolean;
  onSelect: (e: KonvaEventObject<MouseEvent>) => void;
  onDragEnd: (e: KonvaEventObject<DragEvent>) => void;
}

function formatTime(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function getAudio(shapeId: string): HTMLAudioElement | null {
  return document.getElementById(`audio-${shapeId}`) as HTMLAudioElement | null;
}

export const AudioCard: React.FC<AudioCardProps> = ({ shape, isSelected, onSelect, onDragEnd }) => {
  const width = shape.width ?? 320;
  const height = shape.height ?? 100;
  const audioId = `audio-${shape.id}`;

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // <audio> 要素をマウント時に document.body に追加、アンマウント時に削除
  useEffect(() => {
    const existing = document.getElementById(audioId);
    if (!existing) {
      const el = document.createElement('audio');
      el.id = audioId;
      el.preload = 'metadata';
      el.style.display = 'none';
      document.body.appendChild(el);
    }
    return () => {
      const el = document.getElementById(audioId);
      if (el) {
        (el as HTMLAudioElement).pause();
        el.remove();
      }
    };
  }, [audioId]);

  // src が変わったら load() して duration を取得
  useEffect(() => {
    const audio = getAudio(shape.id);
    if (!audio) return;

    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);

    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onMeta = () => {
      if (isFinite(audio.duration)) setDuration(audio.duration);
    };
    const onEnded = () => setIsPlaying(false);

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('durationchange', onMeta);
    audio.addEventListener('ended', onEnded);

    audio.src = shape.mp3Url ?? '';
    audio.load();

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('durationchange', onMeta);
      audio.removeEventListener('ended', onEnded);
    };
  }, [shape.id, shape.mp3Url]);

  const togglePlay = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    const audio = getAudio(shape.id);
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().catch(() => setIsPlaying(false));
      setIsPlaying(true);
    }
  }, [shape.id, isPlaying]);

  const handleSeek = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = getAudio(shape.id);
    if (!audio) return;
    const val = Number(e.target.value);
    audio.currentTime = val;
    setCurrentTime(val);
  }, [shape.id]);

  const handleDownload = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    const filename = shape.wavFilename ?? shape.mp3Filename;
    const originalName = shape.audioOriginalName ?? filename ?? 'audio';
    if (filename) downloadAudio(filename, originalName);
  }, [shape]);

  const displayName = shape.audioOriginalName ?? 'audio';

  const forwardWheel = (e: React.WheelEvent) => {
    const canvas = document.querySelector('canvas');
    if (canvas) canvas.dispatchEvent(new WheelEvent('wheel', {
      bubbles: true, cancelable: true,
      deltaY: e.deltaY, deltaX: e.deltaX,
      ctrlKey: e.ctrlKey, metaKey: e.metaKey,
      clientX: e.clientX, clientY: e.clientY,
    }));
  };

  // ファイル名行での mousedown を canvas に転送して Konva のドラッグを開始させる
  const forwardMouseDown = (e: React.MouseEvent) => {
    const canvas = document.querySelector('canvas');
    if (canvas) canvas.dispatchEvent(new MouseEvent('mousedown', {
      bubbles: true, cancelable: true,
      clientX: e.clientX, clientY: e.clientY,
      button: e.button, buttons: e.buttons,
    }));
  };

  return (
    <Group
      x={shape.x}
      y={shape.y}
      draggable
      onClick={onSelect}
      onTap={onSelect}
      onDragEnd={onDragEnd}
    >
      <Rect
        width={width}
        height={height}
        fill={shape.fill || '#1e1e2e'}
        cornerRadius={10}
        stroke={isSelected ? '#6366f1' : 'transparent'}
        strokeWidth={2}
        shadowBlur={shape.shadowBlur ?? 4}
        shadowColor="rgba(0,0,0,0.3)"
      />
      <Html
        divProps={{
          style: {
            width: `${width}px`,
            height: `${height}px`,
            overflow: 'hidden',
            pointerEvents: 'none',
          },
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            boxSizing: 'border-box',
            padding: '10px 14px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            fontFamily: 'Noto Sans JP, sans-serif',
            color: '#e2e8f0',
            userSelect: 'none',
          }}
        >
          {/* ファイル名（ドラッグハンドル） */}
          <div
            style={{ display: 'flex', alignItems: 'center', gap: 6, overflow: 'hidden', pointerEvents: 'auto', cursor: 'grab', borderRadius: 4, padding: '2px 4px', margin: '-2px -4px', transition: 'background 0.15s' }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLDivElement).style.background = 'rgba(255,255,255,0.08)'; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}
            onMouseDown={forwardMouseDown}
            onWheel={forwardWheel}
          >
            <span style={{ fontSize: 14, opacity: 0.7 }}>♪</span>
            <span style={{
              fontSize: 13,
              fontWeight: 600,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              flex: 1,
            }}>
              {displayName}
            </span>
          </div>

          {/* 波形 + シークバー */}
          <div
            style={{ position: 'relative', pointerEvents: 'auto', cursor: 'pointer' }}
            onWheel={forwardWheel}
          >
            {shape.waveformUrl ? (
              <>
                {/* 波形画像（常にフル表示） */}
                <img
                  src={shape.waveformUrl}
                  alt="waveform"
                  style={{ width: '100%', height: 48, objectFit: 'fill', display: 'block', borderRadius: 4 }}
                  draggable={false}
                />
                {/* 未再生部分に暗いオーバーレイ */}
                <div style={{
                  position: 'absolute', top: 0,
                  left: `${duration > 0 ? (currentTime / duration) * 100 : 0}%`,
                  right: 0, height: '100%',
                  background: 'rgba(0,0,0,0.6)',
                  borderRadius: '0 4px 4px 0',
                  pointerEvents: 'none',
                }} />
                {/* 透明シークバーでクリック/ドラッグ */}
                <input
                  type="range"
                  min={0}
                  max={duration > 0 ? duration : 1}
                  step={0.01}
                  value={currentTime}
                  onChange={handleSeek}
                  style={{
                    position: 'absolute', top: 0, left: 0,
                    width: '100%', height: '100%',
                    opacity: 0, cursor: 'pointer', margin: 0,
                  }}
                />
              </>
            ) : (
              <input
                type="range"
                min={0}
                max={duration > 0 ? duration : 1}
                step={0.01}
                value={currentTime}
                onChange={handleSeek}
                style={{ width: '100%', height: 4, accentColor: '#6366f1', cursor: 'pointer' }}
              />
            )}
          </div>

          {/* 再生コントロール */}
          <div
            style={{ display: 'flex', alignItems: 'center', gap: 8, pointerEvents: 'auto' }}
            onWheel={forwardWheel}
          >
            <button
              onClick={togglePlay}
              style={{
                background: '#6366f1',
                border: 'none',
                borderRadius: '50%',
                width: 28,
                height: 28,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                color: '#fff',
                fontSize: 11,
              }}
            >
              {isPlaying ? '⏸' : '▶'}
            </button>

            <span style={{ fontSize: 11, opacity: 0.7, flex: 1 }}>
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
          </div>

          {/* ダウンロードボタン */}
          <div
            style={{ display: 'flex', justifyContent: 'flex-end', pointerEvents: 'auto' }}
            onWheel={forwardWheel}
          >
            <button
              onClick={handleDownload}
              style={{
                background: 'transparent',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: 4,
                padding: '2px 8px',
                cursor: 'pointer',
                color: '#e2e8f0',
                fontSize: 11,
              }}
            >
              ↓ ダウンロード
            </button>
          </div>
        </div>
      </Html>
    </Group>
  );
};
