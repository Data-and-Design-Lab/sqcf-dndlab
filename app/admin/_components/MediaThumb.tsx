"use client";

import Image from "next/image";
import { useState } from "react";
import { FiFileText, FiImage, FiAlertTriangle } from "react-icons/fi";
import { mediaKind } from "@/lib/media";
import { useAdmin } from "./AdminContext";

/** Small preview for an image, video or PDF stored in the media library. */
export function MediaThumb({
  path,
  size = 56,
  className = "",
  controls = false,
}: {
  path: string | null | undefined;
  size?: number | "fill";
  className?: string;
  controls?: boolean;
}) {
  const { mediaUrl } = useAdmin();
  const [broken, setBroken] = useState(false);
  const kind = mediaKind(path);
  const url = mediaUrl(path);
  const box = size === "fill" ? "w-full h-full" : "";
  const style = size === "fill" ? undefined : { width: size, height: size };

  const frame = (child: React.ReactNode) => (
    <div
      style={style}
      className={`relative shrink-0 overflow-hidden rounded-md bg-zinc-100 ring-1 ring-zinc-200 flex items-center justify-center text-zinc-400 ${box} ${className}`}
    >
      {child}
    </div>
  );

  if (kind === "none") return frame(<FiImage aria-label="No image" />);
  if (broken) return frame(<FiAlertTriangle className="text-amber-500" title="File not found" />);
  if (kind === "video")
    return frame(
      <video
        src={`${url}#t=0.5`}
        preload="metadata"
        muted
        playsInline
        controls={controls}
        className="w-full h-full object-cover"
        onError={() => setBroken(true)}
      />
    );
  if (kind === "image")
    return frame(
      <Image
        src={url}
        alt=""
        fill
        sizes={size === "fill" ? "(max-width: 768px) 100vw, 480px" : `${size * 2}px`}
        className="object-cover"
        onError={() => setBroken(true)}
      />
    );
  return frame(<FiFileText aria-label="Document" />);
}
