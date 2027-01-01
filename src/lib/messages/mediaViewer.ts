export const MIN_ZOOM = 1;
export const MAX_ZOOM = 5;

export type Point = { x: number; y: number };
export type Size = { width: number; height: number };

export function clampZoom(value: number) {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value));
}

/** Keep the displayed image within reach while allowing movement on enlarged axes. */
export function clampPan(
  pan: Point,
  zoom: number,
  rotation: number,
  image: Size,
  viewport: Size,
): Point {
  const rotated = Math.abs(rotation % 180) === 90;
  const width = (rotated ? image.height : image.width) * zoom;
  const height = (rotated ? image.width : image.height) * zoom;
  const maxX = Math.max(0, (width - viewport.width) / 2);
  const maxY = Math.max(0, (height - viewport.height) / 2);
  return { x: Math.max(-maxX, Math.min(maxX, pan.x)), y: Math.max(-maxY, Math.min(maxY, pan.y)) };
}

export function zoomAround(pan: Point, from: number, to: number, anchor: Point): Point {
  const ratio = to / from;
  return { x: anchor.x - (anchor.x - pan.x) * ratio, y: anchor.y - (anchor.y - pan.y) * ratio };
}

export function formatMediaTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainder = String(total % 60).padStart(2, "0");
  return hours
    ? `${hours}:${String(minutes).padStart(2, "0")}:${remainder}`
    : `${minutes}:${remainder}`;
}
