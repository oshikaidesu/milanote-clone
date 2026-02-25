'use client';

import * as React from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { SHAPE_COLOR_PALETTE } from '@/lib/colorPalette';

interface ColorPickerWithPaletteProps {
  id?: string;
  label?: string;
  value: string;
  onChange: (color: string) => void;
  className?: string;
}

export function ColorPickerWithPalette({
  id,
  label,
  value,
  onChange,
  className,
}: ColorPickerWithPaletteProps) {
  const inputId = id ?? `color-${React.useId()}`;
  return (
    <div className={className ? `grid gap-2 ${className}` : 'grid gap-2'}>
      {label && <Label htmlFor={inputId}>{label}</Label>}
      <div className="flex flex-wrap gap-2">
        {SHAPE_COLOR_PALETTE.map((color) => (
          <button
            key={color}
            type="button"
            className={`h-8 w-8 rounded-full border-2 shrink-0 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 ${value === color ? 'ring-2 ring-primary ring-offset-2 border-primary' : 'border-transparent'}`}
            style={{ backgroundColor: color }}
            onClick={() => onChange(color)}
            aria-label={`色: ${color}`}
          />
        ))}
      </div>
      <div className="flex items-center gap-2">
        <label htmlFor={`${inputId}-custom`} className="text-sm text-muted-foreground">
          自由に選ぶ
        </label>
        <Input
          id={`${inputId}-custom`}
          type="color"
          className="h-8 w-14 cursor-pointer"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </div>
  );
}
