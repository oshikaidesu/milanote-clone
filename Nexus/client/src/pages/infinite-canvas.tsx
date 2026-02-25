import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useParams } from 'react-router-dom';
import { Stage, Layer, Rect, Arrow, Transformer, Line, Text, Group, Image as KonvaImage } from 'react-konva';
import type { KonvaEventObject, NodeConfig } from 'konva/lib/Node';
import type { Transformer as TransformerType } from 'konva/lib/shapes/Transformer';
import Konva from 'konva';
import { useCanvasStore } from '../store/canvasStore';
import { useAppStore } from '../store/appStore';
import { useAuthStore } from '../store/authStore';
import { TextCard } from '@/components/canvas/TextCard';
import { CommentCard } from '@/components/canvas/CommentCard';
import { ChecklistCard } from '@/components/canvas/ChecklistCard';
import { Table } from '@/components/canvas/Table';
import { Connector } from '@/components/canvas/Connector';
import { AudioCard } from '@/components/canvas/AudioCard';
import { EmojiShape } from '@/components/canvas/EmojiShape';
import { ReactionOverlay } from '@/components/canvas/ReactionBar';
import { ConnectionAnchors } from '@/components/canvas/ConnectionAnchors';
import { useCanvasInit } from '@/hooks/useCanvasInit';
import { useCanvasKeyboard } from '@/hooks/useCanvasKeyboard';
import { useCanvasAutoSave } from '@/hooks/useCanvasAutoSave';
import { useCanvasDragDrop } from '@/hooks/useCanvasDragDrop';
import type { Shape, ShapeType, ChecklistItem, TableCell } from '@/types/canvas';

export type { Shape, ShapeType, ChecklistItem, TableCell };

// Define a type for the common props to avoid using `any`
type CommonShapeProps = NodeConfig & {
    onDragEnd: (e: KonvaEventObject<DragEvent>) => void;
    onTransformEnd: (e: KonvaEventObject<Event>) => void;
    onClick: (e: KonvaEventObject<MouseEvent>) => void;
    onTap: (e: KonvaEventObject<MouseEvent>) => void;
    onDblClick: (e: KonvaEventObject<MouseEvent>) => void;
};

/** 画像右クリックメニュー */
const ImageContextMenu = ({
  x, y, onDownload, onClose,
}: { x: number; y: number; onDownload: () => void; onClose: () => void }) => {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      // メニュー内のクリックは無視
      if (menuRef.current && menuRef.current.contains(e.target as Node)) return;
      onClose();
    };
    const id = setTimeout(() => {
      window.addEventListener('mousedown', handler, true);
      window.addEventListener('contextmenu', handler, true);
    }, 50);
    return () => {
      clearTimeout(id);
      window.removeEventListener('mousedown', handler, true);
      window.removeEventListener('contextmenu', handler, true);
    };
  }, [onClose]);

  return (
    <div
      ref={menuRef}
      style={{
        position: 'fixed', top: y, left: x, zIndex: 9999,
        background: '#fff', border: '1px solid #e5e7eb',
        borderRadius: 6, boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
        padding: '4px 0', minWidth: 160,
        fontFamily: 'sans-serif', fontSize: 14, color: '#111',
      }}
      onContextMenu={e => e.preventDefault()}
    >
      <button
        style={{
          display: 'block', width: '100%', textAlign: 'left',
          padding: '8px 16px', background: 'none', border: 'none',
          cursor: 'pointer', fontSize: 14, color: '#111',
        }}
        onMouseEnter={e => (e.currentTarget.style.background = '#f3f4f6')}
        onMouseLeave={e => (e.currentTarget.style.background = 'none')}
        onClick={() => { onDownload(); onClose(); }}
      >
        ダウンロード
      </button>
    </div>
  );
};

const URLImage = ({
  shape, commonProps, onContextMenu,
}: {
  shape: Shape;
  commonProps: Partial<CommonShapeProps>;
  onContextMenu?: (e: KonvaEventObject<MouseEvent>) => void;
}) => {
    const [image, setImage] = useState<HTMLImageElement | null>(null);

    useEffect(() => {
        if (!shape.src) return;
        const img = new window.Image();
        img.crossOrigin = 'anonymous';
        img.src = shape.src;
        img.onload = () => {
            setImage(img);
        };
    }, [shape.src]);

    if (!image) {
        return null;
    }

    return (
        <KonvaImage
            {...commonProps}
            image={image}
            width={shape.width}
            height={shape.height}
            onContextMenu={onContextMenu}
        />
    );
};


const InfiniteCanvas = () => {
  const gridSize = 20;
  const getSnapPosition = (pos: number) => Math.round(pos / gridSize) * gridSize;
  const { id: canvasId } = useParams<{ id: string }>();
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [isLoading, setIsLoading] = useState(true);

  const { 
    shapes, 
    addShape, 
    deleteShape, 
    selectedIds, 
    selectShape, 
    setSelection,
    toggleSelection,
    mode, 
    strokeColor, 
    strokeWidth, 
    backgroundColor, 
    stageScale, 
    stageX, 
    stageY,
    setStage, 
    backgroundPattern,
    moveSelectedShape,
    updateShapeAndPushHistory,
    updateShapesAndPushHistory,
    editingShapeId,
    setEditingShapeId,
    setStageRef,
    setMode,
  } = useCanvasStore();
  const { triggerAddComment } = useAppStore();
  const { user } = useAuthStore();

  useCanvasInit(canvasId, containerRef, setDimensions, setIsLoading, isLoading, dimensions);
  useCanvasKeyboard();
  useCanvasAutoSave(canvasId, isLoading);
  const { handleDrop } = useCanvasDragDrop(containerRef, stageX, stageY, stageScale);

  // Refs for pinch-to-zoom
  const lastDist = useRef(0);

  // Effect to add a comment when triggered from the header（stageScale を依存に含めない＝ズームで再実行されず複製しない）
  useEffect(() => {
    if (triggerAddComment <= 0) return;

    const { stageScale: s, stageX: sx, stageY: sy } = useCanvasStore.getState();
    const newPos = {
      x: (dimensions.width / 2 - sx) / s,
      y: (dimensions.height / 2 - sy) / s,
    };

    const newShape: Shape = {
      id: String(Date.now()),
      type: 'text',
      subType: 'comment',
      x: newPos.x - 125,
      y: newPos.y - 50,
      width: 250,
      height: 100,
      text: 'Add a comment...',
      author: user?.name || 'User',
      fontSize: 14,
      backgroundColor: '#ffffff',
      stroke: '#E0E0E0',
      cornerRadius: 8,
      padding: 16,
      shadowBlur: 10,
      textColor: '#333333',
      fill: '#333333',
    };
    addShape(newShape);
  }, [triggerAddComment, addShape, dimensions, user]); // stageScale/stageX/stageY を外し、effect 内で getState() で取得


  const [currentLine, setCurrentLine] = useState<Shape | null>(null);
  const [isErasing, setIsErasing] = useState(false);
  const [drawingConnector, setDrawingConnector] = useState<{ from: string; to: { x: number; y: number } } | null>(null);
  const [hoveredShapeId, setHoveredShapeId] = useState<string | null>(null);
  const [connectingFrom, setConnectingFrom] = useState<{ shapeId: string; anchorSide: 'top' | 'bottom' | 'left' | 'right' } | null>(null);
  // React state 更新の非同期性を回避するための ref
  const connectingFromRef = useRef<{ shapeId: string; anchorSide: 'top' | 'bottom' | 'left' | 'right' } | null>(null);
  const [selectionRect, setSelectionRect] = useState<{ startX: number; startY: number; currentX: number; currentY: number } | null>(null);
  const [imageMenu, setImageMenu] = useState<{ x: number; y: number; shape: Shape } | null>(null);

  const trRef = useRef<TransformerType>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const shapeRefs = useRef<(Konva.Node | null)[]>([]);
  const dragRafRef = useRef<number | null>(null);
  // アンカーアイコンにホバー中は hoveredShapeId をクリアしない
  const anchorHoveredRef = useRef(false);

  // Set the stage ref in the global store
  useEffect(() => {
    setStageRef(stageRef);
  }, [setStageRef]);

  useEffect(() => {
    if (selectedIds.length > 0 && trRef.current) {
      const selectedNodes = selectedIds
        .map((id) => shapeRefs.current.find((node) => node?.id() === id))
        .filter((n): n is Konva.Node => n != null);
      trRef.current.nodes(selectedNodes);
      trRef.current.getLayer()?.batchDraw();
    } else {
      trRef.current?.nodes([]);
      trRef.current?.getLayer()?.batchDraw();
    }
  }, [selectedIds]);


  const backgroundStyle = React.useMemo(() => {
    const style: React.CSSProperties = { backgroundColor };
    const dotColor = 'rgba(0,0,0,0.1)';
    const lineColor = 'rgba(0,0,0,0.07)';

    if (backgroundPattern === 'dotted') {
      style.backgroundImage = `radial-gradient(${dotColor} 1px, transparent 1px)`;
      style.backgroundSize = `20px 20px`;
    } else if (backgroundPattern === 'lined') {
      style.backgroundImage = `linear-gradient(to bottom, ${lineColor} 1px, transparent 1px)`;
      style.backgroundSize = `100% 20px`;
    }
    return style;
  }, [backgroundColor, backgroundPattern]);


  const handleWheel = (e: KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const scaleBy = 1.05;
    const stage = e.target.getStage();
    if (!stage) return;
    const oldScale = stage.scaleX();
    const pointer = stage.getPointerPosition();
    if (!pointer) return;
    const mousePointTo = {
      x: pointer.x / oldScale - stageX / oldScale,
      y: pointer.y / oldScale - stageY / oldScale,
    };
    const newScale = e.evt.deltaY > 0 ? oldScale * scaleBy : oldScale / scaleBy;
    setStage({
      scale: newScale,
      x: -(mousePointTo.x - pointer.x / newScale) * newScale,
      y: -(mousePointTo.y - pointer.y / newScale) * newScale,
    });
  };

  const handleStageDragEnd = (e: KonvaEventObject<DragEvent>) => {
    // only update stage position if the drag was directly on the stage
    if (e.target === e.currentTarget) {
      if (mode === 'select') {
        setStage({ x: e.target.x(), y: e.target.y() });
      }
    }
  };

  const getShapeNode = (node: Konva.Node): Konva.Node | null => {
    if (node.id() && shapes.some(s => s.id === node.id())) {
        return node;
    }
    if (node.parent) {
        return getShapeNode(node.parent);
    }
    return null;
  };

  /** アンカーサイドに対応する座標を返す */
  const anchorCoord = (shape: Shape, side: 'top' | 'bottom' | 'left' | 'right', axis: 'x' | 'y'): number => {
    const x = shape.x;
    const y = shape.y;
    const w = shape.width ?? 0;
    const h = shape.height ?? 0;
    if (side === 'top')    return axis === 'x' ? x + w / 2 : y;
    if (side === 'bottom') return axis === 'x' ? x + w / 2 : y + h;
    if (side === 'left')   return axis === 'x' ? x : y + h / 2;
    return axis === 'x' ? x + w : y + h / 2;
  };

  /** 始点座標に最も近いアンカーサイドを返す */
  const nearestAnchorSide = (shape: Shape, fromX: number, fromY: number): 'top' | 'bottom' | 'left' | 'right' => {
    const sides = ['top', 'bottom', 'left', 'right'] as const;
    let best: 'top' | 'bottom' | 'left' | 'right' = 'top';
    let bestDist = Infinity;
    for (const side of sides) {
      const ax = anchorCoord(shape, side, 'x');
      const ay = anchorCoord(shape, side, 'y');
      const d = Math.hypot(ax - fromX, ay - fromY);
      if (d < bestDist) { bestDist = d; best = side; }
    }
    return best;
  };

  /** draw.io 風：アンカー円からドラッグ開始 */
  const handleAnchorMouseDown = (
    side: 'top' | 'bottom' | 'left' | 'right',
    anchorX: number,
    anchorY: number,
    _e: KonvaEventObject<MouseEvent>,
  ) => {
    const sourceId = selectedIds[0] ?? hoveredShapeId;
    if (!sourceId) return;
    const cf = { shapeId: sourceId, anchorSide: side };
    connectingFromRef.current = cf;
    setConnectingFrom(cf);
    setDrawingConnector({ from: sourceId, to: { x: anchorX, y: anchorY } });

    // cancelBubble で Stage の mousemove/mouseup が届かない場合に備え
    // window レベルでもドラッグを追跡する
    const stage = stageRef.current;
    if (!stage) return;

    const onWindowMouseMove = (ev: MouseEvent) => {
      const stageBox = stage.container().getBoundingClientRect();
      const scaleX = stage.scaleX();
      const scaleY = stage.scaleY();
      const x = (ev.clientX - stageBox.left - stage.x()) / scaleX;
      const y = (ev.clientY - stageBox.top  - stage.y()) / scaleY;
      setDrawingConnector({ from: sourceId, to: { x, y } });
    };

    const onWindowMouseUp = (ev: MouseEvent) => {
      window.removeEventListener('mousemove', onWindowMouseMove);
      window.removeEventListener('mouseup',   onWindowMouseUp);

      // ドロップ先のシェイプを Konva の getIntersection で探す
      const stageBox = stage.container().getBoundingClientRect();
      const pointerPos = {
        x: ev.clientX - stageBox.left,
        y: ev.clientY - stageBox.top,
      };
      const targetNode = stage.getIntersection(pointerPos);
      const shapeNode = targetNode ? getShapeNode(targetNode) : null;

      if (shapeNode) {
        const toShape = shapes.find(s => s.id === shapeNode.id());
        const fromShape = shapes.find(s => s.id === sourceId);
        if (toShape && fromShape && toShape.id !== sourceId) {
          const startX = anchorCoord(fromShape, side, 'x');
          const startY = anchorCoord(fromShape, side, 'y');
          const toSide = nearestAnchorSide(toShape, startX, startY);
          const endX = anchorCoord(toShape, toSide, 'x');
          const endY = anchorCoord(toShape, toSide, 'y');
          addShape({
            id: String(Date.now()),
            type: 'connector',
            fromShapeId: sourceId,
            toShapeId: toShape.id,
            fromAnchorSide: side,
            toAnchorSide: toSide,
            stroke: strokeColor,
            strokeWidth: strokeWidth,
            fill: '',
            x: 0,
            y: 0,
            shadowBlur: 0,
            controlX: (startX + endX) / 2,
            controlY: (startY + endY) / 2,
          });
        }
      }

      connectingFromRef.current = null;
      setConnectingFrom(null);
      setDrawingConnector(null);
    };

    window.addEventListener('mousemove', onWindowMouseMove);
    window.addEventListener('mouseup',   onWindowMouseUp);
  };

  const handleMouseDown = (e: KonvaEventObject<MouseEvent | TouchEvent>) => {
    // This function is now only for mouse down events.
    // Touch events are handled by handleTouchStart.
    if ('touches' in e.evt) return;

    if (mode === 'connector') {
      const shapeNode = getShapeNode(e.target);
      if (shapeNode) {
        const fromShape = shapes.find(s => s.id === shapeNode.id());
        if(fromShape) {
            setDrawingConnector({ from: fromShape.id, to: { x: fromShape.x, y: fromShape.y } });
        }
      }
      return;
    }

    if (mode === 'erase') {
        setIsErasing(true);
    }

    if (mode === 'select') {
      const clickedOnEmpty = e.target === e.target.getStage();
      if (clickedOnEmpty) {
        selectShape(null);
      }
      return;
    }
    if (mode === 'rangeSelect') {
      const clickedOnEmpty = e.target === e.target.getStage();
      if (clickedOnEmpty) {
        const stage = e.target.getStage();
        const pos = stage?.getPointerPosition();
        if (stage && pos) {
          const x = (pos.x - stage.x()) / stage.scaleX();
          const y = (pos.y - stage.y()) / stage.scaleY();
          setSelectionRect({ startX: x, startY: y, currentX: x, currentY: y });
        }
      }
      return;
    }

    if (mode === 'draw') {
      const stage = e.target.getStage();
      if (!stage) return;
      const pos = stage.getPointerPosition();
      if (!pos) return;

      const newPos = {
        x: (pos.x - stage.x()) / stage.scaleX(),
        y: (pos.y - stage.y()) / stage.scaleY(),
      };

      setCurrentLine({
        id: String(Date.now()),
        type: 'line',
        points: [newPos.x, newPos.y],
        x: 0,
        y: 0,
        fill: strokeColor,
        stroke: strokeColor,
        strokeWidth: strokeWidth,
        shadowBlur: 0,
      });
    }
  };

  const handleMouseMove = (e: KonvaEventObject<MouseEvent | TouchEvent>) => {
    if ('touches' in e.evt) return;

    if (selectionRect && mode === 'rangeSelect') {
      const stage = e.target.getStage();
      const pos = stage?.getPointerPosition();
      if (stage && pos) {
        const x = (pos.x - stage.x()) / stage.scaleX();
        const y = (pos.y - stage.y()) / stage.scaleY();
        setSelectionRect((prev) => prev ? { ...prev, currentX: x, currentY: y } : null);
      }
      return;
    }

    // アンカードラッグ中のプレビュー更新（ref で即座に判定）
    if (connectingFromRef.current && drawingConnector) {
      const stage = e.target.getStage();
      if (stage) {
        const pos = stage.getPointerPosition();
        if (pos) {
          setDrawingConnector({ ...drawingConnector, to: { x: (pos.x - stage.x()) / stage.scaleX(), y: (pos.y - stage.y()) / stage.scaleY() } });
        }
      }
      return;
    }

    if (mode === 'connector' && drawingConnector) {
      const stage = e.target.getStage();
      if (stage) {
        const pos = stage.getPointerPosition();
        if (pos) {
          setDrawingConnector({ ...drawingConnector, to: { x: (pos.x - stage.x()) / stage.scaleX(), y: (pos.y - stage.y()) / stage.scaleY() } });
        }
      }
      return;
    }

    // select モード時：シェイプホバーを検出（ドラッグ中・アンカーホバー中は更新しない）
    if (mode === 'select' && !connectingFromRef.current) {
      const shapeNode = getShapeNode(e.target);
      const newHoveredId = shapeNode ? shapeNode.id() : null;
      // アンカーアイコンにホバー中は hoveredShapeId をクリアしない
      if (newHoveredId !== null || !anchorHoveredRef.current) {
        setHoveredShapeId(newHoveredId);
      }
    }

    if (mode !== 'draw' || !currentLine) {
      return;
    }

    const stage = e.target.getStage();
    if (!stage) return;
    const point = stage.getPointerPosition();
    if (!point) return;

    const newPos = {
      x: (point.x - stage.x()) / stage.scaleX(),
      y: (point.y - stage.y()) / stage.scaleY(),
    };

    setCurrentLine(prevLine => {
      if (!prevLine) return null;
      return {
        ...prevLine,
        points: [...(prevLine.points || []), newPos.x, newPos.y],
      };
    });
  };

  const handleMouseUp = (e: KonvaEventObject<MouseEvent | TouchEvent>) => {
    if ('touches' in e.evt) return;

    if (selectionRect && mode === 'rangeSelect') {
      const { startX, startY, currentX, currentY } = selectionRect;
      const selX = Math.min(startX, currentX);
      const selY = Math.min(startY, currentY);
      const selW = Math.abs(currentX - startX);
      const selH = Math.abs(currentY - startY);
      const selRect = { x: selX, y: selY, width: selW, height: selH };
      const ids: string[] = [];
      for (const s of shapes) {
        if (s.type === 'connector') continue; // skip connectors for box select
        let rx: number, ry: number, rw: number, rh: number;
        if (s.points && s.points.length >= 2) {
          const xs = s.points.filter((_, i) => i % 2 === 0);
          const ys = s.points.filter((_, i) => i % 2 === 1);
          rx = Math.min(...xs);
          ry = Math.min(...ys);
          rw = Math.max(...xs) - rx;
          rh = Math.max(...ys) - ry;
        } else if (s.radius != null) {
          rx = s.x - s.radius;
          ry = s.y - s.radius;
          rw = s.radius * 2;
          rh = s.radius * 2;
        } else {
          rx = s.x;
          ry = s.y;
          rw = s.width ?? 0;
          rh = s.height ?? 0;
        }
        if (Konva.Util.haveIntersection(selRect, { x: rx, y: ry, width: rw, height: rh })) {
          ids.push(s.id);
        }
      }
      setSelection(ids);
      setSelectionRect(null);
      return;
    }

    // draw.io 風アンカードラッグからの接続確定（ref で即座に判定）
    if (connectingFromRef.current && drawingConnector) {
        const cf = connectingFromRef.current;
        const shapeNode = getShapeNode(e.target);
        if (shapeNode) {
            const toShape = shapes.find(s => s.id === shapeNode.id());
            if (toShape && toShape.id !== cf.shapeId) {
                const fromShape = shapes.find(s => s.id === cf.shapeId);
                if (fromShape) {
                    const startX = anchorCoord(fromShape, cf.anchorSide, 'x');
                    const startY = anchorCoord(fromShape, cf.anchorSide, 'y');
                    // 終点は最も近いアンカーを自動選択
                    const toSide = nearestAnchorSide(toShape, startX, startY);
                    const endX = anchorCoord(toShape, toSide, 'x');
                    const endY = anchorCoord(toShape, toSide, 'y');

                    addShape({
                        id: String(Date.now()),
                        type: 'connector',
                        fromShapeId: cf.shapeId,
                        toShapeId: toShape.id,
                        fromAnchorSide: cf.anchorSide,
                        toAnchorSide: toSide,
                        stroke: strokeColor,
                        strokeWidth: strokeWidth,
                        fill: '',
                        x: 0,
                        y: 0,
                        shadowBlur: 0,
                        controlX: (startX + endX) / 2,
                        controlY: (startY + endY) / 2,
                    });
                }
            }
        }
        connectingFromRef.current = null;
        setConnectingFrom(null);
        setDrawingConnector(null);
        setHoveredShapeId(null);
        return;
    }

    if (mode === 'connector' && drawingConnector) {
        const shapeNode = getShapeNode(e.target);
        if (shapeNode) {
            const toShape = shapes.find(s => s.id === shapeNode.id());
            if (toShape && toShape.id !== drawingConnector.from) {
                const fromShape = shapes.find(s => s.id === drawingConnector.from);
                if (!fromShape) return;

                const startX = fromShape.x + (fromShape.width || 0) / 2;
                const startY = fromShape.y + (fromShape.height || 0) / 2;
                const endX = toShape.x + (toShape.width || 0) / 2;
                const endY = toShape.y + (toShape.height || 0) / 2;

                addShape({
                    id: String(Date.now()),
                    type: 'connector',
                    fromShapeId: drawingConnector.from,
                    toShapeId: toShape.id,
                    stroke: strokeColor,
                    strokeWidth: strokeWidth,
                    fill: '',
                    x: 0,
                    y: 0,
                    shadowBlur: 0,
                    controlX: (startX + endX) / 2,
                    controlY: (startY + endY) / 2,
                });
            }
        }
        setDrawingConnector(null);
        setMode('select');
        return;
    }

    if (isErasing) {
        setIsErasing(false);
    }

    if (mode !== 'draw' || !currentLine) {
      return;
    }

    addShape(currentLine);
    setCurrentLine(null);
  };

  const handleTouchStart = (e: KonvaEventObject<TouchEvent>) => {
    const touch1 = e.evt.touches[0];
    const touch2 = e.evt.touches[1];
    const stage = e.target.getStage();
    if (!stage) return;

    if (touch1 && touch2) {
      // two finger touch - pinch zoom
      if (stage.isDragging()) {
        stage.stopDrag();
      }
      lastDist.current = Math.hypot(touch1.clientX - touch2.clientX, touch1.clientY - touch2.clientY);
    } else if (touch1 && mode === 'rangeSelect') {
      // one finger + rangeSelect: start selection rect if touching empty
      const clickedOnEmpty = e.target === stage;
      if (clickedOnEmpty) {
        const pos = stage.getPointerPosition();
        if (pos) {
          const x = (pos.x - stage.x()) / stage.scaleX();
          const y = (pos.y - stage.y()) / stage.scaleY();
          setSelectionRect({ startX: x, startY: y, currentX: x, currentY: y });
        }
      } else {
        handleSingleTouch(e, handleMouseDown);
      }
    } else if (touch1) {
      handleSingleTouch(e, handleMouseDown);
    }
  };

  const handleTouchMove = (e: KonvaEventObject<TouchEvent>) => {
    e.evt.preventDefault();
    const touch1 = e.evt.touches[0];
    const touch2 = e.evt.touches[1];
    const stage = e.target.getStage();
    if (!stage) return;
  
    if (touch1 && touch2) {
      // two finger zoom
      const newDist = Math.hypot(touch1.clientX - touch2.clientX, touch1.clientY - touch2.clientY);
  
      if (lastDist.current === 0) {
        lastDist.current = newDist;
      }
  
      const oldScale = stage.scaleX();
      const newCenter = { x: (touch1.clientX + touch2.clientX) / 2, y: (touch1.clientY + touch2.clientY) / 2 };
      
      const pointTo = {
        x: (newCenter.x - stage.x()) / oldScale,
        y: (newCenter.y - stage.y()) / oldScale,
      };
  
      const newScale = oldScale * (newDist / lastDist.current);
      
      setStage({
        scale: newScale,
        x: newCenter.x - pointTo.x * newScale,
        y: newCenter.y - pointTo.y * newScale,
      });
  
      lastDist.current = newDist;
    } else if (touch1 && selectionRect && mode === 'rangeSelect') {
      // one finger + selection rect in progress: update rect
      const pos = stage.getPointerPosition();
      if (pos) {
        const x = (pos.x - stage.x()) / stage.scaleX();
        const y = (pos.y - stage.y()) / stage.scaleY();
        setSelectionRect((prev) => prev ? { ...prev, currentX: x, currentY: y } : null);
      }
      e.evt.preventDefault();
    } else if (touch1) {
      handleSingleTouch(e, handleMouseMove);
    }
  };

  const handleTouchEnd = (e: KonvaEventObject<TouchEvent>) => {
    if (selectionRect && mode === 'rangeSelect' && e.evt.touches.length === 0) {
      // Finalize selection (touch ended)
      const { startX, startY, currentX, currentY } = selectionRect;
      const selX = Math.min(startX, currentX);
      const selY = Math.min(startY, currentY);
      const selW = Math.abs(currentX - startX);
      const selH = Math.abs(currentY - startY);
      const selRect = { x: selX, y: selY, width: selW, height: selH };
      const ids: string[] = [];
      for (const s of shapes) {
        if (s.type === 'connector') continue;
        let rx: number, ry: number, rw: number, rh: number;
        if (s.points && s.points.length >= 2) {
          const xs = s.points.filter((_, i) => i % 2 === 0);
          const ys = s.points.filter((_, i) => i % 2 === 1);
          rx = Math.min(...xs);
          ry = Math.min(...ys);
          rw = Math.max(...xs) - rx;
          rh = Math.max(...ys) - ry;
        } else if (s.radius != null) {
          rx = s.x - s.radius;
          ry = s.y - s.radius;
          rw = s.radius * 2;
          rh = s.radius * 2;
        } else {
          rx = s.x;
          ry = s.y;
          rw = s.width ?? 0;
          rh = s.height ?? 0;
        }
        if (Konva.Util.haveIntersection(selRect, { x: rx, y: ry, width: rw, height: rh })) {
          ids.push(s.id);
        }
      }
      setSelection(ids);
      setSelectionRect(null);
    }
    lastDist.current = 0;
    if (e.evt.touches.length < 2) {
      handleSingleTouch(e, handleMouseUp);
    }
  };
  
  // Helper to adapt touch events for mouse handlers
  const handleSingleTouch = (e: KonvaEventObject<TouchEvent>, handler: (e: KonvaEventObject<MouseEvent | TouchEvent>) => void) => {
    const touch = e.evt.touches[0] || e.evt.changedTouches[0];
    if (touch) {
        // You might need to manually construct a fake event object
        // or adapt the handlers to accept touch properties directly.
        // For now, we'll try passing the event as is, as Konva might abstract it.
        handler(e);
    }
  };

  const renderShape = (shape: Shape, i: number) => {
    const commonProps = {
      ref: (el: Konva.Node | null) => { shapeRefs.current[i] = el; },
      id: shape.id,
      x: shape.x,
      y: shape.y,
      rotation: shape.rotation,
      onClick: (e: KonvaEventObject<MouseEvent>) => {
        if (mode === 'erase') {
            deleteShape(shape.id);
        } else if ((mode === 'select' && e.evt.shiftKey) || mode === 'rangeSelect') {
            toggleSelection(shape.id);
        } else {
            selectShape(shape.id);
        }
        e.cancelBubble = true;
      },
      onTap: (e: KonvaEventObject<MouseEvent>) => {
        if (mode === 'erase') {
            deleteShape(shape.id);
        } else if ((mode === 'select' && e.evt.shiftKey) || mode === 'rangeSelect') {
            toggleSelection(shape.id);
        } else {
            selectShape(shape.id);
        }
        e.cancelBubble = true;
      },
      onDblClick: () => {
        if (shape.type === 'text' || ['rectangle', 'square', 'circle', 'triangle', 'star', 'arrow'].includes(shape.type)) {
          setEditingShapeId(shape.id);
        }
      },
      onMouseEnter: () => {
        if (mode === 'erase' && isErasing) {
            deleteShape(shape.id);
        }
      },
      draggable: mode === 'select' || mode === 'rangeSelect',
      onDragStart: (e: KonvaEventObject<DragEvent>) => {
        e.evt.stopPropagation();
      },
      onDragEnd: (e: KonvaEventObject<DragEvent>) => {
        const newX = getSnapPosition(e.target.x());
        const newY = getSnapPosition(e.target.y());
        const dx = newX - shape.x;
        const dy = newY - shape.y;
        if (selectedIds.includes(shape.id) && (selectedIds.length > 1 || dx !== 0 || dy !== 0)) {
          moveSelectedShape(dx, dy);
        } else {
          updateShapeAndPushHistory({ id: shape.id, x: newX, y: newY });
        }
      },
      onTransformEnd: () => {
        /* Handled by Transformer's onTransformEnd */
      },
    };

    switch (shape.type) {
      case 'arrow': {
        const w = shape.width || 100;
        const h = shape.height || 100;
        let points: number[] = [];
        switch (shape.subType) {
            case 'left':
                points = [w, h / 2, 0, h / 2];
                break;
            case 'up':
                points = [w / 2, h, w / 2, 0];
                break;
            case 'down':
                points = [w / 2, 0, w / 2, h];
                break;
            case 'bent-down-right':
                points = [0, h/2, w/2, h/2, w/2, h];
                break;
            case 'right':
            default:
                points = [0, h / 2, w, h / 2];
                break;
        }
        return <Arrow key={shape.id} {...commonProps} points={points} pointerLength={10} pointerWidth={12} fill={shape.stroke} stroke={shape.stroke} strokeWidth={2} />;
      }
      case 'line':
        return <Line key={shape.id} {...commonProps} points={shape.points} stroke={shape.stroke} strokeWidth={shape.strokeWidth} tension={0.5} lineCap="round" lineJoin="round" />;
      case 'connector':
        return (
          <Connector
            key={shape.id}
            shape={shape}
            isSelected={selectedIds.includes(shape.id)}
            selectShape={selectShape}
            onSelectWithModifier={(id, evt) => {
              if ((mode === 'select' && evt?.shiftKey) || mode === 'rangeSelect') {
                toggleSelection(id);
              } else {
                selectShape(id);
              }
            }}
          />
        );
      case 'text':
        if (shape.subType === 'textCard') {
          return <TextCard key={shape.id} shape={shape} {...commonProps} editingShapeId={editingShapeId} />;
        }
        if (shape.subType === 'comment') {
            return <CommentCard key={shape.id} shape={shape} {...commonProps} editingShapeId={editingShapeId} />;
        }
        if (shape.subType === 'checklist') {
            return <ChecklistCard key={shape.id} shape={shape} {...commonProps} editingShapeId={editingShapeId} />;
        }
        if (shape.subType === 'table') {
            return <Table key={shape.id} shape={shape} {...commonProps} editingShapeId={editingShapeId} />;
        }
        return (
            <Group key={shape.id} {...commonProps}>
                {shape.backgroundColor && (
                    <Rect
                        width={shape.width}
                        height={shape.height}
                        fill={shape.backgroundColor}
                        shadowBlur={shape.shadowBlur}
                    />
                )}
                <Text
                    text={shape.text}
                    fontSize={shape.fontSize}
                    fontFamily={shape.fontFamily}
                    fontStyle={shape.fontStyle}
                    textDecoration={shape.textDecoration}
                    align={shape.align}
                    fill={shape.fill}
                    width={shape.width}
                    padding={shape.padding}
                />
            </Group>
        )
      case 'image':
        return <URLImage key={shape.id} shape={shape} commonProps={commonProps} onContextMenu={(e) => { e.evt.preventDefault(); e.cancelBubble = true; setImageMenu({ x: e.evt.clientX, y: e.evt.clientY, shape }); }} />;
      case 'audio':
        return (
          <AudioCard
            key={shape.id}
            shape={shape}
            isSelected={selectedIds.includes(shape.id)}
            onSelect={(e) => { e.cancelBubble = true; selectShape(shape.id); }}
            onDragEnd={commonProps.onDragEnd}
          />
        );
      case 'emoji':
        return <EmojiShape key={shape.id} shape={shape} {...commonProps} />;
      default:
        return null;
    }
  };

  return (
    <div className="absolute inset-0">
      <ReactionOverlay shapes={shapes} />
      {imageMenu && createPortal(
        <ImageContextMenu
          x={imageMenu.x}
          y={imageMenu.y}
          onDownload={() => {
            const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5001';
            const s = imageMenu.shape;
            if (s.serverFilename) {
              const url = `${API_URL}/api/images/${encodeURIComponent(s.serverFilename)}/download?name=${encodeURIComponent(s.originalName || s.serverFilename)}`;
              const a = document.createElement('a');
              a.href = url;
              a.download = s.originalName || s.serverFilename;
              a.click();
            } else if (s.src) {
              const a = document.createElement('a');
              a.href = s.src;
              a.download = s.originalName || 'image';
              a.click();
            }
          }}
          onClose={() => setImageMenu(null)}
        />,
        document.body
      )}
      {isLoading && (
        <div className="absolute inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <p className="text-white text-lg">Loading Canvas...</p>
        </div>
      )}
      <div 
        ref={containerRef} 
        className="absolute inset-0"
        style={backgroundStyle}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
      >
        <Stage
          ref={stageRef}
          width={dimensions.width}
          height={dimensions.height}
          onWheel={handleWheel}
          onDragMove={(e) => {
            if (e.target !== e.currentTarget) return;
            if (dragRafRef.current !== null) return;
            dragRafRef.current = requestAnimationFrame(() => {
              dragRafRef.current = null;
              const t = e.target;
              setStage({ x: t.x(), y: t.y() });
            });
          }}
          onDragEnd={handleStageDragEnd}
          draggable={mode === 'select'}
          scaleX={stageScale}
          scaleY={stageScale}
          x={stageX}
          y={stageY}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onContextMenu={(e) => e.evt.preventDefault()}
        >
          <Layer>
            {(() => {
              // コネクターを先に描画しつつ、ref は shapes の元インデックスで統一（ズーム時の複製・ずれを防ぐ）
              const connectors = shapes.filter(s => s.type === 'connector');
              const others = shapes.filter(s => s.type !== 'connector');
              const ordered = [...connectors, ...others];
              return [
                // シェイプ本体
                ...ordered.map((shape) => {
                  const indexInShapes = shapes.findIndex((s) => s.id === shape.id);
                  return renderShape(shape, indexInShapes);
                }),
                // ユーザー名ラベル（シェイプとは別レイヤーで描画）
                ...ordered
                  .filter(shape => shape.type !== 'connector')
                  .map(shape => {
                    const labelX = shape.radius != null
                      ? shape.x - shape.radius
                      : shape.x;
                    const labelY = shape.radius != null
                      ? shape.y - shape.radius - 18
                      : shape.y - 18;
                    return (
                      <Text
                        key={shape.id + '-author'}
                        x={labelX}
                        y={labelY}
                        text={shape.author ?? 'Guest'}
                        fontSize={11}
                        fontFamily="Noto Sans JP"
                        fill="#888888"
                        listening={false}
                      />
                    );
                  }),
              ];
            })()}
            {currentLine && (
              <Line
                points={currentLine.points}
                stroke={currentLine.stroke}
                strokeWidth={currentLine.strokeWidth}
                tension={0.5}
                lineCap="round"
                lineJoin="round"
              />
            )}
            {drawingConnector && (
                (() => {
                    const fromShape = shapes.find(s => s.id === drawingConnector.from);
                    if (!fromShape) return null;
                    // アンカードラッグ中は始点をアンカー座標に、通常コネクターモードは中心
                    const _cfRef = connectingFromRef.current;
                    const startX = _cfRef
                        ? anchorCoord(fromShape, _cfRef.anchorSide, 'x')
                        : fromShape.x + (fromShape.width || 0) / 2;
                    const startY = _cfRef
                        ? anchorCoord(fromShape, _cfRef.anchorSide, 'y')
                        : fromShape.y + (fromShape.height || 0) / 2;
                    return (
                        <Line
                            points={[
                                startX,
                                startY,
                                drawingConnector.to.x,
                                drawingConnector.to.y,
                            ]}
                            stroke={strokeColor}
                            strokeWidth={strokeWidth}
                            dash={[6, 4]}
                            listening={false}
                        />
                    );
                })()
            )}
            {/* draw.io 風：選択中シェイプの接続アンカーポイント */}
            {mode === 'select' && !connectingFrom && selectedIds.length === 1 && (() => {
                const hShape = shapes.find(s => s.id === selectedIds[0]);
                if (!hShape || hShape.type === 'connector') return null;
                return (
                    <ConnectionAnchors
                        shape={hShape}
                        onAnchorMouseDown={handleAnchorMouseDown}
                        onAnchorHover={(hovering) => { anchorHoveredRef.current = hovering; }}
                    />
                );
            })()}
            {selectionRect && (
              <Rect
                x={Math.min(selectionRect.startX, selectionRect.currentX)}
                y={Math.min(selectionRect.startY, selectionRect.currentY)}
                width={Math.abs(selectionRect.currentX - selectionRect.startX)}
                height={Math.abs(selectionRect.currentY - selectionRect.startY)}
                fill="rgba(0,100,255,0.2)"
                stroke="rgba(0,100,255,0.6)"
                strokeWidth={1}
                listening={false}
              />
            )}
            <Transformer
              ref={trRef}
              keepRatio={selectedIds.some((id) => shapes.find((s) => s.id === id)?.type === 'image')}
              boundBoxFunc={(oldBox, newBox) => {
                if (newBox.width < 5 || newBox.height < 5) return oldBox;
                return newBox;
              }}
              onTransformEnd={() => {
                const nodes = trRef.current?.nodes() ?? [];
                if (nodes.length === 0) return;
                const updates: Array<Partial<Shape> & { id: string }> = [];
                for (const node of nodes) {
                  const id = node.id();
                  if (!id) continue;
                  const s = shapes.find((sh) => sh.id === id);
                  if (!s) continue;
                  const scaleX = node.scaleX();
                  const scaleY = node.scaleY();
                  node.scaleX(1);
                  node.scaleY(1);
                  const newWidth = s.width ? Math.max(5, s.width * scaleX) : undefined;
                  // textCard はカード幅に比例してフォントサイズをスケール
                  // baseFontSize/baseWidth を基準にすることで相対サイズを保持
                  let newFontSize: number | undefined;
                  let newBaseWidth: number | undefined;
                  if (s.subType === 'textCard' && newWidth && s.width && s.width > 0) {
                    const baseFontSize = s.baseFontSize ?? s.fontSize ?? 14;
                    const baseWidth = s.baseWidth ?? s.width;
                    newFontSize = Math.max(8, Math.round(baseFontSize * (newWidth / baseWidth)));
                    newBaseWidth = baseWidth; // 基準幅は変えない
                  }
                  let newHeight = s.height ? Math.max(5, s.height * scaleY) : undefined;
                  // textCard / stickyNote はテキスト量を下限とする
                  if (newHeight !== undefined && (s.subType === 'textCard' || s.subType === 'stickyNote' || s.subType === 'plain' || s.subType === 'heading') && s.text) {
                    const padding = s.padding ?? 12;
                    const fontSize = s.fontSize ?? 14;
                    const lh = 1.5;
                    const tmpText = new Konva.Text({
                      text: s.text,
                      fontSize,
                      fontFamily: s.fontFamily ?? 'Noto Sans JP',
                      fontStyle: s.fontStyle ?? 'normal',
                      width: (newWidth ?? s.width ?? 250) - padding * 2,
                      lineHeight: lh,
                      wrap: 'word',
                    });
                    const lineCount = tmpText.textArr?.length ?? 1;
                    const minH = lineCount * fontSize * lh + padding * 2;
                    tmpText.destroy();
                    newHeight = Math.max(newHeight, minH);
                  }
                  updates.push({
                    id,
                    x: node.x(),
                    y: node.y(),
                    width: newWidth,
                    height: newHeight,
                    radius: s.radius ? Math.max(5, s.radius * scaleX) : undefined,
                    rotation: node.rotation(),
                    ...(newFontSize !== undefined ? { fontSize: newFontSize } : {}),
                    ...(newBaseWidth !== undefined ? { baseWidth: newBaseWidth } : {}),
                    ...(newWidth !== undefined ? { manualWidth: true } : {}),
                    ...(newHeight !== undefined ? { manualHeight: true } : {}),
                  });
                }
                if (updates.length > 0) {
                  updateShapesAndPushHistory(updates);
                  // Transformer を強制リセットして古い枠を消す
                  trRef.current?.nodes([]);
                  trRef.current?.getLayer()?.batchDraw();
                }
              }}
            />
          </Layer>
        </Stage>
      </div>
    </div>
  );
};

export default InfiniteCanvas;