import { useEffect, useState } from 'react';
import { ref, onValue } from 'firebase/database';
import {
  Sparkles,
  Image as ImageIcon,
  Video as VideoIcon,
  FileText,
  Play,
  ExternalLink,
  Maximize2,
  Calendar,
  Layers,
  ArrowUpRight,
  Filter,
} from 'lucide-react';
import { rtdb } from '../utils/firebaseRtdb';
import {
  GalleryModal,
  FALLBACK_IMAGE_URL,
  extractYoutubeId,
  isGoogleDriveUrl,
  getDriveImageSrc,
  type GalleryCategory,
  type GalleryItem,
  type GalleryMediaType,
} from './GalleryModal';

export type { GalleryCategory, GalleryItem, GalleryMediaType };

type FilterTab = 'All' | 'Results' | 'Photos' | 'Videos';

const FILTER_TABS: { id: FilterTab; label: string; icon: any }[] = [
  { id: 'All', label: 'All Media', icon: Layers },
  { id: 'Results', label: 'Results & Pass Lists', icon: FileText },
  { id: 'Photos', label: 'Photos', icon: ImageIcon },
  { id: 'Videos', label: 'Videos', icon: VideoIcon },
];

function getYoutubeThumbnailUrl(url: string): string | null {
  const id = extractYoutubeId(url);
  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
}

function resolveTimestamp(val: Record<string, any>): number {
  if (typeof val?.createdAt === 'number' && !Number.isNaN(val.createdAt)) {
    return val.createdAt;
  }
  if (typeof val?.createdAt === 'string') {
    const parsed = Date.parse(val.createdAt);
    if (!Number.isNaN(parsed)) return parsed;
  }
  if (typeof val?.timestamp === 'number' && !Number.isNaN(val.timestamp)) {
    return val.timestamp;
  }
  if (typeof val?.updatedAt === 'number' && !Number.isNaN(val.updatedAt)) {
    return val.updatedAt;
  }
  if (val?.date) {
    const parsed = Date.parse(String(val.date));
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

function formatItemDate(val: Record<string, any>, timestamp: number): string {
  const explicitDate = val?.date || val?.addedDate || val?.createdDate;
  if (explicitDate && String(explicitDate).trim()) {
    return String(explicitDate).trim();
  }
  if (timestamp > 0) {
    return new Date(timestamp).toISOString().slice(0, 10);
  }
  return '';
}

function isLikelyBase64(str: string): boolean {
  const compact = str.replace(/\s+/g, '');
  return compact.length >= 32 && /^[A-Za-z0-9+/=]+$/.test(compact);
}

function normalizeBase64OrUrl(
  rawValue: unknown,
  fallbackType: 'image' | 'video' | 'pdf',
  explicitMimeType?: string
): string {
  if (!rawValue || typeof rawValue !== 'string') return '';
  const trimmed = rawValue.trim();
  const lower = trimmed.toLowerCase();
  if (!trimmed || lower === 'null' || lower === 'undefined' || lower === 'none') {
    return '';
  }

  if (
    trimmed.startsWith('data:') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }

  if (!isLikelyBase64(trimmed)) {
    return '';
  }

  let mime = explicitMimeType?.trim();
  if (!mime) {
    if (trimmed.startsWith('JVBERi0')) mime = 'application/pdf';
    else if (trimmed.startsWith('/9j/')) mime = 'image/jpeg';
    else if (trimmed.startsWith('iVBORw0')) mime = 'image/png';
    else if (trimmed.startsWith('R0lGOD')) mime = 'image/gif';
    else if (trimmed.startsWith('UklGR')) mime = 'image/webp';
    else if (fallbackType === 'pdf') mime = 'application/pdf';
    else if (fallbackType === 'video') mime = 'video/mp4';
    else mime = 'image/jpeg';
  }

  return `data:${mime};base64,${trimmed}`;
}

function normalizeGalleryCategory(
  rawCategory: unknown,
  rawMediaType: unknown,
  isDrive: boolean,
  isPdfSource: boolean,
  isVideoSource: boolean
): GalleryCategory {
  const cat = String(rawCategory || '').trim().toLowerCase();
  const mType = String(rawMediaType || '').trim().toLowerCase();

  if (cat.includes('result') || cat.includes('pdf') || mType === 'pdf' || isPdfSource || isDrive || mType.includes('drive')) {
    return 'Results';
  }
  if (cat.includes('video') || mType === 'video' || isVideoSource) {
    return 'Videos';
  }
  if (cat.includes('photo') || cat.includes('image') || mType === 'image') {
    return 'Photos';
  }
  return 'Photos';
}

function matchesFilterTab(item: GalleryItem, tab: FilterTab): boolean {
  if (tab === 'All') return true;
  if (tab === 'Results') {
    return (
      item.mediaType === 'pdf' ||
      item.mediaType === 'drive' ||
      item.fileType === 'pdf' ||
      Boolean(item.isDrive) ||
      item.category === 'Results'
    );
  }
  if (tab === 'Videos') {
    return item.mediaType === 'video' || item.fileType === 'video' || item.category === 'Videos';
  }
  // Photos: images only (exclude pdf/drive/video)
  return (
    (item.mediaType === 'image' || item.fileType === 'image' || item.category === 'Photos') &&
    item.mediaType !== 'pdf' &&
    item.mediaType !== 'drive' &&
    item.mediaType !== 'video' &&
    !item.isDrive
  );
}

export function Gallery() {
  const [galleryNodeItems, setGalleryNodeItems] = useState<GalleryItem[]>([]);
  const [websiteVideoItems, setWebsiteVideoItems] = useState<GalleryItem[]>([]);
  const [loadingGallery, setLoadingGallery] = useState(true);
  const [loadingVideos, setLoadingVideos] = useState(true);
  const [activeTab, setActiveTab] = useState<FilterTab>('All');
  const [selectedItem, setSelectedItem] = useState<GalleryItem | null>(null);
  const [failedImageIds, setFailedImageIds] = useState<Record<string, boolean>>({});

  // 1. Real-time Firebase RTDB listener for /website_gallery (Images, PDFs, Google Drive links)
  useEffect(() => {
    const galleryRef = ref(rtdb, 'website_gallery');

    const unsubscribe = onValue(
      galleryRef,
      (snapshot) => {
        const data = snapshot.val();
        if (!data || typeof data !== 'object') {
          setGalleryNodeItems([]);
          setLoadingGallery(false);
          return;
        }

        const parsed: GalleryItem[] = Object.entries(data)
          .filter(([, val]) => {
            if (!val || typeof val !== 'object') return false;
            return (val as Record<string, any>).isPublished !== false;
          })
          .map(([key, rawVal]) => {
            const val = rawVal as Record<string, any>;
            const rawDriveUrl = String(val.driveUrl || val.googleDriveUrl || '').trim();
            const rawBase64 = String(
              val.base64Data || val.base64 || val.fileBase64 || val.dataUrl || val.fileData || ''
            ).trim();
            const rawVideoUrl = String(val.videoUrl || val.youtubeUrl || '').trim();
            const rawMediaUrl = String(
              val.mediaUrl || val.downloadURL || val.url || val.src || ''
            ).trim();

            const combinedHint = (
              rawDriveUrl ||
              rawVideoUrl ||
              rawMediaUrl ||
              rawBase64
            ).toLowerCase();
            const explicitMediaType = String(val.mediaType || val.fileType || '').toLowerCase();

            const isDrive =
              Boolean(rawDriveUrl) ||
              isGoogleDriveUrl(rawMediaUrl) ||
              explicitMediaType.includes('drive');

            const isPdfHint =
              explicitMediaType.includes('pdf') ||
              combinedHint.includes('.pdf') ||
              combinedHint.startsWith('data:application/pdf') ||
              combinedHint.startsWith('jvberi0');

            const isVideoHint =
              explicitMediaType.includes('video') ||
              Boolean(rawVideoUrl) ||
              combinedHint.includes('youtube') ||
              combinedHint.includes('youtu.be') ||
              combinedHint.includes('.mp4') ||
              combinedHint.includes('.webm');

            const category = normalizeGalleryCategory(
              val.category,
              val.mediaType || val.fileType,
              isDrive,
              isPdfHint,
              isVideoHint
            );

            const fileType: 'image' | 'video' | 'pdf' =
              isPdfHint || isDrive || category === 'Results'
                ? 'pdf'
                : isVideoHint || category === 'Videos'
                ? 'video'
                : 'image';

            const mediaType: GalleryMediaType = isDrive ? 'drive' : fileType;

            const normalizedBase64 = normalizeBase64OrUrl(rawBase64, fileType, val.mimeType);
            const normalizedMediaUrl =
              (isDrive ? rawDriveUrl || rawMediaUrl : '') ||
              rawVideoUrl ||
              normalizeBase64OrUrl(rawMediaUrl, fileType, val.mimeType) ||
              normalizedBase64;

            const rawThumb = String(
              val.thumbnailUrl || val.thumbnail || val.thumbUrl || val.imageUrl || ''
            ).trim();

            let resolvedThumb = normalizeBase64OrUrl(rawThumb, 'image', val.thumbnailMimeType);
            if (!resolvedThumb) {
              if (mediaType === 'image') {
                resolvedThumb = normalizedBase64 || normalizedMediaUrl;
              } else if (mediaType === 'video' && (rawVideoUrl || normalizedMediaUrl)) {
                resolvedThumb = getYoutubeThumbnailUrl(rawVideoUrl || normalizedMediaUrl) || '';
              } else if (isDrive) {
                resolvedThumb = getDriveImageSrc(rawDriveUrl || normalizedMediaUrl);
              }
            }

            const timestamp = resolveTimestamp(val);

            return {
              id: key,
              title: String(val.title || val.aiTitle || 'Untitled Media').trim(),
              description: String(val.description || val.aiDescription || '').trim(),
              category,
              mediaUrl: normalizedMediaUrl,
              videoUrl: mediaType === 'video' ? rawVideoUrl || normalizedMediaUrl : undefined,
              driveUrl: rawDriveUrl || (isDrive ? normalizedMediaUrl : undefined),
              base64Data: normalizedBase64 || undefined,
              mediaType,
              thumbnailUrl: resolvedThumb,
              fileType,
              isDrive,
              date: formatItemDate(val, timestamp),
              createdAt: timestamp,
            };
          });

        parsed.sort((a, b) => {
          const diff = (b.createdAt || 0) - (a.createdAt || 0);
          if (diff !== 0) return diff;
          return b.id.localeCompare(a.id);
        });

        setGalleryNodeItems(parsed);
        setFailedImageIds({});
        setLoadingGallery(false);
      },
      (error) => {
        console.error('Firebase RTDB /website_gallery listener error:', error);
        setGalleryNodeItems([]);
        setLoadingGallery(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // 2. Real-time Firebase RTDB listener for /website_videos (Published videos from OEC Admin Panel)
  useEffect(() => {
    const videosRef = ref(rtdb, 'website_videos');

    const unsubscribe = onValue(
      videosRef,
      (snapshot) => {
        const data = snapshot.val();
        if (!data || typeof data !== 'object') {
          setWebsiteVideoItems([]);
          setLoadingVideos(false);
          return;
        }

        const publishedVideos: GalleryItem[] = Object.entries(data)
          .filter(([, val]) => {
            if (!val || typeof val !== 'object') return false;
            return (val as Record<string, any>).isPublished === true;
          })
          .map(([key, rawVal]) => {
            const val = rawVal as Record<string, any>;
            const youtubeLink = String(
              val.youtubeUrl ||
                val.videoUrl ||
                val.youtubeLink ||
                val.url ||
                val.link ||
                val.mediaUrl ||
                ''
            ).trim();

            const dbThumbnail = String(
              val.thumbnailUrl ||
                val.thumbnail ||
                val.thumbUrl ||
                val.imageUrl ||
                val.image ||
                ''
            ).trim();

            const timestamp = resolveTimestamp(val);
            const fallbackThumb = youtubeLink ? getYoutubeThumbnailUrl(youtubeLink) || '' : '';

            return {
              id: `video-${key}`,
              title: String(val.title || val.aiTitle || val.customTitle || 'Korean Lesson Video').trim(),
              description: String(
                val.description || val.aiDescription || val.shortDescription || val.summary || ''
              ).trim(),
              category: 'Videos',
              mediaUrl: youtubeLink,
              videoUrl: youtubeLink,
              mediaType: 'video',
              thumbnailUrl: dbThumbnail || fallbackThumb,
              fileType: 'video',
              date: formatItemDate(val, timestamp),
              createdAt: timestamp,
            };
          });

        publishedVideos.sort((a, b) => {
          const diff = (b.createdAt || 0) - (a.createdAt || 0);
          if (diff !== 0) return diff;
          return b.id.localeCompare(a.id);
        });

        setWebsiteVideoItems(publishedVideos);
        setFailedImageIds({});
        setLoadingVideos(false);
      },
      (error) => {
        console.error('Firebase RTDB /website_videos listener error:', error);
        setWebsiteVideoItems([]);
        setLoadingVideos(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const allItems: GalleryItem[] = [...websiteVideoItems, ...galleryNodeItems].sort((a, b) => {
    const diff = (b.createdAt || 0) - (a.createdAt || 0);
    if (diff !== 0) return diff;
    return b.id.localeCompare(a.id);
  });

  const filteredItems = allItems.filter((item) => matchesFilterTab(item, activeTab));
  const isLoading = loadingGallery && loadingVideos;

  return (
    <section id="gallery" className="relative py-24 sm:py-32 bg-[#080808] overflow-hidden">
      <div
        className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[500px] bg-[#D2F865]/[0.03] blur-[160px] pointer-events-none rounded-full"
        aria-hidden="true"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-12 border-b border-[#1A1A1A]">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#141414] border border-[#242424] text-xs font-semibold text-[#D2F865] mb-4">
              <Sparkles className="w-3.5 h-3.5" />
              <span className="tracking-widest uppercase text-[11px]">Official Media &amp; Results</span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-tight">
              Center <span className="text-[#D2F865]">Gallery</span> &amp; Achievements
            </h2>
            <p className="text-sm sm:text-base text-[#8E8E93] max-w-xl mt-3 leading-relaxed">
              Explore real classroom sessions, visa celebrations, student testimonials, and official
              EPS-TOPIK examination results directly from the OK Korean Language Center archives.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#141414] border border-[#262626] text-xs text-[#A0A0A0]">
              <span className="w-2 h-2 rounded-full bg-[#00ff66] animate-pulse" />
              <span>Live Firebase Sync ({filteredItems.length} items)</span>
            </span>
          </div>
        </div>

        {/* Filter Navigation Tabs */}
        <div className="flex items-center gap-2 sm:gap-3 py-8 overflow-x-auto no-scrollbar">
          <div className="text-xs text-[#666666] uppercase font-mono tracking-wider mr-2 hidden sm:flex items-center gap-1.5 shrink-0">
            <Filter className="w-3.5 h-3.5" />
            <span>Filter:</span>
          </div>
          {FILTER_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const count = allItems.filter((item) => matchesFilterTab(item, tab.id)).length;

            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#D2F865] text-[#0A0A0A] shadow-[0_0_20px_rgba(210,248,101,0.35)] scale-[1.02]'
                    : 'bg-[#141414] hover:bg-[#1C1C1C] text-[#8E8E93] hover:text-white border border-[#262626]'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-[#0A0A0A]' : 'text-[#8E8E93]'}`} />
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                    isActive ? 'bg-black/15 text-black' : 'bg-[#222222] text-[#A0A0A0]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Media Responsive Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 pt-4">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="rounded-3xl bg-[#111214] border border-[#22242a] p-4 h-80 animate-pulse flex flex-col justify-between"
              >
                <div className="w-full h-48 bg-[#1e2026] rounded-2xl" />
                <div className="space-y-2 mt-4">
                  <div className="w-3/4 h-4 bg-[#1e2026] rounded" />
                  <div className="w-1/2 h-3 bg-[#1e2026] rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="text-center py-20 px-4 rounded-3xl bg-[#101114]/80 border border-[#222] backdrop-blur-md">
            <div className="w-14 h-14 rounded-2xl bg-[#1A1A1A] border border-[#2B2B2B] flex items-center justify-center mx-auto text-[#666666] mb-4">
              <Layers className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">No media available in this category</h3>
            <p className="text-xs sm:text-sm text-[#8E8E93] max-w-md mx-auto">
              Media published from the Admin Console to Firebase Realtime Database will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {filteredItems.map((item) => {
              const isVideo =
                item.mediaType === 'video' || item.fileType === 'video' || item.category === 'Videos';
              const isDrive = Boolean(
                item.isDrive || item.mediaType === 'drive' || item.driveUrl || isGoogleDriveUrl(item.mediaUrl)
              );
              const isPdfOrDrive =
                !isVideo &&
                (item.mediaType === 'pdf' ||
                  item.mediaType === 'drive' ||
                  isDrive ||
                  item.fileType === 'pdf' ||
                  item.category === 'Results');

              const youtubeUrl = item.videoUrl || item.mediaUrl;
              const imageSource = item.base64Data || item.thumbnailUrl || item.mediaUrl;
              const videoThumbSource = item.thumbnailUrl || getYoutubeThumbnailUrl(youtubeUrl) || '';

              const resolvedCardImg = isVideo
                ? !failedImageIds[item.id] && videoThumbSource
                  ? videoThumbSource
                  : FALLBACK_IMAGE_URL
                : !failedImageIds[item.id] && imageSource
                ? imageSource
                : FALLBACK_IMAGE_URL;

              return (
                <div
                  key={item.id}
                  className="group relative rounded-3xl bg-[#101114]/80 backdrop-blur-md border border-[#22252c] hover:border-[#D2F865]/50 transition-all duration-300 overflow-hidden flex flex-col shadow-xl hover:shadow-[0_0_30px_rgba(210,248,101,0.12)] hover:-translate-y-1"
                >
                  {/* Media Visual Area */}
                  <div
                    onClick={() => setSelectedItem(item)}
                    className="relative aspect-video w-full overflow-hidden bg-[#0A0A0A] cursor-pointer"
                  >
                    {isPdfOrDrive ? (
                      <div className="relative w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-[#121316] to-[#0A0A0A]">
                        {item.thumbnailUrl && !failedImageIds[item.id] ? (
                          <>
                            <img
                              src={item.thumbnailUrl}
                              alt={item.title}
                              onError={() =>
                                setFailedImageIds((prev) => ({ ...prev, [item.id]: true }))
                              }
                              className="absolute inset-0 w-full h-full object-cover opacity-35 group-hover:opacity-45 group-hover:scale-105 transition-all duration-500"
                            />
                            <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" />
                          </>
                        ) : null}
                        <div className="relative z-10 flex flex-col items-center text-center">
                          <div className="w-14 h-14 rounded-2xl bg-[#D2F865]/10 border border-[#D2F865]/30 flex items-center justify-center text-[#D2F865] shadow-[0_0_20px_rgba(210,248,101,0.2)] mb-3 group-hover:scale-110 transition-transform">
                            <FileText className="w-7 h-7" />
                          </div>
                          <span className="text-xs font-mono font-semibold text-white uppercase tracking-wider">
                            {isDrive ? 'GOOGLE DRIVE DOCUMENT' : 'OFFICIAL RESULT DOCUMENT'}
                          </span>
                          <span className="text-[11px] text-[#8E8E93] mt-1">
                            {isDrive ? 'Drive Preview & Download' : 'Verified PDF Gazette'}
                          </span>
                        </div>
                      </div>
                    ) : isVideo ? (
                      <div className="relative w-full h-full">
                        <img
                          src={resolvedCardImg}
                          alt={item.title}
                          onError={() =>
                            setFailedImageIds((prev) => ({ ...prev, [item.id]: true }))
                          }
                          className="w-full h-full object-cover group-hover:scale-105 transition-all duration-500"
                        />
                        <div className="absolute inset-0 bg-black/40 group-hover:bg-black/20 transition-colors" />

                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="w-14 h-14 rounded-full bg-[#D2F865] text-[#0A0A0A] flex items-center justify-center shadow-[0_0_25px_rgba(210,248,101,0.6)] group-hover:scale-115 transition-transform duration-300">
                            <Play className="w-6 h-6 ml-1 fill-[#0A0A0A]" />
                          </div>
                        </div>

                        <div className="absolute bottom-3 right-3 px-2 py-0.5 rounded-md bg-black/80 backdrop-blur-md text-[10px] font-mono text-white flex items-center gap-1 border border-white/10">
                          <VideoIcon className="w-3 h-3 text-[#D2F865]" />
                          <span>Video</span>
                        </div>
                      </div>
                    ) : (
                      <div className="relative w-full h-full">
                        <img
                          src={resolvedCardImg}
                          alt={item.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-all duration-500"
                          onError={() =>
                            setFailedImageIds((prev) => ({ ...prev, [item.id]: true }))
                          }
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-end p-3">
                          <span className="p-2 rounded-full bg-black/70 text-white backdrop-blur-md border border-white/20">
                            <Maximize2 className="w-4 h-4" />
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Top Badges */}
                    <div className="absolute top-3 left-3 flex items-center gap-2 z-10">
                      <span
                        className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border backdrop-blur-md ${
                          item.category === 'Results'
                            ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                            : item.category === 'Videos'
                            ? 'bg-[#22c55e]/15 border-[#22c55e]/40 text-[#4ade80]'
                            : 'bg-[#D2F865]/15 border-[#D2F865]/40 text-[#D2F865]'
                        }`}
                      >
                        {item.category}
                      </span>
                    </div>

                    {item.date && (
                      <div className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-black/70 backdrop-blur-md border border-white/10 text-[10px] font-mono text-[#A0A0A0] flex items-center gap-1 z-10">
                        <Calendar className="w-2.5 h-2.5" />
                        <span>{item.date}</span>
                      </div>
                    )}
                  </div>

                  {/* Card Content */}
                  <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <h3
                        onClick={() => setSelectedItem(item)}
                        className="text-base sm:text-lg font-bold text-white group-hover:text-[#D2F865] transition-colors leading-snug cursor-pointer"
                      >
                        {item.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#8E8E93] mt-2 line-clamp-2 leading-relaxed">
                        {item.description || 'Official media publication from OK Korean Language Center.'}
                      </p>
                    </div>

                    {/* Action Bar */}
                    <div className="mt-5 pt-4 border-t border-[#1C1F26] flex items-center justify-between gap-3">
                      {isPdfOrDrive ? (
                        <button
                          onClick={() => setSelectedItem(item)}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#D2F865] hover:bg-[#c2e855] text-black font-semibold text-xs transition-all hover:scale-[1.02] shadow-[0_0_15px_rgba(210,248,101,0.25)] cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>View PDF</span>
                          <ExternalLink className="w-3 h-3 ml-0.5" />
                        </button>
                      ) : isVideo ? (
                        youtubeUrl && (youtubeUrl.includes('youtube') || youtubeUrl.includes('youtu.be')) ? (
                          <a
                            href={youtubeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1C1F26] hover:bg-[#252830] text-white hover:text-[#D2F865] border border-[#2E323D] font-semibold text-xs transition-all cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 fill-current text-[#D2F865]" />
                            <span>Watch Video</span>
                            <ArrowUpRight className="w-3.5 h-3.5 text-[#8E8E93]" />
                          </a>
                        ) : (
                          <button
                            onClick={() => setSelectedItem(item)}
                            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1C1F26] hover:bg-[#252830] text-white hover:text-[#D2F865] border border-[#2E323D] font-semibold text-xs transition-all cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 fill-current text-[#D2F865]" />
                            <span>Watch Video</span>
                            <ArrowUpRight className="w-3.5 h-3.5 text-[#8E8E93]" />
                          </button>
                        )
                      ) : (
                        <button
                          onClick={() => setSelectedItem(item)}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1C1F26] hover:bg-[#252830] text-white hover:text-[#D2F865] border border-[#2E323D] font-semibold text-xs transition-all cursor-pointer"
                        >
                          <ImageIcon className="w-3.5 h-3.5 text-[#D2F865]" />
                          <span>View Full Photo</span>
                          <Maximize2 className="w-3.5 h-3.5 text-[#8E8E93]" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Full-Screen Lightbox / Media Modal */}
      <GalleryModal item={selectedItem} onClose={() => setSelectedItem(null)} />
    </section>
  );
}

export default Gallery;
