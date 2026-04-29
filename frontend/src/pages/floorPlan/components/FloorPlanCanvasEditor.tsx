import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Group,
  Image as KonvaImage,
  Layer,
  Line,
  Rect,
  Stage,
  Text,
  Transformer,
} from 'react-konva';
import type Konva from 'konva';

export interface CanvasSeat {
  id: number;
  label: string;
  x: number;
  y: number;
  status: string;
  employee_id: number | null;
  employee_name: string | null;
  employee_code: string | null;
  has_low_stock: boolean;
}

export interface CanvasZone {
  id: number;
  label: string;
  department_id: number | null;
  department_name: string | null;
  department_code: string | null;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string | null;
  seats: CanvasSeat[];
}

interface Props {
  planWidth: number;
  planHeight: number;
  bgImageUrl: string | null;
  zones: CanvasZone[];
  isEditMode: boolean;
  selectedZoneId: number | null;
  selectedSeatId: number | null;
  onSelectZone: (zoneId: number | null) => void;
  onSelectSeat: (seatId: number | null) => void;
  onMoveZone: (zoneId: number, x: number, y: number) => void;
  onResizeZone: (zoneId: number, x: number, y: number, width: number, height: number) => void;
  onMoveSeat: (zoneId: number, seatId: number, x: number, y: number) => void;
}

const GRID_SIZE = 40;
const MIN_ZONE_WIDTH = 120;
const MIN_ZONE_HEIGHT = 90;
const SEAT_WIDTH = 56;
const SEAT_HEIGHT = 36;
const MIN_ZOOM = 0.6;
const MAX_ZOOM = 2.5;
const ZOOM_STEP = 1.12;
const BACKGROUND_IMAGE_OPACITY = 0.42;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

const labelForSeat = (seat: CanvasSeat) => seat.employee_code || seat.label;
const DIRECT_IMAGE_URL_REGEX = /\.(png|jpe?g|gif|webp|svg)(\?.*)?$/i;

const isLikelyDirectImageUrl = (raw: string | null | undefined) => {
  if (!raw) return true;
  const value = raw.trim();
  if (!value) return true;
  if (value.startsWith('data:image/')) return true;

  try {
    const parsed = new URL(value);
    return DIRECT_IMAGE_URL_REGEX.test(parsed.pathname);
  } catch {
    return false;
  }
};

export default function FloorPlanCanvasEditor({
  planWidth,
  planHeight,
  bgImageUrl,
  zones,
  isEditMode,
  selectedZoneId,
  selectedSeatId,
  onSelectZone,
  onSelectSeat,
  onMoveZone,
  onResizeZone,
  onMoveSeat,
}: Props) {
  const [bgImage, setBgImage] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [isPanning, setIsPanning] = useState(false);
  const zoomRef = useRef(1);

  const transformerRef = useRef<Konva.Transformer>(null);
  const zoneRefs = useRef<Record<number, Konva.Rect | null>>({});
  const containerRef = useRef<HTMLDivElement>(null);
  const panStateRef = useRef({
    active: false,
    startClientX: 0,
    startClientY: 0,
    startScrollLeft: 0,
    startScrollTop: 0,
  });

  useEffect(() => {
    let active = true;
    let frameId: number | null = null;

    if (!bgImageUrl || !isLikelyDirectImageUrl(bgImageUrl)) {
      frameId = window.requestAnimationFrame(() => {
        if (active) setBgImage(null);
      });
      return () => {
        active = false;
        if (frameId !== null) window.cancelAnimationFrame(frameId);
      };
    }

    const image = new window.Image();
    image.onload = () => {
      if (active) setBgImage(image);
    };
    image.onerror = () => {
      if (active) setBgImage(null);
    };
    image.src = bgImageUrl;

    return () => {
      active = false;
      if (frameId !== null) window.cancelAnimationFrame(frameId);
    };
  }, [bgImageUrl]);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleWheelZoom = (event: WheelEvent) => {
      const activeContainer = containerRef.current;
      if (!activeContainer) return;

      event.preventDefault();

      const currentZoom = zoomRef.current;
      const nextZoom = clamp(
        event.deltaY < 0 ? currentZoom * ZOOM_STEP : currentZoom / ZOOM_STEP,
        MIN_ZOOM,
        MAX_ZOOM,
      );

      if (Math.abs(nextZoom - currentZoom) < 0.0001) return;

      const rect = activeContainer.getBoundingClientRect();
      const viewportX = event.clientX - rect.left;
      const viewportY = event.clientY - rect.top;
      const contentX = (activeContainer.scrollLeft + viewportX) / currentZoom;
      const contentY = (activeContainer.scrollTop + viewportY) / currentZoom;

      zoomRef.current = nextZoom;
      setZoom(nextZoom);

      window.requestAnimationFrame(() => {
        const updatedContainer = containerRef.current;
        if (!updatedContainer) return;

        updatedContainer.scrollLeft = Math.max(contentX * nextZoom - viewportX, 0);
        updatedContainer.scrollTop = Math.max(contentY * nextZoom - viewportY, 0);
      });
    };

    container.addEventListener('wheel', handleWheelZoom, { passive: false });

    return () => {
      container.removeEventListener('wheel', handleWheelZoom);
    };
  }, []);

  useEffect(() => {
    const transformer = transformerRef.current;
    if (!transformer) return;

    if (!isEditMode || selectedZoneId === null) {
      transformer.nodes([]);
      transformer.getLayer()?.batchDraw();
      return;
    }

    const node = zoneRefs.current[selectedZoneId];
    if (!node) return;

    transformer.nodes([node]);
    transformer.getLayer()?.batchDraw();
  }, [isEditMode, selectedZoneId, zones]);

  const gridLines = useMemo(() => {
    const lines: { points: number[]; id: string }[] = [];

    for (let x = 0; x <= planWidth; x += GRID_SIZE) {
      lines.push({ id: `x-${x}`, points: [x, 0, x, planHeight] });
    }

    for (let y = 0; y <= planHeight; y += GRID_SIZE) {
      lines.push({ id: `y-${y}`, points: [0, y, planWidth, y] });
    }

    return lines;
  }, [planHeight, planWidth]);

  const backgroundPlacement = useMemo(() => {
    if (!bgImage || planWidth <= 0 || planHeight <= 0) return null;
    if (bgImage.naturalWidth <= 0 || bgImage.naturalHeight <= 0) return null;

    const imageRatio = bgImage.naturalWidth / bgImage.naturalHeight;
    const canvasRatio = planWidth / planHeight;

    if (imageRatio > canvasRatio) {
      const width = planWidth;
      const height = width / imageRatio;
      return {
        x: 0,
        y: (planHeight - height) / 2,
        width,
        height,
      };
    }

    const height = planHeight;
    const width = height * imageRatio;
    return {
      x: (planWidth - width) / 2,
      y: 0,
      width,
      height,
    };
  }, [bgImage, planHeight, planWidth]);

  const endPan = () => {
    if (!panStateRef.current.active) return;
    panStateRef.current.active = false;
    setIsPanning(false);
  };

  const stageWidth = Math.max(1, Math.round(planWidth * zoom));
  const stageHeight = Math.max(1, Math.round(planHeight * zoom));

  return (
    <div
      ref={containerRef}
      className={`rounded-lg border border-border bg-background/40 overflow-auto select-none ${
        isPanning ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      <Stage
        width={stageWidth}
        height={stageHeight}
        scaleX={zoom}
        scaleY={zoom}
        onMouseDown={(event) => {
          if (event.target === event.target.getStage()) {
            onSelectSeat(null);
            onSelectZone(null);

            if (event.evt.button === 0) {
              const container = containerRef.current;
              if (!container) return;

              panStateRef.current = {
                active: true,
                startClientX: event.evt.clientX,
                startClientY: event.evt.clientY,
                startScrollLeft: container.scrollLeft,
                startScrollTop: container.scrollTop,
              };

              setIsPanning(true);
              event.evt.preventDefault();
            }
          }
        }}
        onMouseMove={(event) => {
          if (!panStateRef.current.active) return;

          const container = containerRef.current;
          if (!container) return;

          const deltaX = event.evt.clientX - panStateRef.current.startClientX;
          const deltaY = event.evt.clientY - panStateRef.current.startClientY;

          container.scrollLeft = panStateRef.current.startScrollLeft - deltaX;
          container.scrollTop = panStateRef.current.startScrollTop - deltaY;
          event.evt.preventDefault();
        }}
        onMouseUp={endPan}
        onMouseLeave={endPan}
      >
        <Layer>
          {bgImage && backgroundPlacement && (
            <KonvaImage
              image={bgImage}
              x={backgroundPlacement.x}
              y={backgroundPlacement.y}
              width={backgroundPlacement.width}
              height={backgroundPlacement.height}
              opacity={BACKGROUND_IMAGE_OPACITY}
              listening={false}
            />
          )}

          {gridLines.map((line) => (
            <Line
              key={line.id}
              points={line.points}
              stroke="rgba(148,163,184,0.2)"
              strokeWidth={1}
              listening={false}
            />
          ))}

          {zones.map((zone) => {
            const zoneSelected = selectedZoneId === zone.id;
            const strokeColor = zoneSelected ? '#3b82f6' : zone.color || '#64748b';

            return (
              <Group key={zone.id}>
                <Rect
                  ref={(node) => {
                    zoneRefs.current[zone.id] = node;
                  }}
                  x={zone.x}
                  y={zone.y}
                  width={zone.width}
                  height={zone.height}
                  fill={zone.color || '#94a3b8'}
                  opacity={0.18}
                  stroke={strokeColor}
                  strokeWidth={zoneSelected ? 3 : 2}
                  cornerRadius={8}
                  draggable={isEditMode}
                  onClick={(event) => {
                    event.cancelBubble = true;
                    onSelectZone(zone.id);
                    onSelectSeat(null);
                  }}
                  onTap={(event) => {
                    event.cancelBubble = true;
                    onSelectZone(zone.id);
                    onSelectSeat(null);
                  }}
                  onDragEnd={(event) => {
                    if (!isEditMode) return;

                    const nextX = clamp(
                      Math.round(event.target.x()),
                      0,
                      Math.max(planWidth - zone.width, 0),
                    );
                    const nextY = clamp(
                      Math.round(event.target.y()),
                      0,
                      Math.max(planHeight - zone.height, 0),
                    );

                    onMoveZone(zone.id, nextX, nextY);
                  }}
                  onTransformEnd={() => {
                    if (!isEditMode) return;
                    const node = zoneRefs.current[zone.id];
                    if (!node) return;

                    const nextWidth = Math.max(
                      MIN_ZONE_WIDTH,
                      Math.round(node.width() * node.scaleX()),
                    );
                    const nextHeight = Math.max(
                      MIN_ZONE_HEIGHT,
                      Math.round(node.height() * node.scaleY()),
                    );
                    const nextX = clamp(
                      Math.round(node.x()),
                      0,
                      Math.max(planWidth - nextWidth, 0),
                    );
                    const nextY = clamp(
                      Math.round(node.y()),
                      0,
                      Math.max(planHeight - nextHeight, 0),
                    );

                    node.scaleX(1);
                    node.scaleY(1);

                    onResizeZone(zone.id, nextX, nextY, nextWidth, nextHeight);
                  }}
                />

                <Text
                  x={zone.x + 8}
                  y={zone.y + 8}
                  text={zone.label}
                  fill="#e2e8f0"
                  fontSize={13}
                  fontStyle="bold"
                  width={Math.max(zone.width - 16, 60)}
                  listening={false}
                />

                <Text
                  x={zone.x + 8}
                  y={zone.y + 24}
                  text={zone.department_code || zone.department_name || 'No Department'}
                  fill="#cbd5e1"
                  fontSize={11}
                  width={Math.max(zone.width - 16, 60)}
                  listening={false}
                />

                {zone.seats.map((seat) => {
                  const seatSelected = selectedSeatId === seat.id;
                  const occupied = !!seat.employee_id;

                  const seatFill = occupied
                    ? seat.has_low_stock
                      ? '#fbbf24'
                      : '#93c5fd'
                    : '#1f2937';

                  const seatText = occupied
                    ? seat.has_low_stock
                      ? '#422006'
                      : '#1e3a8a'
                    : '#cbd5e1';

                  return (
                    <Group
                      key={`${zone.id}-${seat.id}`}
                      x={seat.x}
                      y={seat.y}
                      draggable={isEditMode}
                      onClick={(event) => {
                        event.cancelBubble = true;
                        onSelectZone(zone.id);
                        onSelectSeat(seat.id);
                      }}
                      onTap={(event) => {
                        event.cancelBubble = true;
                        onSelectZone(zone.id);
                        onSelectSeat(seat.id);
                      }}
                      onDragEnd={(event) => {
                        if (!isEditMode) return;

                        const minX = zone.x + 6;
                        const maxX = zone.x + Math.max(zone.width - SEAT_WIDTH - 6, 6);
                        const minY = zone.y + 36;
                        const maxY = zone.y + Math.max(zone.height - SEAT_HEIGHT - 6, 36);

                        const nextX = clamp(Math.round(event.target.x()), minX, maxX);
                        const nextY = clamp(Math.round(event.target.y()), minY, maxY);

                        onMoveSeat(zone.id, seat.id, nextX, nextY);
                      }}
                    >
                      <Rect
                        width={SEAT_WIDTH}
                        height={SEAT_HEIGHT}
                        fill={seatFill}
                        stroke={seatSelected ? '#2563eb' : 'rgba(100,116,139,0.7)'}
                        strokeWidth={seatSelected ? 2.5 : 1}
                        cornerRadius={8}
                      />
                      <Text
                        text={labelForSeat(seat)}
                        width={SEAT_WIDTH}
                        height={SEAT_HEIGHT}
                        align="center"
                        verticalAlign="middle"
                        fill={seatText}
                        fontStyle="bold"
                        fontSize={12}
                      />
                    </Group>
                  );
                })}
              </Group>
            );
          })}

          {isEditMode && (
            <Transformer
              ref={transformerRef}
              rotateEnabled={false}
              flipEnabled={false}
              ignoreStroke
              enabledAnchors={[
                'top-left',
                'top-center',
                'top-right',
                'middle-left',
                'middle-right',
                'bottom-left',
                'bottom-center',
                'bottom-right',
              ]}
              boundBoxFunc={(_, newBox) => {
                if (newBox.width < MIN_ZONE_WIDTH || newBox.height < MIN_ZONE_HEIGHT) {
                  return _;
                }
                return newBox;
              }}
            />
          )}
        </Layer>
      </Stage>
    </div>
  );
}
