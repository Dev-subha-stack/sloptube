"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  Maximize,
  Minimize,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  RefreshCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  clampPan,
  clampZoom,
  formatMediaTime,
  zoomAround,
  type Point,
  type Size,
} from "@/lib/messages/mediaViewer";

const control =
  "inline-flex h-9 min-w-9 shrink-0 items-center justify-center rounded-md px-2 text-white hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-40";
const speeds = [0.5, 0.75, 1, 1.25, 1.5, 2];

function ToolButton({
  label,
  onClick,
  children,
  disabled,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={control}
    >
      {children}
    </button>
  );
}

type ImageView = { zoom: number; rotation: number; pan: Point };
const initialImage: ImageView = { zoom: 1, rotation: 0, pan: { x: 0, y: 0 } };

function ImageViewer({ url }: { url: string }) {
  const viewport = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const viewRef = useRef<ImageView>(initialImage);
  const [view, setView] = useState(initialImage);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const [natural, setNatural] = useState<Size>({ width: 0, height: 0 });
  const [failed, setFailed] = useState(false);
  const lastTap = useRef<{ time: number; point: Point } | null>(null);
  const lastTouch = useRef(0);

  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const measure = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const fitted = useCallback(
    (rotation: number): Size => {
      if (!natural.width || !natural.height || !size.width || !size.height)
        return { width: 0, height: 0 };
      const rotated = Math.abs(rotation % 180) === 90;
      const scale = Math.min(
        size.width / (rotated ? natural.height : natural.width),
        size.height / (rotated ? natural.width : natural.height),
      );
      return { width: natural.width * scale, height: natural.height * scale };
    },
    [natural, size],
  );

  const update = useCallback(
    (next: ImageView) => {
      const bounded = {
        ...next,
        zoom: clampZoom(next.zoom),
        pan: clampPan(next.pan, clampZoom(next.zoom), next.rotation, fitted(next.rotation), size),
      };
      viewRef.current = bounded;
      setView(bounded);
    },
    [fitted, size],
  );

  useEffect(() => {
    update(viewRef.current);
  }, [update]);

  const relative = useCallback((x: number, y: number): Point => {
    const rect = viewport.current?.getBoundingClientRect();
    return rect
      ? { x: x - rect.left - rect.width / 2, y: y - rect.top - rect.height / 2 }
      : { x: 0, y: 0 };
  }, []);

  const zoomTo = useCallback(
    (zoom: number, anchor: Point = { x: 0, y: 0 }) => {
      const current = viewRef.current;
      const next = clampZoom(zoom);
      update({ ...current, zoom: next, pan: zoomAround(current.pan, current.zoom, next, anchor) });
    },
    [update],
  );

  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 300 : 1);
      zoomTo(
        viewRef.current.zoom * Math.exp(-Math.max(-100, Math.min(100, delta)) * 0.003),
        relative(event.clientX, event.clientY),
      );
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [zoomTo, relative]);

  const toggleZoom = (point: Point) => zoomTo(viewRef.current.zoom > 1 ? 1 : 2, point);
  const pointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const pointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const points = pointers.current;
    const previous = points.get(event.pointerId);
    if (!previous) return;
    const current = { x: event.clientX, y: event.clientY };
    const other = [...points.entries()].find(([id]) => id !== event.pointerId)?.[1];
    const state = viewRef.current;
    if (other) {
      const before = Math.hypot(previous.x - other.x, previous.y - other.y);
      const after = Math.hypot(current.x - other.x, current.y - other.y);
      if (before > 0) {
        const anchor = relative((previous.x + other.x) / 2, (previous.y + other.y) / 2);
        const zoom = clampZoom((state.zoom * after) / before);
        const pan = zoomAround(state.pan, state.zoom, zoom, anchor);
        update({
          ...state,
          zoom,
          pan: { x: pan.x + (current.x - previous.x) / 2, y: pan.y + (current.y - previous.y) / 2 },
        });
      }
    } else if (state.zoom > 1) {
      update({
        ...state,
        pan: { x: state.pan.x + current.x - previous.x, y: state.pan.y + current.y - previous.y },
      });
    }
    points.set(event.pointerId, current);
  };
  const pointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch") lastTouch.current = Date.now();
    const previous = pointers.current.get(event.pointerId);
    if (
      previous &&
      pointers.current.size === 1 &&
      event.pointerType === "touch" &&
      Math.hypot(previous.x - event.clientX, previous.y - event.clientY) < 8
    ) {
      const last = lastTap.current;
      const point = { x: event.clientX, y: event.clientY };
      if (
        last &&
        Date.now() - last.time < 300 &&
        Math.hypot(last.point.x - point.x, last.point.y - point.y) < 30
      ) {
        toggleZoom(relative(point.x, point.y));
        lastTap.current = null;
      } else lastTap.current = { time: Date.now(), point };
    }
    pointers.current.delete(event.pointerId);
  };
  const rotate = (amount: number) =>
    update({
      ...viewRef.current,
      rotation: (viewRef.current.rotation + amount) % 360,
      pan: { x: 0, y: 0 },
    });
  const image = fitted(view.rotation);
  return (
    <>
      <div
        ref={viewport}
        tabIndex={0}
        data-media-interaction
        aria-label="Image viewer"
        className={`relative min-h-0 flex-1 touch-none overflow-hidden ${view.zoom > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"}`}
        onKeyDown={(e) => {
          const current = viewRef.current;
          switch (e.key) {
            case "+":
            case "=":
              zoomTo(current.zoom * 1.4);
              break;
            case "-":
              zoomTo(current.zoom / 1.4);
              break;
            case "ArrowLeft":
              update({ ...current, pan: { ...current.pan, x: current.pan.x + 40 } });
              break;
            case "ArrowRight":
              update({ ...current, pan: { ...current.pan, x: current.pan.x - 40 } });
              break;
            case "ArrowUp":
              update({ ...current, pan: { ...current.pan, y: current.pan.y + 40 } });
              break;
            case "ArrowDown":
              update({ ...current, pan: { ...current.pan, y: current.pan.y - 40 } });
              break;
            case "0":
              update(initialImage);
              break;
            default:
              return;
          }
          e.preventDefault();
          e.stopPropagation();
        }}
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={pointerUp}
        onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
        onDoubleClick={(e) => {
          if (Date.now() - lastTouch.current > 500) toggleZoom(relative(e.clientX, e.clientY));
        }}
      >
        {failed ? (
          <p className="grid h-full place-items-center text-sm text-white/70">
            Image could not be loaded.
          </p>
        ) : (
          <img
            src={url}
            alt="Image attachment"
            draggable={false}
            onLoad={(e) =>
              setNatural({
                width: e.currentTarget.naturalWidth,
                height: e.currentTarget.naturalHeight,
              })
            }
            onError={() => setFailed(true)}
            className="pointer-events-none absolute left-1/2 top-1/2 max-w-none select-none"
            style={{
              width: image.width || undefined,
              height: image.height || undefined,
              opacity: image.width ? 1 : 0,
              transform: `translate(-50%, -50%) translate(${view.pan.x}px, ${view.pan.y}px) rotate(${view.rotation}deg) scale(${view.zoom})`,
            }}
            data-chat-media-viewer="image"
          />
        )}
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-center gap-1 border-t border-white/10 px-2 py-2">
        <ToolButton
          label="Zoom out"
          onClick={() => zoomTo(view.zoom / 1.4)}
          disabled={view.zoom <= 1}
        >
          <ZoomOut size={19} />
        </ToolButton>
        <span className="min-w-12 text-center text-sm tabular-nums" aria-live="polite">
          {Math.round(view.zoom * 100)}%
        </span>
        <ToolButton
          label="Zoom in"
          onClick={() => zoomTo(view.zoom * 1.4)}
          disabled={view.zoom >= 5}
        >
          <ZoomIn size={19} />
        </ToolButton>
        <ToolButton label="Rotate left" onClick={() => rotate(-90)}>
          <RotateCcw size={19} />
        </ToolButton>
        <ToolButton label="Rotate right" onClick={() => rotate(90)}>
          <RotateCw size={19} />
        </ToolButton>
        <ToolButton label="Reset image view" onClick={() => update(initialImage)}>
          <RefreshCcw size={19} />
        </ToolButton>
      </div>
    </>
  );
}

function VideoViewer({ url, toggleFullscreen }: { url: string; toggleFullscreen: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [pip, setPip] = useState(false);
  const [failed, setFailed] = useState(false);
  const [waiting, setWaiting] = useState(false);
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const enter = () => setPip(true);
    const leave = () => setPip(false);
    el.addEventListener("enterpictureinpicture", enter);
    el.addEventListener("leavepictureinpicture", leave);
    return () => {
      el.removeEventListener("enterpictureinpicture", enter);
      el.removeEventListener("leavepictureinpicture", leave);
    };
  }, []);
  const togglePlay = useCallback(() => {
    const el = video.current;
    if (!el) return;
    if (el.paused) void el.play().catch(() => setPlaying(false));
    else el.pause();
  }, []);
  const seek = useCallback((value: number) => {
    const el = video.current;
    if (!el || !Number.isFinite(el.duration)) return;
    el.currentTime = Math.max(0, Math.min(el.duration, value));
    setTime(el.currentTime);
  }, []);
  const toggleMute = useCallback(() => {
    if (video.current) video.current.muted = !video.current.muted;
  }, []);
  const pictureInPicture = async () => {
    const el = video.current;
    if (!el) return;
    try {
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else await el.requestPictureInPicture();
    } catch {
      /* The browser can decline picture-in-picture. */
    }
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest("button, input, select")) return;
    const el = video.current;
    if (!el) return;
    switch (event.key.toLowerCase()) {
      case " ":
      case "k":
        togglePlay();
        break;
      case "arrowleft":
        seek(el.currentTime - 5);
        break;
      case "arrowright":
        seek(el.currentTime + 5);
        break;
      case "m":
        toggleMute();
        break;
      case "f":
        toggleFullscreen();
        break;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
  };
  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      tabIndex={0}
      data-media-interaction
      onKeyDown={onKeyDown}
      aria-label="Video player"
    >
      <div className="relative flex min-h-0 flex-1 items-center justify-center bg-black">
        <video
          ref={video}
          src={url}
          playsInline
          autoPlay
          preload="metadata"
          className="h-full max-h-full w-full object-contain"
          data-chat-media-viewer="video"
          onClick={togglePlay}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          onDurationChange={(e) =>
            setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)
          }
          onVolumeChange={(e) => {
            setVolume(e.currentTarget.volume);
            setMuted(e.currentTarget.muted);
          }}
          onWaiting={() => setWaiting(true)}
          onPlaying={() => setWaiting(false)}
          onCanPlay={() => setWaiting(false)}
          onError={() => setFailed(true)}
        />
        {failed ? (
          <p className="absolute text-sm text-white/70">Video could not be loaded.</p>
        ) : waiting && playing ? (
          <span className="pointer-events-none absolute text-sm">Loading…</span>
        ) : (
          !playing && (
            <button
              type="button"
              onClick={togglePlay}
              aria-label="Play video"
              className="absolute grid h-14 w-14 place-items-center rounded-full bg-black/65 text-white hover:bg-black/85"
            >
              <Play size={26} fill="currentColor" />
            </button>
          )
        )}
      </div>
      <div className="shrink-0 space-y-1 border-t border-white/10 px-3 py-2">
        <input
          type="range"
          aria-label="Seek video"
          min={0}
          max={duration || 1}
          step={0.1}
          value={Math.min(time, duration || 1)}
          disabled={!duration}
          onChange={(e) => seek(Number(e.target.value))}
          className="block w-full cursor-pointer accent-white"
        />
        <div className="flex flex-wrap items-center gap-1">
          <ToolButton label={playing ? "Pause" : "Play"} onClick={togglePlay}>
            {playing ? <Pause size={19} /> : <Play size={19} />}
          </ToolButton>
          <ToolButton label="Back 10 seconds" onClick={() => seek(time - 10)}>
            <SkipBack size={18} />
          </ToolButton>
          <ToolButton label="Forward 10 seconds" onClick={() => seek(time + 10)}>
            <SkipForward size={18} />
          </ToolButton>
          <ToolButton label={muted || !volume ? "Unmute" : "Mute"} onClick={toggleMute}>
            {muted || !volume ? <VolumeX size={19} /> : <Volume2 size={19} />}
          </ToolButton>
          <input
            type="range"
            aria-label="Volume"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => {
              if (video.current) {
                video.current.volume = Number(e.target.value);
                video.current.muted = false;
              }
            }}
            className="w-16 cursor-pointer accent-white sm:w-20"
          />
          <span className="px-1 text-xs tabular-nums text-white/85">
            {formatMediaTime(time)} / {formatMediaTime(duration)}
          </span>
          <div className="ml-auto flex items-center gap-1">
            <select
              aria-label="Playback speed"
              value={rate}
              onChange={(e) => {
                const next = Number(e.target.value);
                if (video.current) video.current.playbackRate = next;
                setRate(next);
              }}
              className="h-9 rounded-md bg-[#202020] px-1 text-sm text-white"
            >
              {speeds.map((speed) => (
                <option key={speed} value={speed}>
                  {speed}×
                </option>
              ))}
            </select>
            {typeof document !== "undefined" && document.pictureInPictureEnabled && (
              <ToolButton
                label={pip ? "Exit picture-in-picture" : "Picture-in-picture"}
                onClick={() => void pictureInPicture()}
              >
                <PictureInPicture2 size={19} />
              </ToolButton>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Shared dialog for private DM and group attachments. */
export function ChatMediaViewer({ url, type }: { url: string; type: "image" | "video" }) {
  const root = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  useEffect(() => {
    const element = root.current;
    const change = () => setFullscreen(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", change);
    return () => {
      document.removeEventListener("fullscreenchange", change);
      if (document.fullscreenElement === element) void document.exitFullscreen().catch(() => {});
    };
  }, []);
  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else if (root.current?.requestFullscreen) void root.current.requestFullscreen().catch(() => {});
  }, []);
  return (
    <DialogContent
      className="fixed left-1/2 top-1/2 z-[150] flex h-[min(92dvh,900px)] w-[min(96vw,1200px)] max-w-none -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-xl border border-white/15 bg-[#080b09] p-0 text-white shadow-2xl sm:p-0"
      onOpenAutoFocus={(e) => {
        e.preventDefault();
        root.current?.querySelector<HTMLElement>("[data-media-interaction]")?.focus();
      }}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.stopPropagation()}
      aria-describedby={undefined}
    >
      <DialogTitle className="sr-only">
        {type === "image" ? "Image attachment" : "Video attachment"}
      </DialogTitle>
      <div
        ref={root}
        className="flex h-full min-h-0 w-full flex-col bg-[#080b09] fullscreen:h-screen fullscreen:w-screen"
      >
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-white/10 pl-4 pr-12">
          <span className="text-sm font-medium">
            {type === "image" ? "Image" : "Video"} attachment
          </span>
          {typeof document !== "undefined" && document.fullscreenEnabled && (
            <ToolButton
              label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
              onClick={toggleFullscreen}
            >
              {fullscreen ? <Minimize size={19} /> : <Maximize size={19} />}
            </ToolButton>
          )}
        </div>
        {type === "image" ? (
          <ImageViewer url={url} />
        ) : (
          <VideoViewer url={url} toggleFullscreen={toggleFullscreen} />
        )}
      </div>
    </DialogContent>
  );
}
