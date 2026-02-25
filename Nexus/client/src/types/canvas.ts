export type ShapeType = 'arrow' | 'line' | 'text' | 'image' | 'connector' | 'audio' | 'emoji';

export interface ChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

export interface TableCell {
  text: string;
}

export interface Shape {
  id: string;
  type: ShapeType;
  subType?: 'plain' | 'heading' | 'stickyNote' | 'comment' | 'textCard' | 'checklist' | 'table' | 'left' | 'up' | 'down' | 'bent-down-right' | 'right';
  x: number;
  y: number;
  width?: number;
  height?: number;
  radius?: number;
  points?: number[];
  fill: string;
  shadowBlur: number;
  rotation?: number;
  stroke?: string;
  strokeWidth?: number;
  text?: string;
  textColor?: string;
  fontSize?: number;
  baseFontSize?: number;
  baseWidth?: number;
  fontFamily?: string;
  fontStyle?: string;
  textDecoration?: string;
  align?: string;
  cornerRadius?: number;
  backgroundColor?: string;
  padding?: number;
  author?: string;
  authorAvatarUrl?: string | null;
  items?: ChecklistItem[];
  tableData?: TableCell[][];
  columnWidths?: number[];
  rowHeights?: number[];
  fromShapeId?: string;
  toShapeId?: string;
  fromAnchorSide?: 'top' | 'bottom' | 'left' | 'right';
  toAnchorSide?: 'top' | 'bottom' | 'left' | 'right';
  controlX?: number;
  controlY?: number;
  src?: string;
  originalName?: string;
  serverFilename?: string;
  opacity?: number;
  mp3Url?: string;
  mp3Filename?: string;
  wavFilename?: string;
  audioOriginalName?: string;
  waveformUrl?: string;
  linkPreviews?: Record<string, { title?: string | null; description?: string | null; image?: string | null; url?: string }>;
  emoji?: string;
  reactions?: Record<string, string[]>;
  manualWidth?: boolean;
  manualHeight?: boolean;
}
