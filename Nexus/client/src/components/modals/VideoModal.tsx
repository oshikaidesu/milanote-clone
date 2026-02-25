import React, { useEffect } from 'react';
import ReactPlayer from 'react-player';
import { useAppStore } from '@/store/appStore';

export const VideoModal: React.FC = () => {
  const { videoModalUrl, setVideoModalUrl } = useAppStore();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setVideoModalUrl(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setVideoModalUrl]);

  if (!videoModalUrl) return null;

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        background: 'rgba(0,0,0,0.85)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}
      onClick={() => setVideoModalUrl(null)}
    >
      <div
        style={{ width: '80vw', maxWidth: 900, aspectRatio: '16/9', position: 'relative' }}
        onClick={(e) => e.stopPropagation()}
      >
        <ReactPlayer
          src={videoModalUrl}
          width="100%"
          height="100%"
          playing
          controls
        />
      </div>
      <button
        onClick={() => setVideoModalUrl(null)}
        style={{
          position: 'absolute', top: 16, right: 20,
          background: 'none', border: 'none', color: '#fff',
          fontSize: 32, cursor: 'pointer', lineHeight: 1,
        }}
      >
        ×
      </button>
    </div>
  );
};
