import { useEffect, useState } from 'react';
import { Calendar, ExternalLink, X } from 'lucide-react';

export type GalleryCategory = 'Photos' | 'Videos' | 'Results';

export interface GalleryItem {
  id: string;
  title: string;
  description: string;
  category: GalleryCategory;
  mediaUrl: string;
  videoUrl?: string;
  mediaType?: 'image' | 'video' | 'pdf';
  thumbnailUrl?: string;
  fileType: 'image' | 'video' | 'pdf';
  date?: string;
  createdAt?: number;
}

interface GalleryModalProps {
  item: GalleryItem | null;
  onClose: () => void;
}

export const FALLBACK_VIDEO_URL = 'https://www.w3schools.com/html/mov_bbb.mp4';

export function extractYoutubeId(url: string): string | null {
  if (!url || url.startsWith('data:')) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|shorts\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return match && match[2].length === 11 ? match[2] : null;
}

export function getYoutubeEmbedUrl(url: string): string | null {
  const id = extractYoutubeId(url);
  return id ? `https://www.youtube.com/embed/${id}?autoplay=1&rel=0` : null;
}

export function isLocalFilePath(url: string): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return true;
  return (
    trimmed.startsWith('/') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('../') ||
    trimmed.startsWith('file://')
  );
}

export function resolvePlayableVideoUrl(rawUrl?: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed || isLocalFilePath(trimmed)) {
    return FALLBACK_VIDEO_URL;
  }
  return trimmed;
}

export function GalleryModal({ item, onClose }: GalleryModalProps) {
  const [videoSrc, setVideoSrc] = useState<string>('');

  useEffect(() => {
    if (!item) {
      setVideoSrc('');
      return;
    }

    const rawVideo = item.videoUrl || item.mediaUrl;
    setVideoSrc(resolvePlayableVideoUrl(rawVideo));
  }, [item]);

  useEffect(() => {
    if (!item) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [item, onClose]);

  if (!item) return null;

  const isVideo =
    item.mediaType === 'video' ||
    item.fileType === 'video' ||
    item.category === 'Videos';
  const isPdf =
    item.mediaType === 'pdf' ||
    item.fileType === 'pdf' ||
    item.category === 'Results';

  const activeExternalUrl = isVideo ? videoSrc : item.mediaUrl;
  const youtubeEmbedUrl = isVideo ? getYoutubeEmbedUrl(videoSrc) : null;

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-3 sm:p-6 bg-black/90 backdrop-blur-xl animate-in fade-in duration-200"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative w-full max-w-4xl bg-[#111216] border border-[#262832] rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header Bar */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-[#22242e] bg-[#0C0D10]/90">
          <div className="flex items-center gap-2.5">
            <span
              className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                item.category === 'Results'
                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                  : item.category === 'Videos'
                  ? 'bg-[#22c55e]/20 border-[#22c55e]/40 text-[#4ade80]'
                  : 'bg-[#D2F865]/20 border-[#D2F865]/40 text-[#D2F865]'
              }`}
            >
              {item.category}
            </span>
            {item.date && (
              <span className="inline-flex items-center gap-1 text-xs text-[#8E8E93] font-mono">
                <Calendar className="w-3 h-3" />
                <span>{item.date}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {activeExternalUrl && (
              <a
                href={activeExternalUrl}
                download={activeExternalUrl.startsWith('data:') ? `${item.title}` : undefined}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-full bg-[#181A20] hover:bg-[#252832] text-[#A0A0A0] hover:text-white border border-[#2E323E] transition-colors"
                title="Open or download file"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full bg-[#181A20] hover:bg-[#252832] text-[#A0A0A0] hover:text-white border border-[#2E323E] transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Media Display Area */}
        <div className="relative bg-black flex items-center justify-center overflow-hidden flex-1 min-h-[300px] max-h-[65vh]">
          {isVideo ? (
            youtubeEmbedUrl ? (
              <iframe
                src={youtubeEmbedUrl}
                title={item.title}
                className="w-full h-full aspect-video min-h-[360px]"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <video
                key={videoSrc}
                src={videoSrc}
                controls
                autoPlay
                playsInline
                onError={() => {
                  if (videoSrc !== FALLBACK_VIDEO_URL) {
                    setVideoSrc(FALLBACK_VIDEO_URL);
                  }
                }}
                className="w-full max-h-[65vh] object-contain"
              />
            )
          ) : isPdf ? (
            item.mediaUrl ? (
              <iframe
                src={item.mediaUrl}
                title={item.title}
                className="w-full h-[65vh] bg-white border-0"
              />
            ) : (
              <div className="py-16 px-6 text-center text-[#8E8E93] text-sm font-mono">
                PDF document unavailable.
              </div>
            )
          ) : item.mediaUrl || item.thumbnailUrl ? (
            <img
              src={item.mediaUrl || item.thumbnailUrl}
              alt={item.title}
              className="w-full max-h-[65vh] object-contain select-none"
            />
          ) : (
            <div className="py-16 px-6 text-center text-[#8E8E93] text-sm font-mono">
              Image unavailable.
            </div>
          )}
        </div>

        {/* Modal Metadata & Caption Footer */}
        <div className="p-5 sm:p-6 bg-[#0E0F12] border-t border-[#1C1F26]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base sm:text-lg font-bold text-white">{item.title}</h3>
            <div className="flex items-center gap-2 text-xs text-[#8E8E93] font-mono">
              <span>{item.category}</span>
              {item.date && (
                <>
                  <span>•</span>
                  <span>{item.date}</span>
                </>
              )}
            </div>
          </div>
          {item.description && (
            <p className="text-xs sm:text-sm text-[#8E8E93] mt-1.5 leading-relaxed">
              {item.description}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export default GalleryModal;
