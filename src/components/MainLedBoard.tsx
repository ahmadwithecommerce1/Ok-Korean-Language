import { useState, useEffect, useMemo } from 'react';
import { initializeApp, getApps } from 'firebase/app';
import { getDatabase, ref, onValue, type Database } from 'firebase/database';
import { Clock } from 'lucide-react';

// Firebase configuration for real-time RTDB synchronization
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

// Safe singleton Firebase app & database initialization
const app =
  getApps().find((a) => a.options.projectId === firebaseConfig.projectId) ??
  initializeApp(
    firebaseConfig,
    getApps().some((a) => a.name === '[DEFAULT]') ? 'ok-web-dashboared' : undefined
  );
const db: Database = getDatabase(app, firebaseConfig.databaseURL);

export type OecStatus = 'Active' | 'Pending' | 'Inactive';
export type LedAnimationEffect = 'flip' | 'fade' | 'slide' | 'blink' | 'none';

export interface OecBoardEntry {
  id: string;
  oecNumber: string;    // Col 1: Data Info (e.g. "OEC 8046", "EPS-2026")
  countryInfo: string;  // Col 2: Board Info (e.g. "SEOUL INCHEON", "VISA ISSUED")
  progress: string;     // Col 3: Progress (e.g. "12:15", "85%")
  status: OecStatus;    // Col 4: Status (Active, Pending, Inactive)
  updatedAt?: number;
}

export type TickerAnimationType =
  | 'standard'
  | 'reverse'
  | 'neon'
  | 'bounce'
  | 'fade'
  | 'slide'
  | 'blink';

interface ScrollingTextConfig {
  text: string;
  messages: string[];
  speedDuration: string;
  speedMs: number;
  animationType: TickerAnimationType;
}

const COLS_CONFIG = {
  oec: 7,
  countryInfo: 10,
  progress: 5,
  status: 8,
};

interface ThemePalette {
  accentColor: string;
  activeColor: string;
  activeDimColor: string;
  glowColor: string;
  borderColor: string;
  badgeBg: string;
  badgeText: string;
  tileTextColor: string;
  outerGlow: string;
}

const THEME_MAP: Record<string, ThemePalette> = {
  'classic green': {
    accentColor: '#22c55e',
    activeColor: '#22c55e',
    activeDimColor: '#15803d',
    glowColor: 'rgba(34, 197, 94, 0.85)',
    borderColor: '#22c55e30',
    badgeBg: 'rgba(34, 197, 94, 0.15)',
    badgeText: '#4ade80',
    tileTextColor: '#f3f4f6',
    outerGlow: 'rgba(34, 197, 94, 0.12)',
  },
  'purple neon': {
    accentColor: '#c084fc',
    activeColor: '#c084fc',
    activeDimColor: '#7e22ce',
    glowColor: 'rgba(192, 132, 252, 0.85)',
    borderColor: '#c084fc30',
    badgeBg: 'rgba(168, 85, 247, 0.18)',
    badgeText: '#e9d5ff',
    tileTextColor: '#faf5ff',
    outerGlow: 'rgba(168, 85, 247, 0.16)',
  },
  'amber gold': {
    accentColor: '#fbbf24',
    activeColor: '#fbbf24',
    activeDimColor: '#b45309',
    glowColor: 'rgba(251, 191, 36, 0.85)',
    borderColor: '#fbbf2430',
    badgeBg: 'rgba(245, 158, 11, 0.18)',
    badgeText: '#fef3c7',
    tileTextColor: '#fffbeb',
    outerGlow: 'rgba(245, 158, 11, 0.16)',
  },
  'cyber blue': {
    accentColor: '#22d3ee',
    activeColor: '#22d3ee',
    activeDimColor: '#0e7490',
    glowColor: 'rgba(34, 211, 238, 0.85)',
    borderColor: '#22d3ee30',
    badgeBg: 'rgba(6, 182, 212, 0.18)',
    badgeText: '#cffafe',
    tileTextColor: '#f0fdfa',
    outerGlow: 'rgba(6, 182, 212, 0.16)',
  },
  'crimson red': {
    accentColor: '#fb7185',
    activeColor: '#fb7185',
    activeDimColor: '#be123c',
    glowColor: 'rgba(251, 113, 133, 0.85)',
    borderColor: '#fb718530',
    badgeBg: 'rgba(244, 63, 94, 0.18)',
    badgeText: '#ffe4e6',
    tileTextColor: '#fff1f2',
    outerGlow: 'rgba(244, 63, 94, 0.16)',
  },
};

function buildCustomHexPalette(hex: string): ThemePalette {
  const cleanHex = hex.trim();
  return {
    accentColor: cleanHex,
    activeColor: cleanHex,
    activeDimColor: cleanHex,
    glowColor: `${cleanHex}d9`,
    borderColor: `${cleanHex}40`,
    badgeBg: `${cleanHex}24`,
    badgeText: cleanHex,
    tileTextColor: '#f3f4f6',
    outerGlow: `${cleanHex}26`,
  };
}

function resolveThemePalette(rawTheme: string): ThemePalette {
  const normalized = rawTheme.toLowerCase().trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(normalized)) {
    return buildCustomHexPalette(normalized);
  }
  if (normalized.includes('purple') || normalized.includes('violet')) return THEME_MAP['purple neon'];
  if (normalized.includes('amber') || normalized.includes('gold') || normalized.includes('yellow')) {
    return THEME_MAP['amber gold'];
  }
  if (normalized.includes('blue') || normalized.includes('cyber') || normalized.includes('cyan')) {
    return THEME_MAP['cyber blue'];
  }
  if (normalized.includes('red') || normalized.includes('crimson')) return THEME_MAP['crimson red'];
  return THEME_MAP['classic green'];
}

function normalizeStatus(raw: unknown): OecStatus {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'pending') return 'Pending';
  if (val === 'inactive') return 'Inactive';
  return 'Active';
}

function normalizeAnimationEffect(rawEffect: unknown): LedAnimationEffect {
  const val = String(rawEffect || '').trim().toLowerCase();
  if (!val || val.includes('flip')) return 'flip';
  if (val.includes('fade')) return 'fade';
  if (val.includes('slide')) return 'slide';
  if (val.includes('blink') || val.includes('flash') || val.includes('pulse')) return 'blink';
  if (val === 'none' || val === 'static') return 'none';
  return 'flip';
}

function resolveBoardTransform(rawAngle: unknown): { transform: string; label: string } {
  if (rawAngle === null || rawAngle === undefined || rawAngle === '') {
    return { transform: 'none', label: '0°' };
  }

  if (typeof rawAngle === 'object') {
    const obj = rawAngle as Record<string, unknown>;
    const perspective = obj.perspective ? `perspective(${obj.perspective}) ` : 'perspective(1200px) ';
    const rx = obj.rotateX ? `rotateX(${obj.rotateX}) ` : '';
    const ry = obj.rotateY ? `rotateY(${obj.rotateY}) ` : '';
    const rz = obj.rotate ? `rotate(${obj.rotate})` : '';
    const combined = `${perspective}${rx}${ry}${rz}`.trim();
    return { transform: combined || 'none', label: '3D' };
  }

  if (typeof rawAngle === 'number') {
    if (rawAngle === 0) return { transform: 'none', label: '0°' };
    return {
      transform: `perspective(1200px) rotate(${rawAngle}deg)`,
      label: `${rawAngle}°`,
    };
  }

  const str = String(rawAngle).trim();
  const lower = str.toLowerCase();

  if (lower === '0' || lower === '0deg' || lower === 'flat' || lower === 'normal' || lower === 'none') {
    return { transform: 'none', label: '0°' };
  }
  if (lower.includes('rotate') || lower.includes('perspective')) {
    return { transform: str, label: 'CUSTOM' };
  }
  if (lower.includes('left')) {
    return { transform: 'perspective(1200px) rotateY(-6deg)', label: 'TILT LEFT' };
  }
  if (lower.includes('right')) {
    return { transform: 'perspective(1200px) rotateY(6deg)', label: 'TILT RIGHT' };
  }
  if (lower === '3d' || lower === 'angled' || lower === 'tilt') {
    return { transform: 'perspective(1200px) rotateX(6deg)', label: '3D TILT' };
  }

  const numeric = parseFloat(lower.replace('deg', ''));
  if (!Number.isNaN(numeric)) {
    if (numeric === 0) return { transform: 'none', label: '0°' };
    return {
      transform: `perspective(1200px) rotate(${numeric}deg)`,
      label: `${numeric}°`,
    };
  }

  return { transform: 'none', label: '0°' };
}

function parseTickerMessages(rawText: unknown): string[] {
  if (!rawText) return [];
  if (Array.isArray(rawText)) {
    return rawText.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof rawText === 'string') {
    const trimmed = rawText.trim();
    if (!trimmed) return [];
    const parts = trimmed
      .split(/\r?\n|\||★/)
      .map((item) => item.trim())
      .filter(Boolean);
    return parts.length > 0 ? parts : [trimmed];
  }
  const str = String(rawText).trim();
  return str ? [str] : [];
}

function normalizeTickerAnimation(rawType: unknown): TickerAnimationType {
  const val = String(rawType || '').trim().toLowerCase();
  if (!val) return 'standard';
  if (val.includes('reverse')) return 'reverse';
  if (val.includes('neon') || val.includes('pulse') || val.includes('glow')) return 'neon';
  if (val.includes('bounce') || val.includes('wave')) return 'bounce';
  if (val.includes('fade')) return 'fade';
  if (val.includes('slide')) return 'slide';
  if (val.includes('blink') || val.includes('flash')) return 'blink';
  return 'standard';
}

function resolveTickerTiming(rawSpeed: unknown): { duration: string; cycleMs: number } {
  if (!rawSpeed) return { duration: '24s', cycleMs: 4500 };
  const str = String(rawSpeed).trim().toLowerCase();
  if (str === 'fast') return { duration: '12s', cycleMs: 3000 };
  if (str === 'normal') return { duration: '20s', cycleMs: 4500 };
  if (str === 'slow') return { duration: '32s', cycleMs: 6000 };

  const numeric = parseFloat(str.replace('s', ''));
  if (!Number.isNaN(numeric) && numeric > 0) {
    const clampedSec = Math.max(6, Math.min(45, numeric));
    const cycleMs = Math.max(2800, Math.min(7000, Math.round(clampedSec * 220)));
    return { duration: `${clampedSec}s`, cycleMs };
  }
  return { duration: '24s', cycleMs: 4500 };
}

function SplitFlapTile({
  char,
  isFlipping,
  delayIndex = 0,
  textColor,
  flipDuration,
  isStatus = false,
}: {
  char: string;
  isFlipping: boolean;
  delayIndex?: number;
  textColor?: string;
  flipDuration?: string;
  isStatus?: boolean;
}) {
  const displayChar = char || ' ';
  const isEmpty = displayChar === ' ';

  const delayStyle: React.CSSProperties = {
    animationDelay: `${(delayIndex % 16) * 35}ms`,
    ...(flipDuration ? { animationDuration: flipDuration } : {}),
  };

  const fontClass = isStatus
    ? 'text-[6px] min-[360px]:text-[6.8px] min-[390px]:text-[7.5px] sm:text-[10px] md:text-[12px] lg:text-[14px]'
    : 'text-[6.5px] min-[360px]:text-[7.5px] min-[390px]:text-[8px] sm:text-[11px] md:text-[13px] lg:text-[15px]';

  return (
    <div className="perspective-tile relative aspect-square w-[8px] min-[360px]:w-[9px] min-[390px]:w-[10px] sm:w-[15px] md:w-[19px] lg:w-[23px] rounded-[1px] sm:rounded-[2px] select-none shadow-[0_1px_2px_rgba(0,0,0,0.85)] overflow-hidden shrink-0 bg-[#090a0d] border border-[#1e2129] flex items-center justify-center">
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none">
        <span
          style={!isEmpty && textColor ? { color: textColor } : undefined}
          className={`font-mono font-bold ${fontClass} leading-none tracking-tight text-center select-none ${
            isEmpty ? 'text-transparent' : textColor ? '' : 'text-[#f1f3f5]'
          }`}
        >
          {displayChar}
        </span>
      </div>

      <div
        style={isFlipping ? delayStyle : undefined}
        className={`absolute inset-x-0 top-0 h-1/2 overflow-hidden bg-gradient-to-b from-[#1b1e25] via-[#14161c] to-[#0c0d11] border-b border-black rounded-t-[1px] sm:rounded-t-[2px] ${
          isFlipping ? 'animate-flap-top' : ''
        }`}
      >
        <div className="absolute inset-0 flex items-end justify-center pointer-events-none select-none overflow-hidden pb-[0.2px]">
          <span
            style={!isEmpty && textColor ? { color: textColor } : undefined}
            className={`font-mono font-bold ${fontClass} leading-none tracking-tight text-center select-none translate-y-[50%] ${
              isEmpty ? 'text-transparent' : textColor ? '' : 'text-[#f1f3f5]'
            }`}
          >
            {displayChar}
          </span>
        </div>
      </div>

      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[0.5px] sm:h-[1px] bg-black z-30 pointer-events-none shadow-[0_0.5px_0_rgba(255,255,255,0.06)]" />

      <div
        style={isFlipping ? delayStyle : undefined}
        className={`absolute inset-x-0 bottom-0 h-1/2 overflow-hidden bg-gradient-to-b from-[#111317] via-[#0d0e12] to-[#07080a] border-t border-black/80 rounded-b-[1px] sm:rounded-b-[2px] ${
          isFlipping ? 'animate-flap-bottom' : ''
        }`}
      >
        <div className="absolute inset-0 flex items-start justify-center pointer-events-none select-none overflow-hidden pt-[0.2px]">
          <span
            style={!isEmpty && textColor ? { color: textColor } : undefined}
            className={`font-mono font-bold ${fontClass} leading-none tracking-tight text-center select-none -translate-y-[50%] ${
              isEmpty ? 'text-transparent' : textColor ? '' : 'text-[#f1f3f5]'
            }`}
          >
            {displayChar}
          </span>
        </div>
      </div>
    </div>
  );
}

function SplitFlapWord({
  text,
  length,
  isFlipping,
  baseDelay = 0,
  textColor,
  flipDuration,
  isStatus = false,
}: {
  text: string;
  length: number;
  isFlipping: boolean;
  baseDelay?: number;
  textColor?: string;
  flipDuration?: string;
  isStatus?: boolean;
}) {
  const padded = text.toUpperCase().padEnd(length, ' ').slice(0, length);
  const chars = padded.split('');

  return (
    <div className="inline-flex items-center p-[0.5px] sm:p-[1px] rounded-[2px] bg-[#050608] border border-[#191b22] shadow-[inset_0_1px_2px_rgba(0,0,0,0.9)] gap-[0.5px] sm:gap-[1.5px] shrink-0">
      {chars.map((ch, idx) => (
        <SplitFlapTile
          key={idx}
          char={ch}
          isFlipping={isFlipping}
          delayIndex={baseDelay + idx}
          textColor={textColor}
          flipDuration={flipDuration}
          isStatus={isStatus}
        />
      ))}
    </div>
  );
}

function PhysicalLedDot({
  status,
  isSecondary = false,
  blinkDuration,
  pendingDuration,
  palette,
}: {
  status: OecStatus;
  isSecondary?: boolean;
  blinkDuration: string;
  pendingDuration: string;
  palette: ThemePalette;
}) {
  const norm = (status || '').toLowerCase();
  const isPending = norm === 'pending';
  const isInactive = norm === 'inactive';
  const isActive = norm === 'active';

  let animClass = 'animate-led-dynamic-active';
  let inlineDuration = blinkDuration;
  let inlineBg = palette.activeColor;
  let inlineGlow = `inset 0 0 3px rgba(255,255,255,0.7), inset 0 1px 1px rgba(255,255,255,0.9), 0 0 6px ${palette.glowColor}, 0 0 12px ${palette.glowColor}`;

  if (isPending) {
    animClass = 'animate-pulse';
    inlineDuration = pendingDuration;
    inlineBg = '#fbbf24';
    inlineGlow =
      'inset 0 0 3px rgba(255,255,255,0.75), inset 0 1px 1px rgba(255,255,255,0.9), 0 0 6px rgba(251,191,36,0.95), 0 0 12px rgba(251,191,36,0.55)';
  } else if (isInactive) {
    animClass = 'animate-led-inactive-slow';
    inlineDuration = blinkDuration;
    inlineBg = '#ef4444';
    inlineGlow =
      'inset 0 0 3px rgba(255,255,255,0.7), inset 0 1px 1px rgba(255,255,255,0.9), 0 0 6px rgba(239,68,68,0.9), 0 0 12px rgba(239,68,68,0.5)';
  }

  return (
    <div
      className="relative flex items-center justify-center w-2 h-2 min-[360px]:w-2.5 min-[360px]:h-2.5 sm:w-3 sm:h-3 rounded-full bg-[#07080a] border border-[#222631] shadow-[inset_0_1px_1.5px_rgba(0,0,0,0.9)] shrink-0"
      title={`${status} Indicator`}
    >
      <span
        className={`relative w-1 h-1 min-[360px]:w-1.5 min-[360px]:h-1.5 sm:w-2 sm:h-2 rounded-full ${animClass} shrink-0 transition-colors`}
        style={{
          animationDuration: inlineDuration,
          ...(isSecondary && (isActive || isPending) ? { animationDelay: '0.45s' } : {}),
          backgroundColor: inlineBg,
          boxShadow: inlineGlow,
        }}
      >
        <span className="absolute top-[18%] left-[20%] w-[35%] h-[35%] rounded-full bg-white/70 pointer-events-none blur-[0.2px]" />
      </span>
    </div>
  );
}

function DualLedIndicator({
  status,
  blinkDuration,
  pendingDuration,
  palette,
}: {
  status: OecStatus;
  blinkDuration: string;
  pendingDuration: string;
  palette: ThemePalette;
}) {
  return (
    <div className="flex items-center gap-0.5 min-[360px]:gap-1 sm:gap-1.5 shrink-0">
      <PhysicalLedDot
        status={status}
        isSecondary={false}
        blinkDuration={blinkDuration}
        pendingDuration={pendingDuration}
        palette={palette}
      />
      <PhysicalLedDot
        status={status}
        isSecondary={true}
        blinkDuration={blinkDuration}
        pendingDuration={pendingDuration}
        palette={palette}
      />
    </div>
  );
}

/**
 * MainLedBoard: Display-only real-time split-flap departure board.
 * Real-time Firebase RTDB listeners for:
 *  - /oec_board
 *  - /oec_board_settings (theme, speed, angle, animationEffect)
 *  - /scrolling_text_settings
 */
export function MainLedBoard() {
  const [entries, setEntries] = useState<OecBoardEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [theme, setTheme] = useState('Classic Green');
  const [speed, setSpeed] = useState('slow');
  const [angleSetting, setAngleSetting] = useState<unknown>(0);
  const [animationEffect, setAnimationEffect] = useState<LedAnimationEffect>('flip');
  const [scrollingConfig, setScrollingConfig] = useState<ScrollingTextConfig | null>(null);
  const [tickerMessageIdx, setTickerMessageIdx] = useState(0);
  const [isFlipping, setIsFlipping] = useState(false);
  const [kstTime, setKstTime] = useState('');

  // 1. Real-time listener for Dynamic LED Behaviour Settings (/oec_board_settings)
  useEffect(() => {
    const settingsRef = ref(db, 'oec_board_settings');
    const unsubscribe = onValue(
      settingsRef,
      (snapshot) => {
        const data = snapshot.val();
        if (data) {
          const rawTheme = data.theme ?? data.colorTheme ?? data.ledColor ?? data.color;
          if (rawTheme) setTheme(String(rawTheme));

          if (data.speed !== undefined && data.speed !== null) {
            setSpeed(String(data.speed).trim());
          } else if (data.flipIntervalSeconds) {
            setSpeed(`${data.flipIntervalSeconds}s`);
          }

          const rawAngle =
            data.angle ?? data.boardAngle ?? data.rotation ?? data.tilt ?? data.perspective;
          if (rawAngle !== undefined) {
            setAngleSetting(rawAngle);
          } else {
            setAngleSetting(0);
          }

          const rawEffect =
            data.animationEffect ??
            data.animation ??
            data.effect ??
            data.rowAnimation ??
            data.animationType;
          setAnimationEffect(normalizeAnimationEffect(rawEffect));
        }
      },
      (error) => {
        console.error('Firebase RTDB /oec_board_settings listener error:', error);
      }
    );

    return () => unsubscribe();
  }, []);

  // 2. Real-time listener for Departure Records (/oec_board)
  useEffect(() => {
    const boardRef = ref(db, 'oec_board');
    const unsubscribe = onValue(
      boardRef,
      (snapshot) => {
        const val = snapshot.val();
        if (!val) {
          setEntries([]);
          setIsLoading(false);
          return;
        }

        const parsed: OecBoardEntry[] = Object.entries(val)
          .filter(([, item]) => Boolean(item) && typeof item === 'object')
          .map(([id, item]: [string, any]) => ({
            id,
            oecNumber: String(item?.oecNumber ?? item?.oecCode ?? item?.code ?? '').trim(),
            countryInfo: String(item?.countryInfo ?? item?.boardInfo ?? item?.info ?? '').trim(),
            progress: String(item?.progress ?? item?.stage ?? '').trim(),
            status: normalizeStatus(item?.status),
            updatedAt: typeof item?.updatedAt === 'number' ? item.updatedAt : undefined,
          }));

        parsed.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));

        setEntries(parsed);
        setIsLoading(false);
      },
      (error) => {
        console.error('Firebase RTDB /oec_board listener error:', error);
        setEntries([]);
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // 3. Real-time listener for Scrolling Ticker Text (/scrolling_text_settings)
  useEffect(() => {
    const scrollingRef = ref(db, 'scrolling_text_settings');
    const unsubscribe = onValue(
      scrollingRef,
      (snapshot) => {
        const val = snapshot.val();
        if (!val) {
          setScrollingConfig(null);
          return;
        }

        const messages = parseTickerMessages(val.text ?? val.message ?? val.notice);
        if (messages.length === 0) {
          setScrollingConfig(null);
          return;
        }

        const timing = resolveTickerTiming(val.speed);
        setScrollingConfig({
          text: messages.join('   ★   '),
          messages,
          speedDuration: timing.duration,
          speedMs: timing.cycleMs,
          animationType: normalizeTickerAnimation(
            val.animationType ?? val.animation ?? val.effect
          ),
        });
        setTickerMessageIdx(0);
      },
      (error) => {
        console.error('Firebase RTDB /scrolling_text_settings listener error:', error);
        setScrollingConfig(null);
      }
    );

    return () => unsubscribe();
  }, []);

  // Cycle individual messages smoothly for Fade / Slide ticker modes
  useEffect(() => {
    if (!scrollingConfig || scrollingConfig.messages.length <= 1) return;
    if (scrollingConfig.animationType !== 'fade' && scrollingConfig.animationType !== 'slide') {
      return;
    }

    const timer = setInterval(() => {
      setTickerMessageIdx((prev) => (prev + 1) % scrollingConfig.messages.length);
    }, scrollingConfig.speedMs);

    return () => clearInterval(timer);
  }, [scrollingConfig]);

  const activePalette = useMemo(() => resolveThemePalette(theme), [theme]);
  const boardAngle = useMemo(() => resolveBoardTransform(angleSetting), [angleSetting]);

  const speedTimings = useMemo(() => {
    const normalizedSpeed = speed.toLowerCase().trim();
    const numeric = parseFloat(normalizedSpeed.replace('s', ''));

    if (normalizedSpeed === 'fast' || (!Number.isNaN(numeric) && numeric <= 4)) {
      return {
        label: 'FAST',
        blinkDuration: '0.85s',
        pendingDuration: '1.2s',
        flipDuration: '0.38s',
        effectDuration: '1.8s',
        flipIntervalMs: 3500,
      };
    }
    if (normalizedSpeed === 'normal' || (!Number.isNaN(numeric) && numeric <= 5.5)) {
      return {
        label: 'NORMAL',
        blinkDuration: '1.6s',
        pendingDuration: '2.1s',
        flipDuration: '0.52s',
        effectDuration: '2.8s',
        flipIntervalMs: 5000,
      };
    }
    return {
      label: 'SLOW',
      blinkDuration: '2.6s',
      pendingDuration: '3.2s',
      flipDuration: '0.65s',
      effectDuration: '4s',
      flipIntervalMs: 7000,
    };
  }, [speed]);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setKstTime(
        now.toLocaleTimeString('en-US', {
          timeZone: 'Asia/Seoul',
          hour12: false,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Mechanical Flip Trigger when animationEffect === 'flip'
  // Waits for full staggered wave (15 * 35ms = 525ms) + flip duration before resetting
  useEffect(() => {
    if (entries.length === 0 || animationEffect !== 'flip') {
      setIsFlipping(false);
      return;
    }

    const flipMs = Math.round((parseFloat(speedTimings.flipDuration) || 0.65) * 1000);
    const totalWaveMs = 525 + flipMs + 150;
    let resetTimeout: ReturnType<typeof setTimeout> | null = null;

    const triggerFlip = () => {
      setIsFlipping(true);
      if (resetTimeout) clearTimeout(resetTimeout);
      resetTimeout = setTimeout(() => {
        setIsFlipping(false);
      }, totalWaveMs);
    };

    // Trigger an immediate crisp flip when live RTDB entries load/update
    triggerFlip();

    const interval = setInterval(triggerFlip, speedTimings.flipIntervalMs);

    return () => {
      clearInterval(interval);
      if (resetTimeout) clearTimeout(resetTimeout);
    };
  }, [entries, animationEffect, speedTimings]);

  const formatStatus = (s: OecStatus) => {
    const norm = (s || '').toLowerCase();
    if (norm === 'active') return 'ACTIVE  ';
    if (norm === 'pending') return 'PENDING ';
    return 'INACTIVE';
  };

  const getRowEffectClass = () => {
    if (animationEffect === 'fade') return 'oec-row-fade';
    if (animationEffect === 'slide') return 'oec-row-slide';
    if (animationEffect === 'blink') return 'oec-row-blink';
    return '';
  };

  const boardDynamicStyle = {
    '--led-active-color': activePalette.activeColor,
    '--led-active-dim': activePalette.activeDimColor,
    '--led-glow-color': activePalette.glowColor,
    '--blink-duration': speedTimings.blinkDuration,
    '--pending-duration': speedTimings.pendingDuration,
    '--flip-duration': speedTimings.flipDuration,
    '--oec-effect-duration': speedTimings.effectDuration,
  } as React.CSSProperties;

  return (
    <div
      id="oec-departure-board"
      style={boardDynamicStyle}
      className="py-8 sm:py-16 lg:py-24 relative w-full transition-colors duration-500 overflow-hidden"
    >
      {/* Dynamic LED & Ticker Animation Keyframes */}
      <style>{`
        @keyframes oecLedFadeInOut {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.22; transform: scale(0.985); }
        }
        @keyframes oecLedSlide {
          0%, 100% { transform: translateX(0); opacity: 1; }
          25% { transform: translateX(12px); opacity: 0.85; }
          75% { transform: translateX(-12px); opacity: 0.85; }
        }
        @keyframes oecLedBlink {
          0%, 48%, 100% { opacity: 1; filter: brightness(1.15); }
          50%, 96% { opacity: 0.18; filter: brightness(0.7); }
        }
        @keyframes oecTickerScroll {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(-50%, 0, 0); }
        }
        @keyframes oecTickerReverse {
          0% { transform: translate3d(-50%, 0, 0); }
          100% { transform: translate3d(0, 0, 0); }
        }
        @keyframes oecTickerNeonPulse {
          0%, 100% {
            filter: brightness(1);
            text-shadow: 0 0 6px var(--led-glow-color, rgba(34, 197, 94, 0.75));
          }
          50% {
            filter: brightness(1.35);
            text-shadow: 0 0 14px var(--led-glow-color, rgba(34, 197, 94, 0.95)), 0 0 24px var(--led-glow-color, rgba(34, 197, 94, 0.6));
          }
        }
        @keyframes oecTickerBounceWave {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-3px); }
        }
        @keyframes oecTickerFadeEnter {
          0% { opacity: 0; transform: translateY(6px); }
          15%, 85% { opacity: 1; transform: translateY(0); }
          100% { opacity: 0; transform: translateY(-6px); }
        }
        @keyframes oecTickerSlideEnter {
          0% { opacity: 0; transform: translateX(28px); }
          15%, 85% { opacity: 1; transform: translateX(0); }
          100% { opacity: 0; transform: translateX(-28px); }
        }
        .oec-row-fade {
          animation: oecLedFadeInOut var(--oec-effect-duration, 3s) ease-in-out infinite;
        }
        .oec-row-slide {
          animation: oecLedSlide var(--oec-effect-duration, 3s) cubic-bezier(0.45, 0, 0.55, 1) infinite;
        }
        .oec-row-blink {
          animation: oecLedBlink var(--blink-duration, 1.6s) ease-in-out infinite;
        }
        .oec-ticker-track {
          display: flex;
          width: max-content;
          min-width: 200%;
          will-change: transform;
        }
        .oec-ticker-track:hover {
          animation-play-state: paused;
        }
        .oec-ticker-scroll {
          animation-name: oecTickerScroll;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
        }
        .oec-ticker-reverse {
          animation-name: oecTickerReverse;
          animation-timing-function: linear;
          animation-iteration-count: infinite;
        }
        .oec-ticker-neon {
          animation: oecTickerNeonPulse 2s ease-in-out infinite;
        }
        .oec-ticker-bounce-word {
          display: inline-flex;
          align-items: center;
          animation: oecTickerBounceWave 1.6s ease-in-out infinite;
        }
        .oec-ticker-fade-item {
          animation: oecTickerFadeEnter var(--oec-ticker-cycle, 4500ms) ease-in-out forwards;
        }
        .oec-ticker-slide-item {
          animation: oecTickerSlideEnter var(--oec-ticker-cycle, 4500ms) ease-in-out forwards;
        }
        .oec-ticker-blink {
          animation: oecLedBlink 1.5s ease-in-out infinite;
        }
      `}</style>

      <div className="max-w-7xl mx-auto px-1 sm:px-6 lg:px-8 relative z-10 w-full">
        {/* Section Context Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-3 sm:mb-8 gap-2 sm:gap-4 px-1">
          <div>
            <div
              style={{
                backgroundColor: activePalette.badgeBg,
                borderColor: `${activePalette.activeColor}50`,
                color: activePalette.badgeText,
              }}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 py-0.5 rounded-full border text-[10px] sm:text-xs font-medium tracking-wide mb-1 sm:mb-3 transition-colors"
            >
              <span
                style={{
                  backgroundColor: activePalette.activeColor,
                  boxShadow: `0 0 8px ${activePalette.glowColor}`,
                }}
                className="w-1.5 h-1.5 rounded-full animate-pulse"
              />
              <span>Real-Time Departure Telemetry ({theme})</span>
            </div>
            <h2 className="text-lg sm:text-3xl lg:text-4xl font-bold tracking-tight text-white font-sans">
              South Korea &amp; OEC Info
            </h2>
            <p className="mt-0.5 sm:mt-2 text-[11px] sm:text-sm text-[#8E8E93] max-w-2xl font-sans">
              Official departure and allocation monitor displaying live EPS visa processing, travel stages, and flight groups.
            </p>
          </div>
        </div>

        {/* Airport LED Board Chassis with Industrial Bezel & Dynamic Angle */}
        <div
          style={{
            borderColor: activePalette.borderColor,
            boxShadow: `0 25px 80px rgba(0,0,0,0.98), 0 0 50px ${activePalette.outerGlow}`,
            transform: boardAngle.transform,
          }}
          className="led-chassis-finish relative rounded-xl sm:rounded-2xl p-1 sm:p-4 md:p-6 border transition-all duration-500 w-full overflow-hidden origin-center"
        >
          {/* Corner Industrial Hex Rivets */}
          <div className="absolute top-2 left-2 w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#1e2028] border border-[#323644] shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)] flex items-center justify-center pointer-events-none">
            <div className="w-1 h-[0.5px] bg-[#090a0d]" />
          </div>
          <div className="absolute top-2 right-2 w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#1e2028] border border-[#323644] shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)] flex items-center justify-center pointer-events-none">
            <div className="w-1 h-[0.5px] bg-[#090a0d]" />
          </div>
          <div className="absolute bottom-2 left-2 w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#1e2028] border border-[#323644] shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)] flex items-center justify-center pointer-events-none">
            <div className="w-1 h-[0.5px] bg-[#090a0d]" />
          </div>
          <div className="absolute bottom-2 right-2 w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#1e2028] border border-[#323644] shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)] flex items-center justify-center pointer-events-none">
            <div className="w-1 h-[0.5px] bg-[#090a0d]" />
          </div>

          {/* Textured Micro-Perforated Dark Metal Grille Panel */}
          <div className="led-panel-mesh relative rounded-lg sm:rounded-xl px-1 py-2 sm:px-4 sm:py-6 md:px-7 md:py-8 border border-[#161820] w-full overflow-hidden shadow-[inset_0_2px_8px_rgba(0,0,0,0.95)]">
            {/* Top Display Header Bar */}
            <div className="flex items-center justify-between pb-2 sm:pb-4 border-b border-[#1c1e28] mb-2 sm:mb-4 gap-1">
              <div className="font-sans font-extrabold text-white text-[10px] min-[360px]:text-xs sm:text-lg md:text-xl lg:text-2xl tracking-[0.08em] sm:tracking-[0.25em] md:tracking-[0.35em] uppercase truncate flex items-center gap-1.5">
                <span
                  style={{
                    backgroundImage: `linear-gradient(to bottom, ${activePalette.activeColor}, transparent)`,
                  }}
                  className="w-1 h-3 sm:w-1.5 sm:h-3.5 rounded-xs opacity-75 shrink-0 hidden min-[360px]:inline-block"
                />
                <span>SOUTH KOREA &amp; OEC INFO</span>
              </div>

              {/* Status Indicator & Live KST Clock */}
              <div className="flex items-center gap-1.5 sm:gap-4 text-[8.5px] sm:text-xs font-sans text-[#888888] shrink-0">
                <div className="flex items-center gap-1 sm:gap-1.5 bg-[#090a0e] px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-md border border-[#1d202a] shadow-inner">
                  <span
                    style={{
                      backgroundColor: activePalette.activeColor,
                      boxShadow: `inset 0 0 3px rgba(255,255,255,0.8), 0 0 8px ${activePalette.glowColor}`,
                    }}
                    className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full animate-pulse"
                  />
                  <span style={{ color: activePalette.activeColor }} className="font-semibold text-[8px] sm:text-xs">
                    ONLINE
                  </span>
                </div>
                <div className="flex items-center gap-1 bg-[#090a0e] px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-md border border-[#1d202a] text-[#d4d4d8] shadow-inner font-mono text-[8.5px] sm:text-xs">
                  <Clock className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-[#a1a1aa]" />
                  <span>KST {kstTime || '12:00:00'}</span>
                </div>
              </div>
            </div>

            {/* Live Animated Ticker Strip from Firebase /scrolling_text_settings */}
            {scrollingConfig && scrollingConfig.messages.length > 0 && (
              <div className="mb-2 sm:mb-4 relative overflow-hidden rounded-md bg-[#07080c] border border-[#1a1d27] py-1.5 sm:py-2 shadow-[inset_0_1px_4px_rgba(0,0,0,0.9)]">
                <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-6 sm:w-12 bg-gradient-to-r from-[#07080c] to-transparent z-10" />
                <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-6 sm:w-12 bg-gradient-to-l from-[#07080c] to-transparent z-10" />

                {scrollingConfig.animationType === 'fade' || scrollingConfig.animationType === 'slide' ? (
                  <div
                    className="px-4 flex items-center justify-center text-center overflow-hidden"
                    style={
                      {
                        '--oec-ticker-cycle': `${scrollingConfig.speedMs}ms`,
                        color: activePalette.activeColor,
                      } as React.CSSProperties
                    }
                  >
                    <div
                      key={`${scrollingConfig.animationType}-${tickerMessageIdx}-${scrollingConfig.messages[tickerMessageIdx]}`}
                      className={`flex items-center justify-center gap-2 font-mono text-[9px] sm:text-xs tracking-wider uppercase truncate ${
                        scrollingConfig.animationType === 'slide'
                          ? 'oec-ticker-slide-item'
                          : 'oec-ticker-fade-item'
                      }`}
                    >
                      <span
                        style={{
                          backgroundColor: activePalette.activeColor,
                          boxShadow: `0 0 6px ${activePalette.glowColor}`,
                        }}
                        className="w-1.5 h-1.5 rounded-full inline-block shrink-0"
                      />
                      <span className="truncate">
                        {scrollingConfig.messages[tickerMessageIdx] ?? scrollingConfig.messages[0]}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div
                    className={`oec-ticker-track font-mono text-[9px] sm:text-xs tracking-wider uppercase whitespace-nowrap ${
                      scrollingConfig.animationType === 'reverse'
                        ? 'oec-ticker-reverse'
                        : 'oec-ticker-scroll'
                    } ${scrollingConfig.animationType === 'neon' ? 'oec-ticker-neon' : ''} ${
                      scrollingConfig.animationType === 'blink' ? 'oec-ticker-blink' : ''
                    }`}
                    style={{
                      animationDuration: scrollingConfig.speedDuration,
                      color: activePalette.activeColor,
                    }}
                  >
                    {[0, 1].map((copyIdx) => {
                      const repeatFactor =
                        scrollingConfig.messages.join(' ').length < 60 ? 3 : 1;
                      const segmentItems = Array.from(
                        { length: repeatFactor },
                        () => scrollingConfig.messages
                      ).flat();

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
                                scrollingConfig.animationType === 'bounce'
                                  ? { animationDelay: `${(msgIdx % 5) * 220}ms` }
                                  : undefined
                              }
                              className={`px-6 inline-flex items-center gap-2 ${
                                scrollingConfig.animationType === 'bounce'
                                  ? 'oec-ticker-bounce-word'
                                  : ''
                              }`}
                            >
                              <span
                                style={{
                                  backgroundColor: activePalette.activeColor,
                                  boxShadow: `0 0 6px ${activePalette.glowColor}`,
                                }}
                                className="w-1.5 h-1.5 rounded-full inline-block shrink-0"
                              />
                              <span>{msg}</span>
                            </span>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* BOARD TABLE CONTAINER */}
            <div className="w-full overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
              <div className="min-w-full w-max sm:w-full space-y-1 sm:space-y-1.5 select-none">
                {/* Column Headers */}
                <div className="flex items-center justify-between text-[7px] min-[360px]:text-[7.5px] sm:text-xs font-sans text-[#9ca3af] font-medium pb-1 border-b border-[#181a24] w-full gap-1 min-[360px]:gap-2 sm:gap-3">
                  <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                    <span
                      style={{ color: activePalette.accentColor }}
                      className="font-mono text-[6px] min-[360px]:text-[7px] sm:text-[9.5px] uppercase tracking-tighter truncate font-bold"
                    >
                      LED Signals
                    </span>
                    <span className="truncate">Data Info</span>
                  </div>

                  <div className="flex items-center justify-start shrink-0">
                    <span className="truncate">Board Info</span>
                  </div>

                  <div className="flex items-center justify-center shrink-0">
                    <span className="truncate">Progress</span>
                  </div>

                  <div className="flex items-center justify-end shrink-0">
                    <span className="truncate">Status</span>
                  </div>
                </div>

                {/* Live Split-Flap Board Rows */}
                {isLoading ? (
                  <div className="space-y-1.5 py-2">
                    {[1, 2, 3, 4, 5].map((idx) => (
                      <div
                        key={idx}
                        className="h-5 sm:h-7 rounded bg-[#0c0e13] border border-[#181b24] animate-pulse"
                      />
                    ))}
                  </div>
                ) : entries.length === 0 ? (
                  <div className="py-8 sm:py-12 text-center font-mono text-[10px] sm:text-xs text-[#71717a] tracking-wider uppercase">
                    Awaiting live OEC dispatch records from Admin Console...
                  </div>
                ) : (
                  entries.map((row, rowIdx) => {
                    const baseDelay = rowIdx * 3;
                    const isRowActive = (row.status || '').toLowerCase() === 'active';
                    const isRowPending = (row.status || '').toLowerCase() === 'pending';
                    const rowEffectClass = getRowEffectClass();

                    return (
                      <div
                        key={row.id || rowIdx}
                        style={
                          rowEffectClass
                            ? { animationDelay: `${(rowIdx % 6) * 140}ms` }
                            : undefined
                        }
                        className={`flex items-center justify-between hover:bg-white/[0.02] py-0.5 sm:py-1 rounded transition-colors w-full border-b border-[#11131a]/60 gap-1 min-[360px]:gap-2 sm:gap-3 ${rowEffectClass}`}
                      >
                        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                          <DualLedIndicator
                            status={row.status}
                            blinkDuration={speedTimings.blinkDuration}
                            pendingDuration={speedTimings.pendingDuration}
                            palette={activePalette}
                          />
                          <SplitFlapWord
                            text={row.oecNumber}
                            length={COLS_CONFIG.oec}
                            isFlipping={isFlipping && animationEffect === 'flip'}
                            baseDelay={baseDelay}
                            textColor={activePalette.tileTextColor}
                            flipDuration={speedTimings.flipDuration}
                          />
                        </div>

                        <div className="flex items-center justify-start shrink-0">
                          <SplitFlapWord
                            text={row.countryInfo}
                            length={COLS_CONFIG.countryInfo}
                            isFlipping={isFlipping && animationEffect === 'flip'}
                            baseDelay={baseDelay + 2}
                            textColor={activePalette.tileTextColor}
                            flipDuration={speedTimings.flipDuration}
                          />
                        </div>

                        <div className="flex items-center justify-center shrink-0">
                          <SplitFlapWord
                            text={row.progress}
                            length={COLS_CONFIG.progress}
                            isFlipping={isFlipping && animationEffect === 'flip'}
                            baseDelay={baseDelay + 4}
                            textColor={activePalette.tileTextColor}
                            flipDuration={speedTimings.flipDuration}
                          />
                        </div>

                        <div className="flex items-center justify-end shrink-0">
                          <SplitFlapWord
                            text={formatStatus(row.status)}
                            length={COLS_CONFIG.status}
                            isFlipping={isFlipping && animationEffect === 'flip'}
                            baseDelay={baseDelay + 6}
                            flipDuration={speedTimings.flipDuration}
                            isStatus={true}
                            textColor={
                              isRowActive
                                ? activePalette.activeColor
                                : isRowPending
                                ? '#fbbf24'
                                : '#f87171'
                            }
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Board Status Legend & Dynamic Behaviour Telemetry */}
            <div className="mt-2.5 sm:mt-5 pt-2 sm:pt-3.5 border-t border-[#181a24] flex flex-wrap items-center justify-between text-[7.5px] sm:text-xs text-[#71717a] font-sans gap-1.5">
              <div className="flex items-center gap-2 sm:gap-3">
                <span className="flex items-center gap-1">
                  <span
                    style={{
                      backgroundColor: activePalette.activeColor,
                      boxShadow: `0 0 6px ${activePalette.glowColor}`,
                    }}
                    className="w-1.5 h-1.5 rounded-full inline-block"
                  />
                  <span>Active = {theme}</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block shadow-[0_0_6px_rgba(251,191,36,0.6)]" />
                  <span>Pending = Amber</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 inline-block shadow-[0_0_6px_rgba(244,63,94,0.6)]" />
                  <span>Inactive = Red</span>
                </span>
              </div>
              <div className="text-[#a1a1aa] font-mono text-[7.5px] sm:text-[10px] bg-[#090a0e] px-1.5 py-0.5 rounded border border-[#1d202a]">
                INTERVAL: {speedTimings.label} ({speedTimings.flipIntervalMs / 1000}s)
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default MainLedBoard;
