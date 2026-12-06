import { useEffect, useState } from 'react';
import { Calendar, Download, ExternalLink, X } from 'lucide-react';

export type GalleryCategory = 'Photos' | 'Videos' | 'Results';
export type GalleryMediaType = 'image' | 'video' | 'pdf' | 'drive';

export interface GalleryItem {
  id: string;
  title: string;
  description: string;
  category: GalleryCategory;
  mediaUrl: string;
  videoUrl?: string;
  driveUrl?: string;
  base64Data?: string;
  mediaType?: GalleryMediaType;
  thumbnailUrl?: string;
  fileType: 'image' | 'video' | 'pdf';
  isDrive?: boolean;
  date?: string;
  createdAt?: number;
}

interface GalleryModalProps {
  item: GalleryItem | null;
  onClose: () => void;
}

export const FALLBACK_VIDEO_URL = 'https://www.w3schools.com/html/mov_bbb.mp4';

// Dark-themed inline SVG fallback placeholder image (prevents broken image icons)
export const FALLBACK_IMAGE_URL =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#111318"/>
          <stop offset="100%" stop-color="#08090c"/>
        </linearGradient>
      </defs>
      <rect width="800" height="450" fill="url(#bg)"/>
      <rect x="24" y="24" width="752" height="402" rx="20" fill="none" stroke="#22c55e" stroke-opacity="0.25" stroke-width="2"/>
      <circle cx="400" cy="195" r="42" fill="#D2F865" fill-opacity="0.12" stroke="#D2F865" stroke-opacity="0.45" stroke-width="2"/>
      <rect x="380" y="177" width="40" height="32" rx="4" fill="none" stroke="#D2F865" stroke-width="2.5"/>
      <circle cx="392" cy="188" r="3.5" fill="#D2F865"/>
      <path d="M383 205 l11-11 7 7 7-9 9 13" fill="none" stroke="#D2F865" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="400" y="268" text-anchor="middle" fill="#ffffff" font-family="system-ui, sans-serif" font-size="18" font-weight="700">OK Korean Language Center</text>
      <text x="400" y="294" text-anchor="middle" fill="#8E8E93" font-family="monospace" font-size="13">Media Preview Unavailable</text>
    </svg>`
  );

export function extractYoutubeId(url: string): string | null {
  if (!url || url.startsWith('data:')) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|shorts\/|live\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return match && match[2].length === 11 ? match[2] : null;
}

export function getYoutubeEmbedUrl(url: string): string | null {
  const id = extractYoutubeId(url);
  return id ? `https://www.youtube.com/embed/${id}?autoplay=1&rel=0` : null;
}

export function isGoogleDriveUrl(url: string): boolean {
  const lower = (url || '').trim().toLowerCase();
  return (
    lower.includes('drive.google.com') ||
    lower.includes('docs.google.com') ||
    lower.includes('lh3.googleusercontent.com')
  );
}

export function extractDriveFileId(url: string): string | null {
  const trimmed = (url || '').trim();
  if (!trimmed) return null;

  const dMatch = trimmed.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
  if (dMatch) return dMatch[1];

  const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (idMatch) return idMatch[1];

  return null;
}

export function getDriveImageSrc(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  const fileId = extractDriveFileId(trimmed);
  if (fileId) {
    return `https://drive.google.com/thumbnail?id=${fileId}&sz=w1200`;
  }
  return trimmed;
}

export function getDriveIframePreviewUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';

  const fileId = extractDriveFileId(trimmed);
  if (trimmed.includes('docs.google.com') && fileId) {
    if (trimmed.includes('/spreadsheets/')) {
      return `https://docs.google.com/spreadsheets/d/${fileId}/preview`;
    }
    if (trimmed.includes('/presentation/')) {
      return `https://docs.google.com/presentation/d/${fileId}/preview`;
    }
    return `https://docs.google.com/document/d/${fileId}/preview`;
  }

  if (fileId) {
    return `https://drive.google.com/file/d/${fileId}/preview`;
  }

  return trimmed;
}

export function getDriveDownloadUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  const fileId = extractDriveFileId(trimmed);
  if (fileId) {
    return `https://drive.google.com/uc?export=download&id=${fileId}`;
  }
  return trimmed;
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
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
    if (!item) {
      setVideoSrc('');
      return;
    }

    const rawVideo = item.videoUrl || item.mediaUrl;
    setVideoSrc(resolvePlayableVideoUrl(rawVideo));
  }, [item]);

  // Convert Base64 PDF data URIs to Blob URLs for smooth <iframe> display & download
  useEffect(() => {
    if (!item) {
      setPdfBlobUrl(null);
      return;
    }

    const source = item.base64Data || item.mediaUrl || '';
    if (!source.startsWith('data:application/pdf')) {
      setPdfBlobUrl(null);
      return;
    }

    let objectUrl: string | null = null;
    try {
      const base64Part = source.split(',')[1];
      if (base64Part) {
        const binaryString = atob(base64Part);
        const len = binaryString.length;
        const bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: 'application/pdf' });
        objectUrl = URL.createObjectURL(blob);
        setPdfBlobUrl(objectUrl);
      }
    } catch (err) {
      console.warn('Could not create PDF Blob URL, falling back to data URI:', err);
      setPdfBlobUrl(null);
    }

    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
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

  const rawDriveLink = item.driveUrl || (isGoogleDriveUrl(item.mediaUrl) ? item.mediaUrl : '');
  const isDrive = Boolean(item.isDrive || item.mediaType === 'drive' || rawDriveLink);

  const isPdf =
    !isVideo &&
    (item.mediaType === 'pdf' ||
      item.fileType === 'pdf' ||
      item.category === 'Results' ||
      (item.mediaUrl || '').toLowerCase().includes('.pdf') ||
      (item.base64Data || '').startsWith('data:application/pdf'));

  const youtubeEmbedUrl = isVideo ? getYoutubeEmbedUrl(videoSrc) : null;
  const iframeSource = isDrive
    ? getDriveIframePreviewUrl(rawDriveLink || item.mediaUrl)
    : pdfBlobUrl || item.base64Data || item.mediaUrl;

  const downloadHref = isDrive
    ? getDriveDownloadUrl(rawDriveLink || item.mediaUrl)
    : isPdf
    ? pdfBlobUrl || item.base64Data || item.mediaUrl
    : isVideo
    ? videoSrc
    : item.base64Data || item.mediaUrl || item.thumbnailUrl;

  const openNewTabHref = isDrive
    ? rawDriveLink || item.mediaUrl
    : isVideo
    ? videoSrc
    : pdfBlobUrl || item.mediaUrl || item.base64Data;

  const downloadFileName = `${(item.title || 'ok-korean-media').replace(/[^a-z0-9_-]+/gi, '_')}${
    isPdf ? '.pdf' : ''
  }`;

  const rawImageSrc = item.base64Data || item.mediaUrl || item.thumbnailUrl || '';
  const activeImageSrc = !imageFailed && rawImageSrc ? rawImageSrc : FALLBACK_IMAGE_URL;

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
            {openNewTabHref && (
              <a
                href={openNewTabHref}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 rounded-full bg-[#181A20] hover:bg-[#252832] text-[#A0A0A0] hover:text-white border border-[#2E323E] transition-colors"
                title="Open in new tab"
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
          ) : isPdf || isDrive ? (
            iframeSource ? (
              <iframe
                src={iframeSource}
                title={item.title}
                className="w-full h-[65vh] bg-white border-0"
                allow="autoplay"
              />
            ) : (
              <img
                src={FALLBACK_IMAGE_URL}
                alt={item.title}
                className="w-full max-h-[65vh] object-contain select-none"
              />
            )
          ) : (
            <img
              src={activeImageSrc}
              alt={item.title}
              onError={() => setImageFailed(true)}
              className="w-full max-h-[65vh] object-contain select-none"
            />
          )}
        </div>

        {/* Modal Footer with Metadata & Download Button below media */}
        <div className="p-5 sm:p-6 bg-[#0E0F12] border-t border-[#1C1F26] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base sm:text-lg font-bold text-white">{item.title}</h3>
              <div className="flex items-center gap-2 text-xs text-[#8E8E93] font-mono">
                <span>•</span>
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

          {downloadHref && (
            <a
              href={downloadHref}
              download={isDrive ? undefined : downloadFileName}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#D2F865] hover:bg-[#c2e855] text-[#0A0A0A] font-bold text-xs transition-all shadow-[0_0_15px_rgba(210,248,101,0.25)] shrink-0"
            >
              <Download className="w-4 h-4" />
              <span>Download</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

export default GalleryModal;
