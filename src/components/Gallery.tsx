import { useState } from 'react';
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
import {
  GalleryModal,
  FALLBACK_VIDEO_URL,
  extractYoutubeId,
  getYoutubeEmbedUrl,
  resolvePlayableVideoUrl,
  type GalleryCategory,
  type GalleryItem,
} from './GalleryModal';

export type { GalleryCategory, GalleryItem };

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

const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 'chapter-1-2nd-half-dialogue',
    title: 'Chapter 1: 2nd Half Dialogue Practice',
    description:
      'Covers the 2nd half dialogue of Chapter 1, focusing on natural Korean pronunciation, polite introductions, and everyday conversation practice.',
    category: 'Videos',
    mediaUrl: FALLBACK_VIDEO_URL,
    videoUrl: FALLBACK_VIDEO_URL,
    mediaType: 'video',
    fileType: 'video',
    date: '2026-12-02',
    createdAt: 1796235923682,
  },
  {
    id: 'eps-topik-round-1-pass-list',
    title: '2026 EPS-TOPIK Round 1 Official Pass List',
    description:
      'Official result gazette verifying our students selected for South Korea E-9 manufacturing work permits.',
    category: 'Results',
    mediaUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    thumbnailUrl:
      'https://images.unsplash.com/photo-1450133064473-71024230f91b?auto=format&fit=crop&w=800&q=80',
    mediaType: 'pdf',
    fileType: 'pdf',
    date: 'March 2026',
    createdAt: 1796100000000,
  },
  {
    id: 'seoul-native-faculty-immersion',
    title: 'Seoul Native Faculty Spoken Immersion Session',
    description:
      'Interactive classroom workshop on natural Korean speech, honorifics, and workplace dialogues.',
    category: 'Photos',
    mediaUrl:
      'https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&w=1200&q=80',
    thumbnailUrl:
      'https://images.unsplash.com/photo-1577896851231-70ef18881754?auto=format&fit=crop&w=800&q=80',
    mediaType: 'image',
    fileType: 'image',
    date: 'February 2026',
    createdAt: 1795900000000,
  },
  {
    id: 'eps-topik-listening-drill',
    title: 'EPS-TOPIK Question Bank & Mock Listening Drill',
    description:
      'Real-time auditory training imitating official CBT computer-based exam environments.',
    category: 'Videos',
    mediaUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    thumbnailUrl:
      'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80',
    mediaType: 'video',
    fileType: 'video',
    date: 'January 2026',
    createdAt: 1795500000000,
  },
  {
    id: 'visa-issuance-ceremony',
    title: 'South Korea Visa Issuance & Passport Handover Ceremony',
    description:
      'Annual celebratory ceremony for candidates departing for Incheon International Airport.',
    category: 'Photos',
    mediaUrl:
      'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1200&q=80',
    thumbnailUrl:
      'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=800&q=80',
    mediaType: 'image',
    fileType: 'image',
    date: 'January 2026',
    createdAt: 1795100000000,
  },
  {
    id: 'topik-ii-distinction-award',
    title: 'TOPIK II Academic Distinction Award Certificate',
    description:
      'High-score merit awards achieving Level 5 & Level 6 certification for university admissions in Seoul.',
    category: 'Results',
    mediaUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    thumbnailUrl:
      'https://images.unsplash.com/photo-1589330694653-ded6df03f754?auto=format&fit=crop&w=800&q=80',
    mediaType: 'pdf',
    fileType: 'pdf',
    date: 'December 2025',
    createdAt: 1794800000000,
  },
];

export function Gallery() {
  const [activeTab, setActiveTab] = useState<FilterTab>('All');
  const [selectedItem, setSelectedItem] = useState<GalleryItem | null>(null);
  const [failedImageIds, setFailedImageIds] = useState<Record<string, boolean>>({});

  const filteredItems = GALLERY_ITEMS.filter((item) => {
    if (activeTab === 'All') return true;
    return item.category.toLowerCase() === activeTab.toLowerCase();
  });

  return (
    <section id="gallery" className="relative py-24 sm:py-32 bg-[#080808] overflow-hidden">
      {/* Background radial gradient glow */}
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
              <span>Official Archives ({filteredItems.length} items)</span>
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
            const count =
              tab.id === 'All'
                ? GALLERY_ITEMS.length
                : GALLERY_ITEMS.filter((i) => i.category.toLowerCase() === tab.id.toLowerCase()).length;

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
        {filteredItems.length === 0 ? (
          <div className="text-center py-20 px-4 rounded-3xl bg-[#101114]/80 border border-[#222] backdrop-blur-md">
            <div className="w-14 h-14 rounded-2xl bg-[#1A1A1A] border border-[#2B2B2B] flex items-center justify-center mx-auto text-[#666666] mb-4">
              <Layers className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">No media available in this category</h3>
            <p className="text-xs sm:text-sm text-[#8E8E93] max-w-md mx-auto">
              Select another media category to view photos, videos, and official EPS-TOPIK results.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {filteredItems.map((item) => {
              const isPdf = item.mediaType === 'pdf' || item.fileType === 'pdf' || item.category === 'Results';
              const isVideo = item.mediaType === 'video' || item.fileType === 'video' || item.category === 'Videos';
              const activeVideoUrl = resolvePlayableVideoUrl(item.videoUrl || item.mediaUrl);
              const thumbSrc =
                item.thumbnailUrl ||
                (isVideo ? getYoutubeThumbnailUrl(activeVideoUrl) || '' : '') ||
                (!isPdf && !isVideo ? item.mediaUrl : '');
              const hasValidThumb = Boolean(thumbSrc) && !failedImageIds[item.id];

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
                    {isPdf ? (
                      <div className="relative w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-br from-[#121316] to-[#0A0A0A]">
                        {hasValidThumb ? (
                          <>
                            <img
                              src={thumbSrc}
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
                            OFFICIAL RESULT DOCUMENT
                          </span>
                          <span className="text-[11px] text-[#8E8E93] mt-1">Verified PDF Gazette</span>
                        </div>
                      </div>
                    ) : isVideo ? (
                      <div className="relative w-full h-full">
                        {hasValidThumb ? (
                          <img
                            src={thumbSrc}
                            alt={item.title}
                            onError={() =>
                              setFailedImageIds((prev) => ({ ...prev, [item.id]: true }))
                            }
                            className="w-full h-full object-cover group-hover:scale-105 transition-all duration-500"
                          />
                        ) : activeVideoUrl && !getYoutubeEmbedUrl(activeVideoUrl) ? (
                          <video
                            src={activeVideoUrl}
                            muted
                            playsInline
                            preload="metadata"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#12141a] to-[#08090c] flex items-center justify-center">
                            <VideoIcon className="w-12 h-12 text-[#2b2f3c]" />
                          </div>
                        )}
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
                        {hasValidThumb ? (
                          <img
                            src={thumbSrc}
                            alt={item.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-all duration-500"
                            onError={() =>
                              setFailedImageIds((prev) => ({ ...prev, [item.id]: true }))
                            }
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#12141a] to-[#08090c] flex flex-col items-center justify-center text-[#52525b]">
                            <ImageIcon className="w-10 h-10 mb-2" />
                            <span className="text-[11px] font-mono">Image Unavailable</span>
                          </div>
                        )}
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
                      {isPdf ? (
                        <button
                          onClick={() => setSelectedItem(item)}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#D2F865] hover:bg-[#c2e855] text-black font-semibold text-xs transition-all hover:scale-[1.02] shadow-[0_0_15px_rgba(210,248,101,0.25)] cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>View Result (PDF)</span>
                          <ExternalLink className="w-3 h-3 ml-0.5" />
                        </button>
                      ) : isVideo ? (
                        <button
                          onClick={() => setSelectedItem(item)}
                          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#1C1F26] hover:bg-[#252830] text-white hover:text-[#D2F865] border border-[#2E323D] font-semibold text-xs transition-all cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current text-[#D2F865]" />
                          <span>Watch Video</span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-[#8E8E93]" />
                        </button>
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
