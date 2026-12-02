"use client";

import { useEffect, useState } from "react";
import { INTRO_VIDEO } from "@/lib/introVideo";
import { track } from "@/lib/track";

/** Full-screen popup that plays the launch video from YouTube (privacy-enhanced mode). */
export function IntroVideoModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [tall, setTall] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTall(!!INTRO_VIDEO.shortsId && window.matchMedia("(max-width: 640px) and (orientation: portrait)").matches);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open || !INTRO_VIDEO.youtubeId) return null;
  const id = tall ? INTRO_VIDEO.shortsId : INTRO_VIDEO.youtubeId;
  const src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="FeedbackPro overview video"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0F1523]/85 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close video"
        className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white text-2xl leading-none"
      >
        ×
      </button>
      <div
        className={tall ? "w-full max-w-[420px] aspect-[9/16] max-h-[90vh]" : "w-full max-w-5xl aspect-video"}
        onClick={(e) => e.stopPropagation()}
      >
        <iframe
          src={src}
          title={INTRO_VIDEO.title}
          className="w-full h-full rounded-xl shadow-2xl bg-black"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin" // YouTube refuses embeds with no referrer (error 153)
          allowFullScreen
        />
      </div>
    </div>
  );
}

/** Round play button laid over the hero image. */
export function PlayOverlay({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Watch the 70-second overview"
      className="group absolute inset-0 flex items-center justify-center rounded-2xl"
    >
      <span className="flex items-center justify-center w-20 h-20 rounded-full bg-[#2563eb] text-white shadow-xl ring-8 ring-white/60 dark:ring-white/20 transition-transform group-hover:scale-110">
        <svg viewBox="0 0 24 24" className="w-8 h-8 ml-1" fill="currentColor" aria-hidden="true">
          <path d="M8 5v14l11-7z" />
        </svg>
      </span>
    </button>
  );
}

export const trackVideoOpen = (placement: string) =>
  track("video_play", { video: "intro", placement });
