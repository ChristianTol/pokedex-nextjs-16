import type { CSSProperties, PointerEvent } from "react";

export function trainingRangeValueAtPointer(
  clientX: number,
  bounds: Pick<DOMRect, "left" | "width">,
  min: number,
  max: number,
) {
  const inset = Math.min(8, bounds.width / 2);
  const travelWidth = Math.max(1, bounds.width - inset * 2);
  const position = Math.min(
    1,
    Math.max(0, (clientX - bounds.left - inset) / travelWidth),
  );

  return Math.round(min + position * Math.max(0, max - min));
}

type TrainingRangeInputProps = {
  id?: string;
  min: number;
  max: number;
  value: number;
  ariaLabel: string;
  className?: string;
  style?: CSSProperties;
  onChange: (value: number) => void;
};

export function TrainingRangeInput({
  id,
  min,
  max,
  value,
  ariaLabel,
  className = "",
  style,
  onChange,
}: TrainingRangeInputProps) {
  const updateFromPointer = (event: PointerEvent<HTMLInputElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    onChange(trainingRangeValueAtPointer(event.clientX, bounds, min, max));
  };

  return (
    <input
      id={id}
      type="range"
      min={min}
      max={max}
      step={1}
      value={value}
      aria-label={ariaLabel}
      onChange={(event) => onChange(Number(event.currentTarget.value))}
      onPointerDown={(event) => {
        if (
          !event.isPrimary ||
          (event.pointerType === "mouse" && event.button !== 0)
        ) {
          return;
        }
        event.currentTarget.setPointerCapture(event.pointerId);
        updateFromPointer(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          updateFromPointer(event);
        }
      }}
      style={style}
      className={`${className} touch-none`.trim()}
    />
  );
}
