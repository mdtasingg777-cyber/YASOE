"use client";
import { PointerEvent, useRef, useState } from "react";

type Props = { label: string; src: string; outWidth: number; outHeight: number; saved: string; disabled?: boolean; onApply: (file: File) => Promise<void> };

/** Drag to choose the visible area, zoom with the slider, then apply. The original photo is never changed. */
export function HeroCropper({ label, src, outWidth, outHeight, saved, disabled, onApply }: Props) {
  const aspect = outWidth / outHeight;
  const img = useRef<HTMLImageElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState({ x: 0.5, y: 0.5 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const cropW = size.w ? Math.min(size.w, size.h * aspect) / zoom : 0;
  const cropH = cropW / aspect;
  const clamp = (v: number, half: number) => Math.min(1 - half, Math.max(half, v));
  const cx = size.w ? clamp(center.x, cropW / 2 / size.w) : 0.5;
  const cy = size.h ? clamp(center.y, cropH / 2 / size.h) : 0.5;
  const x = cx * size.w - cropW / 2;
  const y = cy * size.h - cropH / 2;

  function move(e: PointerEvent<HTMLDivElement>) {
    if (!drag.current || !cropW) return;
    const scale = cropW / e.currentTarget.clientWidth;
    const dx = ((e.clientX - drag.current.x) * scale) / size.w;
    const dy = ((e.clientY - drag.current.y) * scale) / size.h;
    drag.current = { x: e.clientX, y: e.clientY };
    setCenter({ x: cx - dx, y: cy - dy });
  }

  async function apply() {
    if (!img.current || !cropW) return;
    setBusy(true);
    setError("");
    try {
      const width = Math.max(1, Math.round(Math.min(outWidth, cropW)));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = Math.max(1, Math.round(width / aspect));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Your browser could not crop this image.");
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(img.current, x, y, cropW, cropH, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.86));
      if (!blob) throw new Error("Your browser could not crop this image.");
      await onApply(new File([blob], `hero-${outWidth}x${outHeight}.jpg`, { type: "image/jpeg" }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Crop failed.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="hero-cropper">
    <span className="field-label">{label}</span>
    <div className="hero-crop-frame" style={{ aspectRatio: `${outWidth} / ${outHeight}`, maxWidth: aspect < 1 ? 240 : 520 }}
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY }; }}
      onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={img} src={src} alt="" draggable={false}
        onLoad={e => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
        style={cropW ? { width: `${(size.w / cropW) * 100}%`, left: `${(-x / cropW) * 100}%`, top: `${(-y / cropH) * 100}%` } : { width: "100%" }} />
      <i className="hero-crop-safe" />
    </div>
    <label className="hero-crop-zoom">Zoom
      <input type="range" min={1} max={3} step={0.01} value={zoom} onChange={e => setZoom(Number(e.target.value))} />
    </label>
    <button type="button" className="button button-dark button-small" disabled={busy || disabled || !cropW} onClick={apply}>{busy ? "Saving crop…" : "Apply crop"}</button>
    {error && <p className="form-error" role="alert">{error}</p>}
    {saved && <div className="hero-crop-result"><small>Applied crop:</small>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={saved} alt={`${label} result`} /></div>}
  </div>;
}
