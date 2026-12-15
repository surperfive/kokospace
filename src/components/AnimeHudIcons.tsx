import React from 'react';

interface IconProps {
  className?: string;
}

/** Top-right button 1: Crisp 4-corner comic expand/fullscreen icon */
export const ComicExpandIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
    <path
      d="M5 10.5V7.2C5 6 6 5 7.2 5H10.5M17.5 5H20.8C22 5 23 6 23 7.2V10.5M23 17.5V20.8C23 22 22 23 20.8 23H17.5M10.5 23H7.2C6 23 5 22 5 20.8V17.5"
      stroke="#222B42"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M9.5 9.5L12 12M18.5 9.5L16 12M9.5 18.5L12 16M18.5 18.5L16 16"
      stroke="#222B42"
      strokeWidth="2.3"
      strokeLinecap="round"
    />
  </svg>
);

/** Top-right button 2: Comic share network nodes with sky-blue fills */
export const ComicShareIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
    <path
      d="M10.5 12.6L17.4 8.7M10.5 15.4L17.4 19.3"
      stroke="#222B42"
      strokeWidth="2.6"
      strokeLinecap="round"
    />
    <circle cx="19.5" cy="7.5" r="3.4" fill="#6EB6FF" stroke="#222B42" strokeWidth="2.4" />
    <circle cx="8.3" cy="14" r="3.4" fill="#6EB6FF" stroke="#222B42" strokeWidth="2.4" />
    <circle cx="19.5" cy="20.5" r="3.4" fill="#6EB6FF" stroke="#222B42" strokeWidth="2.4" />
  </svg>
);

/** Top-right button 3: Chunky comic settings gear */
export const ComicGearIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
    <path
      d="M11.7 4.2C12 3.3 12.9 2.8 14 2.8C15.1 2.8 16 3.3 16.3 4.2L16.8 5.6C17.4 5.8 18 6.1 18.6 6.4L20 5.8C20.9 5.4 21.9 5.7 22.5 6.5C23.1 7.3 23.1 8.3 22.5 9.1L21.7 10.3C22 10.9 22.2 11.5 22.3 12.2L23.7 12.7C24.6 13 25.2 13.9 25.2 15C25.2 16.1 24.6 17 23.7 17.3L22.3 17.8C22.2 18.5 22 19.1 21.7 19.7L22.5 20.9C23.1 21.7 23.1 22.7 22.5 23.5C21.9 24.3 20.9 24.6 20 24.2L18.6 23.6C18 23.9 17.4 24.2 16.8 24.4L16.3 25.8C16 26.7 15.1 27.2 14 27.2C12.9 27.2 12 26.7 11.7 25.8L11.2 24.4C10.6 24.2 10 23.9 9.4 23.6L8 24.2C7.1 24.6 6.1 24.3 5.5 23.5C4.9 22.7 4.9 21.7 5.5 20.9L6.3 19.7C6 19.1 5.8 18.5 5.7 17.8L4.3 17.3C3.4 17 2.8 16.1 2.8 15C2.8 13.9 3.4 13 4.3 12.7L5.7 12.2C5.8 11.5 6 10.9 6.3 10.3L5.5 9.1C4.9 8.3 4.9 7.3 5.5 6.5C6.1 5.7 7.1 5.4 8 5.8L9.4 6.4C10 6.1 10.6 5.8 11.2 5.6L11.7 4.2Z"
      fill="#222B42"
    />
    <circle cx="14" cy="15" r="4.3" fill="#FFFFFF" />
  </svg>
);

/** Top-left player card diamond emblem */
export const ComicDiamondEmblem: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="10.5" fill="#7796F7" />
    <path
      d="M12 6.2L15.4 12L12 17.8L8.6 12L12 6.2Z"
      fill="#FFFFFF"
      stroke="#FFFFFF"
      strokeWidth="0.6"
      strokeLinejoin="round"
    />
    <circle cx="12" cy="12" r="1.6" fill="#7796F7" />
  </svg>
);

/** Top-right UI theme switcher icon: two overlapping comic style cards (gold + azure) */
export const ComicThemeSwitchIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
    <rect
      x="4.5"
      y="8.5"
      width="13.5"
      height="14.5"
      rx="3.4"
      fill="#6EB6FF"
      stroke="#222B42"
      strokeWidth="2.3"
    />
    <rect
      x="10"
      y="4.5"
      width="13.5"
      height="14.5"
      rx="3.4"
      fill="#FFE047"
      stroke="#222B42"
      strokeWidth="2.3"
    />
    <circle cx="16.8" cy="11.7" r="2.3" fill="#FFFFFF" stroke="#222B42" strokeWidth="1.9" />
  </svg>
);

/** Right dock tile 1: 小窗 (Mini floating video window with cute preview & play triangle) */
export const ComicMiniWindowIcon: React.FC<IconProps> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 40 34" fill="none" className={className} aria-hidden="true">
    <rect
      x="3"
      y="4"
      width="30"
      height="23"
      rx="5"
      fill="#CBE8FF"
      stroke="#232B42"
      strokeWidth="2.3"
    />
    <path
      d="M3 9C3 6.24 5.24 4 8 4H28C30.76 4 33 6.24 33 9V10.5H3V9Z"
      fill="#384766"
      stroke="#232B42"
      strokeWidth="2.2"
    />
    <circle cx="7.5" cy="7.3" r="1.2" fill="#FF7B89" />
    <circle cx="11.3" cy="7.3" r="1.2" fill="#FFD54F" />
    <circle cx="15.1" cy="7.3" r="1.2" fill="#6CE2B4" />
    {/* Cute stylized anime portrait silhouette inside mini screen */}
    <path
      d="M11 25.5C11.8 21.5 14.5 19.8 18 19.8C21.5 19.8 24.2 21.5 25 25.5"
      fill="#5CA4FF"
      stroke="#232B42"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
    <circle cx="18" cy="16.2" r="3.6" fill="#FFFFFF" stroke="#232B42" strokeWidth="1.7" />
    <path
      d="M14.2 15.8C14.7 13 16.4 11.8 18.2 11.8C20.2 11.8 21.6 13.1 22 15.8C20.5 14.7 18.8 14.5 18 15.3C17 14.6 15.4 14.8 14.2 15.8Z"
      fill="#76BFFF"
      stroke="#232B42"
      strokeWidth="1.4"
      strokeLinejoin="round"
    />
    {/* Crisp pop-out Play triangle badge */}
    <path
      d="M27.5 19.2L36.5 24.4L27.5 29.6V19.2Z"
      fill="#FFFFFF"
      stroke="#232B42"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <path d="M29.8 22.1L33.5 24.4L29.8 26.7V22.1Z" fill="#469BFF" />
  </svg>
);

/** Right dock tile 2: 画板 (Artist palette + angled brush) */
export const ComicPaletteIcon: React.FC<IconProps> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 40 34" fill="none" className={className} aria-hidden="true">
    <path
      d="M17.5 6.5C10.2 6.5 4.8 11.5 4.8 17.6C4.8 23.6 9.8 28 16.5 28C19.2 28 21.1 26.7 21.1 24.8C21.1 23.5 20.1 22.6 20.1 21.6C20.1 20.5 21.2 19.8 22.7 19.8H25.2C28.8 19.8 31.4 17.2 31.4 13.7C31.4 9.2 25.1 6.5 17.5 6.5Z"
      fill="#FFFFFF"
      stroke="#232B42"
      strokeWidth="2.3"
      strokeLinejoin="round"
    />
    <circle cx="11.2" cy="14.5" r="2.2" fill="#FF5A6E" />
    <circle cx="16.5" cy="11.5" r="2.1" fill="#FFD338" />
    <circle cx="22.4" cy="12.2" r="2.1" fill="#4CA4FF" />
    <circle cx="11.8" cy="20.8" r="2.1" fill="#4CD9A4" />
    {/* Angled Brush */}
    <path
      d="M23.5 22.5L33.8 8.6C34.8 7.3 36.6 7.3 37.3 8.4C38 9.5 37.6 11.1 36.5 12.2L26.2 25L23.5 22.5Z"
      fill="#FF5D78"
      stroke="#232B42"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path
      d="M23.6 22.5L26.3 25L23.5 27.6C21.8 29.1 19.5 28.9 18.8 27.9C19.8 26.6 20.2 24.6 21.5 23.5L23.6 22.5Z"
      fill="#59B4FF"
      stroke="#232B42"
      strokeWidth="2.1"
      strokeLinejoin="round"
    />
  </svg>
);

/** Right dock tile 3: 找座 (Chunky cel-shaded sky-blue cozy armchair) */
export const ComicSeatIcon: React.FC<IconProps> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 40 34" fill="none" className={className} aria-hidden="true">
    {/* Backrest */}
    <rect
      x="9"
      y="4"
      width="22"
      height="16"
      rx="5.5"
      fill="#5BB3FF"
      stroke="#232B42"
      strokeWidth="2.4"
    />
    <path
      d="M12.5 7.5H27.5"
      stroke="#B6E1FF"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    {/* Seat Cushion */}
    <rect
      x="10"
      y="16"
      width="20"
      height="10"
      rx="3.5"
      fill="#388BFF"
      stroke="#232B42"
      strokeWidth="2.4"
    />
    {/* Left & Right Armrests */}
    <rect
      x="5.5"
      y="13"
      width="6.5"
      height="13.5"
      rx="3.2"
      fill="#75C2FF"
      stroke="#232B42"
      strokeWidth="2.3"
    />
    <rect
      x="28"
      y="13"
      width="6.5"
      height="13.5"
      rx="3.2"
      fill="#75C2FF"
      stroke="#232B42"
      strokeWidth="2.3"
    />
    {/* Chair Legs */}
    <path
      d="M11 26.5V30M29 26.5V30"
      stroke="#232B42"
      strokeWidth="3"
      strokeLinecap="round"
    />
  </svg>
);

/** Right dock tile 4: 插件 (Chunky tilted cel-shaded sky-blue puzzle piece) */
export const ComicPluginIcon: React.FC<IconProps> = ({ className = 'w-9 h-9' }) => (
  <svg viewBox="0 0 40 34" fill="none" className={className} aria-hidden="true">
    <g transform="rotate(-12 20 17)">
      <path
        d="M10 10.5H15.5C15.5 8.1 17.3 6.2 19.6 6.2C21.9 6.2 23.7 8.1 23.7 10.5H29C30.4 10.5 31.5 11.6 31.5 13V17.4C29.3 17.4 27.6 19 27.6 21C27.6 23 29.3 24.6 31.5 24.6V27.5C31.5 28.9 30.4 30 29 30H22.7C22.7 27.8 21.1 26.1 19 26.1C16.9 26.1 15.3 27.8 15.3 30H10C8.6 30 7.5 28.9 7.5 27.5V22.5C9.7 22.5 11.4 20.9 11.4 18.8C11.4 16.8 9.7 15.2 7.5 15.2V13C7.5 11.6 8.6 10.5 10 10.5Z"
        fill="#59B2FF"
        stroke="#232B42"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M12.5 14H18.5"
        stroke="#B8E4FF"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
    </g>
  </svg>
);

/** Bottom Nav 1: 地图 (Folded sky-cyan map + coral-red pin) */
export const ComicMapIcon: React.FC<IconProps> = ({ className = 'w-10 h-9' }) => (
  <svg viewBox="0 0 44 38" fill="none" className={className} aria-hidden="true">
    {/* Folded 3-panel map */}
    <path
      d="M5 17L15 13.5V31.5L5 35V17Z"
      fill="#A8E8FF"
      stroke="#232B42"
      strokeWidth="2.3"
      strokeLinejoin="round"
    />
    <path
      d="M15 13.5L28 17.5V35L15 31.5V13.5Z"
      fill="#6CC4FF"
      stroke="#232B42"
      strokeWidth="2.3"
      strokeLinejoin="round"
    />
    <path
      d="M28 17.5L39 13.5V31.5L28 35V17.5Z"
      fill="#BCEEFF"
      stroke="#232B42"
      strokeWidth="2.3"
      strokeLinejoin="round"
    />
    {/* Map route line */}
    <path
      d="M9 26.5L15 24L22 27L28 24.5L34.5 26"
      stroke="#FFFFFF"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Coral-red location pin */}
    <path
      d="M22.5 2.5C17.4 2.5 13.4 6.4 13.4 11.4C13.4 17.5 21.1 24.1 22.5 25.3C23.9 24.1 31.6 17.5 31.6 11.4C31.6 6.4 27.6 2.5 22.5 2.5Z"
      fill="#FF4A5C"
      stroke="#232B42"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    <circle cx="22.5" cy="11.2" r="3.6" fill="#FFFFFF" stroke="#232B42" strokeWidth="2" />
  </svg>
);

/** Bottom Nav 2: 换装 (Blue comic t-shirt on curved hanger) */
export const ComicWardrobeIcon: React.FC<IconProps> = ({ className = 'w-10 h-9' }) => (
  <svg viewBox="0 0 44 38" fill="none" className={className} aria-hidden="true">
    {/* Hanger Hook */}
    <path
      d="M19.5 6.8C19.5 4.8 21 3.5 22.7 3.5C24.5 3.5 25.8 4.8 25.8 6.4C25.8 8 24.5 8.8 22.3 9.7V11.6"
      stroke="#232B42"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* T-shirt body */}
    <path
      d="M16 11.6L7.5 16.5L11.2 22.5L14.2 20.8V33.5H29.8V20.8L32.8 22.5L36.5 16.5L28 11.6C26.5 14 24.5 15 22 15C19.5 15 17.5 14 16 11.6Z"
      fill="#327BFF"
      stroke="#232B42"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    {/* Shirt highlight & cute chest motif */}
    <path
      d="M17.2 12.2C18.5 14.3 20.1 15.1 22 15.1C23.9 15.1 25.5 14.3 26.8 12.2"
      stroke="#B4DBFF"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
    <path
      d="M18 22.8C19.4 21.4 20.8 24 22 22.6C23.2 21.2 24.6 24 26 22.6"
      stroke="#FFFFFF"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
  </svg>
);

/** Bottom Nav 3 Centerpiece: Tilted comic movie clapperboard for 点播 */
export const ComicClapperboardIcon: React.FC<IconProps> = ({ className = 'w-12 h-11' }) => (
  <svg viewBox="0 0 56 52" fill="none" className={className} aria-hidden="true">
    {/* Hinged Top Clapper Arm (open slightly at a playful comic angle) */}
    <g transform="rotate(-17 12 18)">
      <rect
        x="7"
        y="9"
        width="38"
        height="9.5"
        rx="2.6"
        fill="#26314A"
        stroke="#1C2336"
        strokeWidth="2.6"
      />
      <path d="M13 10.2H18.5L15 17.3H9.5L13 10.2Z" fill="#FFFFFF" />
      <path d="M23.5 10.2H29L25.5 17.3H20L23.5 10.2Z" fill="#FFFFFF" />
      <path d="M34 10.2H39.5L36 17.3H30.5L34 10.2Z" fill="#FFFFFF" />
    </g>
    {/* Main Slate Body (tilted slightly) */}
    <g transform="rotate(-7 28 34)">
      <rect
        x="10"
        y="20"
        width="38"
        height="25"
        rx="4.2"
        fill="#2A354E"
        stroke="#1C2336"
        strokeWidth="2.8"
      />
      {/* Top slate stripe */}
      <path
        d="M11 24.2H47"
        stroke="#465678"
        strokeWidth="2"
      />
      {/* Bold White Play Triangle */}
      <path
        d="M25.5 27.6L36.2 33.4L25.5 39.2V27.6Z"
        fill="#FFFFFF"
        stroke="#FFFFFF"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </g>
  </svg>
);

/** Centerpiece floating comic orange-yellow spark wedges */
export const ComicHeroSparks: React.FC<IconProps> = ({ className = 'w-8 h-6' }) => (
  <svg viewBox="0 0 36 26" fill="none" className={className} aria-hidden="true">
    <path
      d="M7 20L4 5L14 6.5L10.5 20.5L7 20Z"
      fill="#FFB82E"
      stroke="#E66912"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <path
      d="M17.5 22L24.5 9.5L32.5 15.5L20 23.5L17.5 22Z"
      fill="#FFD13B"
      stroke="#E66912"
      strokeWidth="2"
      strokeLinejoin="round"
    />
  </svg>
);

/** Side floating yellow comic accent ticks (as seen next to the right dock) */
export const ComicSideTicks: React.FC<IconProps> = ({ className = 'w-4 h-5' }) => (
  <svg viewBox="0 0 18 22" fill="none" className={className} aria-hidden="true">
    <path
      d="M3 5L14 8.5L4.5 10.5L3 5Z"
      fill="#FFE247"
      stroke="#232B42"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <path
      d="M4.5 13.5L14.5 14.5L3.5 19L4.5 13.5Z"
      fill="#FFE247"
      stroke="#232B42"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
  </svg>
);

/** Bottom Nav 4: 聊天 (Plump white comic speech bubble with 3 dots) */
export const ComicChatBubbleIcon: React.FC<IconProps> = ({ className = 'w-10 h-9' }) => (
  <svg viewBox="0 0 44 38" fill="none" className={className} aria-hidden="true">
    <path
      d="M22 6C12.2 6 5.5 11.8 5.5 19C5.5 22.8 7.5 26.2 10.7 28.5L8.6 34.2L15.4 31.1C17.4 31.7 19.6 32 22 32C31.8 32 38.5 26.2 38.5 19C38.5 11.8 31.8 6 22 6Z"
      fill="#FFFFFF"
      stroke="#232B42"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    <circle cx="15.5" cy="19" r="2.2" fill="#232B42" />
    <circle cx="22" cy="19" r="2.2" fill="#232B42" />
    <circle cx="28.5" cy="19" r="2.2" fill="#232B42" />
  </svg>
);

/** Bottom Nav 5: 商店 (Cute striped comic shop stall) */
export const ComicShopIcon: React.FC<IconProps> = ({ className = 'w-10 h-9' }) => (
  <svg viewBox="0 0 44 38" fill="none" className={className} aria-hidden="true">
    {/* Stall body */}
    <rect
      x="9"
      y="17"
      width="26"
      height="16.5"
      rx="2.5"
      fill="#FFE592"
      stroke="#232B42"
      strokeWidth="2.4"
    />
    {/* Window & Door */}
    <rect
      x="13.5"
      y="22"
      width="7.5"
      height="7"
      rx="1.5"
      fill="#85CFFF"
      stroke="#232B42"
      strokeWidth="2"
    />
    <path
      d="M24.5 33.5V23.5C24.5 22.4 25.4 21.5 26.5 21.5H29C30.1 21.5 31 22.4 31 23.5V33.5"
      fill="#FFFFFF"
      stroke="#232B42"
      strokeWidth="2"
    />
    {/* Awning base */}
    <path
      d="M8.5 8H35.5L38 17.5C38 19.3 36.4 20.5 34.7 20.5C33 20.5 31.6 19.3 31.6 17.7C31.6 19.3 30.2 20.5 28.4 20.5C26.7 20.5 25.3 19.3 25.3 17.7C25.3 19.3 23.8 20.5 22 20.5C20.2 20.5 18.7 19.3 18.7 17.7C18.7 19.3 17.3 20.5 15.6 20.5C13.8 20.5 12.4 19.3 12.4 17.7C12.4 19.3 11 20.5 9.3 20.5C7.6 20.5 6 19.3 6 17.5L8.5 8Z"
      fill="#FF5263"
      stroke="#232B42"
      strokeWidth="2.4"
      strokeLinejoin="round"
    />
    {/* White alternating awning stripes */}
    <path d="M14 8.8H19.4L18.7 18.2H12.5L14 8.8Z" fill="#FFFFFF" />
    <path d="M24.6 8.8H30L31.5 18.2H25.3L24.6 8.8Z" fill="#FFFFFF" />
    {/* Re-stroke awning outline cleanly */}
    <path
      d="M8.5 8H35.5L38 17.5C38 19.3 36.4 20.5 34.7 20.5C33 20.5 31.6 19.3 31.6 17.7C31.6 19.3 30.2 20.5 28.4 20.5C26.7 20.5 25.3 19.3 25.3 17.7C25.3 19.3 23.8 20.5 22 20.5C20.2 20.5 18.7 19.3 18.7 17.7C18.7 19.3 17.3 20.5 15.6 20.5C13.8 20.5 12.4 19.3 12.4 17.7C12.4 19.3 11 20.5 9.3 20.5C7.6 20.5 6 19.3 6 17.5L8.5 8Z"
      stroke="#232B42"
      strokeWidth="2.3"
      strokeLinejoin="round"
    />
  </svg>
);
