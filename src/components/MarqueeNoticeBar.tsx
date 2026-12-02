import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp, getApps } from 'firebase/app';
import { getDatabase, ref, onValue, type Database } from 'firebase/database';

// Firebase configuration for real-time synchronization
const firebaseConfig = {
  apiKey: "AIzaSyDOflQBHU_zmXZmgayqiGM4zokzJaTsqOo",
  authDomain: "ok-web-dashboared.firebaseapp.com",
  databaseURL: "https://ok-web-dashboared-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ok-web-dashboared",
  storageBucket: "ok-web-dashboared.firebasestorage.app",
  messagingSenderId: "926104626658",
  appId: "1:926104626658:web:0b33a91fd31f06c146c5bb",
  measurementId: "G-VKPQ5CHB5G"
};

// Safe singleton Firebase App and RTDB initialization
const app =
  getApps().find((a) => a.options.projectId === firebaseConfig.projectId) ??
  initializeApp(
    firebaseConfig,
    getApps().some((a) => a.name === '[DEFAULT]') ? 'ok-web-dashboared' : undefined
  );
const db: Database = getDatabase(app, firebaseConfig.databaseURL);

export interface ScrollingTextSettings {
  text: string | string[];
  animationType?: string;
  speed?: string | number;
  updatedAt?: number;
}

type NoticeAnimationMode =
  | 'standard'
  | 'reverse'
  | 'neon'
  | 'bounce'
  | 'fade'
  | 'slide'
  | 'blink';

const DEFAULT_MESSAGES = [
  'Welcome to OK Korean Language Center',
  '18+ Years of Excellence in Korean Language Education',
  'Learn from Expert Native Teachers',
  'Admission is open now',
  'TOPIK Preparation & Visa Guidance Available',
];

/**
 * Parses raw text input from Firebase into clean notice message strings
 */
export function parseMessages(rawText: unknown): string[] {
  if (!rawText) return DEFAULT_MESSAGES;

  if (Array.isArray(rawText)) {
    const list = rawText.map(String).map((s) => s.trim()).filter(Boolean);
    return list.length > 0 ? list : DEFAULT_MESSAGES;
  }

  if (typeof rawText === 'string') {
    const trimmed = rawText.trim();
    if (!trimmed) return DEFAULT_MESSAGES;

    const parts = trimmed
      .split(/\r?\n|\||★/)
      .map((s) => s.trim())
      .filter(Boolean);
    return parts.length > 0 ? parts : [trimmed];
  }

  return DEFAULT_MESSAGES;
}

function normalizeAnimationMode(rawType?: string): NoticeAnimationMode {
  const val = String(rawType || '').trim().toLowerCase();
  if (val.includes('reverse')) return 'reverse';
  if (val.includes('neon') || val.includes('pulse') || val.includes('glow')) return 'neon';
  if (val.includes('bounce') || val.includes('wave')) return 'bounce';
  if (val.includes('fade')) return 'fade';
  if (val.includes('slide')) return 'slide';
  if (val.includes('blink') || val.includes('flash')) return 'blink';
  return 'standard';
}

function resolveSpeed(rawSpeed?: string | number): { duration: string; cycleMs: number } {
  if (rawSpeed === undefined || rawSpeed === null || rawSpeed === '') {
    return { duration: '24s', cycleMs: 4500 };
  }
  const str = String(rawSpeed).trim().toLowerCase();
  if (str === 'fast') return { duration: '12s', cycleMs: 3000 };
  if (str === 'normal') return { duration: '20s', cycleMs: 4500 };
  if (str === 'slow') return { duration: '32s', cycleMs: 6000 };

  const numeric = parseFloat(str.replace('s', ''));
  if (!Number.isNaN(numeric) && numeric > 0) {
    const clampedSec = Math.max(6, Math.min(45, numeric));
    return {
      duration: `${clampedSec}s`,
      cycleMs: Math.max(2800, Math.min(7000, Math.round(clampedSec * 220))),
    };
  }
  return { duration: '24s', cycleMs: 4500 };
}

export function MarqueeNoticeBar() {
  const [settings, setSettings] = useState<ScrollingTextSettings | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);

  // Real-time listener for `/scrolling_text_settings` node
  useEffect(() => {
    const scrollingRef = ref(db, 'scrolling_text_settings');

    const unsubscribe = onValue(
      scrollingRef,
      (snapshot) => {
        const val = snapshot.val();
        if (val && val.text && String(val.text).trim().length > 0) {
          setSettings({
            text: val.text,
            animationType: val.animationType,
            speed: val.speed,
            updatedAt: val.updatedAt || Date.now(),
          });
          setCurrentIdx(0);
        } else {
          setSettings(null);
        }
      },
      (error) => {
        console.error('Firebase onValue error on /scrolling_text_settings:', error);
        setSettings(null);
      }
    );

    return () => {
      unsubscribe();
    };
  }, []);

  const messages = useMemo(() => parseMessages(settings?.text), [settings?.text]);
  const animationMode = useMemo(
    () => normalizeAnimationMode(settings?.animationType),
    [settings?.animationType]
  );
  const timing = useMemo(() => resolveSpeed(settings?.speed), [settings?.speed]);

  useEffect(() => {
    if (messages.length <= 1) return;
    if (animationMode !== 'fade' && animationMode !== 'slide') return;
    const interval = setInterval(() => {
      setCurrentIdx((prev) => (prev + 1) % messages.length);
    }, timing.cycleMs);
    return () => clearInterval(interval);
  }, [messages.length, animationMode, timing.cycleMs]);

  const currentMessage = messages[currentIdx] || messages[0] || DEFAULT_MESSAGES[0];

  return (
    <div
      className="w-full relative overflow-hidden bg-[#060709]/95 backdrop-blur-md select-none z-40 transition-colors duration-300 border-t border-[#D2F865]/20 border-b border-[#D2F865]/30 shadow-[0_0_15px_rgba(210,248,101,0.08)]"
      aria-label="Official Important Notice"
    >
      <style>{`
        @keyframes noticeScrollLeft {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(-50%, 0, 0); }
        }
        @keyframes noticeScrollRight {
          0% { transform: translate3d(-50%, 0, 0); }
          100% { transform: translate3d(0, 0, 0); }
        }
        @keyframes noticeNeonPulse {
          0%, 100% {
            color: #EAEAEA;
            text-shadow: 0 0 6px rgba(210, 248, 101, 0.35);
          }
          50% {
            color: #D2F865;
            text-shadow: 0 0 14px rgba(210, 248, 101, 0.85), 0 0 24px rgba(210, 248, 101, 0.45);
          }
        }
        @keyframes noticeBounceWave {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-2.5px); }
        }
        @keyframes noticeFadeSwap {
          0% { opacity: 0; transform: translateY(6px); }
          15%, 85% { opacity: 1; transform: translateY(0); }
          100% { opacity: 0; transform: translateY(-6px); }
        }
        @keyframes noticeSlideSwap {
          0% { opacity: 0; transform: translateX(28px); }
          15%, 85% { opacity: 1; transform: translateX(0); }
          100% { opacity: 0; transform: translateX(-28px); }
        }
        @keyframes noticeBlink {
          0%, 48%, 100% { opacity: 1; }
          50%, 96% { opacity: 0.25; }
        }
        .notice-marquee-track {
          display: flex;
          width: max-content;
          min-width: 200%;
          will-change: transform;
        }
        .notice-marquee-track:hover {
          animation-play-state: paused;
        }
        .notice-scroll-left {
          animation-name: noticeScrollLeft;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
        }
        .notice-scroll-right {
          animation-name: noticeScrollRight;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
        }
        .notice-neon {
          animation: noticeNeonPulse 2s ease-in-out infinite;
        }
        .notice-bounce-item {
          display: inline-flex;
          align-items: center;
          animation: noticeBounceWave 1.6s ease-in-out infinite;
        }
        .notice-fade-item {
          animation: noticeFadeSwap var(--notice-cycle, 4500ms) ease-in-out forwards;
        }
        .notice-slide-item {
          animation: noticeSlideSwap var(--notice-cycle, 4500ms) ease-in-out forwards;
        }
        .notice-blink {
          animation: noticeBlink 1.6s ease-in-out infinite;
        }
      `}</style>

      {/* Vignette Gradients */}
      <div
        className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 sm:w-16 bg-gradient-to-r from-[#060709] via-[#060709]/80 to-transparent z-10"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 sm:w-16 bg-gradient-to-l from-[#060709] via-[#060709]/80 to-transparent z-10"
        aria-hidden="true"
      />

      <div className="py-1.5 sm:py-2 overflow-hidden">
        {animationMode === 'fade' || animationMode === 'slide' ? (
          <div
            className="px-4 flex items-center justify-center text-center overflow-hidden"
            style={{ '--notice-cycle': `${timing.cycleMs}ms` } as React.CSSProperties}
          >
            <div
              key={`${animationMode}-${currentIdx}-${currentMessage}`}
              className={`flex items-center justify-center gap-2.5 max-w-4xl mx-auto truncate ${
                animationMode === 'slide' ? 'notice-slide-item' : 'notice-fade-item'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#D2F865] shrink-0 drop-shadow-[0_0_6px_rgba(210,248,101,0.9)]" />
              <span className="text-xs sm:text-[13px] tracking-wide text-[#EAEAEA] font-medium truncate">
                {currentMessage}
              </span>
            </div>
          </div>
        ) : (
          <div
            className={`notice-marquee-track text-xs sm:text-[13px] tracking-wide text-[#EAEAEA] font-medium whitespace-nowrap ${
              animationMode === 'reverse' ? 'notice-scroll-right' : 'notice-scroll-left'
            } ${animationMode === 'neon' ? 'notice-neon' : ''} ${
              animationMode === 'blink' ? 'notice-blink' : ''
            }`}
            style={{ animationDuration: timing.duration }}
          >
            {[0, 1].map((copyIdx) => {
              const repeatFactor = messages.join(' ').length < 60 ? 3 : 1;
              const segmentItems = Array.from({ length: repeatFactor }, () => messages).flat();

              return (
                <div
                  key={copyIdx}
                  aria-hidden={copyIdx === 1}
                  className="min-w-[50%] flex items-center justify-around shrink-0"
                >
                  {segmentItems.map((msg, msgIdx) => (
                    <span
                      key={`${copyIdx}-${msgIdx}`}
                      style={
                        animationMode === 'bounce'
                          ? { animationDelay: `${(msgIdx % 5) * 220}ms` }
                          : undefined
                      }
                      className={`px-6 inline-flex items-center gap-2.5 ${
                        animationMode === 'bounce' ? 'notice-bounce-item' : ''
                      }`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[#D2F865] shrink-0 drop-shadow-[0_0_6px_rgba(210,248,101,0.9)]" />
                      <span>{msg}</span>
                    </span>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
