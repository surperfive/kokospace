import React, { useEffect, useMemo, useRef } from 'react';
import { X } from 'lucide-react';
import { playCloseSheetSfx } from '../lib/mobileGameSfx';
import {
  getPopSheetPalette,
  popSheetPaletteToCssVars,
  useActiveUiTheme,
} from '../lib/popTheme';
import {
  PopShelfSparkle,
  PopSheetBadge,
  PopSheetBodyHalftone,
  PopSheetCloseButton,
  PopSheetFrameOutline,
  PopSheetHeaderCrest,
  PopSheetPaletteProvider,
} from './PopSheetChrome';
import type { PopStickerKey } from './PopStickerIcons';

interface MobileBottomSheetProps {
  isOpen?: boolean;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  /** Optional pop-theme sticker asset key to replace the generic badge with the sheet's own icon */
  popIcon?: PopStickerKey;
  headerRight?: React.ReactNode;
  footer?: React.ReactNode;
  /** Sheet max-height preset inside the portrait game stage */
  height?: 'compact' | 'standard' | 'tall';
  /** Allow clicking scrim outside the sheet to dismiss */
  dismissOnScrim?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

const HEIGHT_CLASSES: Record<NonNullable<MobileBottomSheetProps['height']>, string> = {
  compact: 'max-h-[72%]',
  standard: 'max-h-[84%]',
  tall: 'max-h-[92%]',
};

export const MobileBottomSheet: React.FC<MobileBottomSheetProps> = ({
  isOpen = true,
  title,
  subtitle,
  icon,
  popIcon,
  headerRight,
  footer,
  height = 'standard',
  dismissOnScrim = true,
  onClose,
  children,
}) => {
  const uiTheme = useActiveUiTheme();
  const isPop = uiTheme === 'pop';
  const dialogRef = useRef<HTMLElement | null>(null);
  const popPalette = useMemo(() => getPopSheetPalette(popIcon), [popIcon]);
  const popCssVars = useMemo(
    () => popSheetPaletteToCssVars(popPalette) as React.CSSProperties,
    [popPalette]
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        playCloseSheetSfx();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleClose = () => {
    playCloseSheetSfx();
    onClose();
  };

  if (isPop) {
    return (
      <PopSheetPaletteProvider palette={popPalette}>
        <div className="absolute inset-0 z-40 flex flex-col justify-end overflow-hidden px-4 pb-2.5 pt-9">
          {/* Clean semi-transparent scrim (no blur over Canvas2D) */}
          <div
            className="absolute inset-0 bg-[#0F1522]/48"
            onClick={dismissOnScrim ? handleClose : undefined}
            aria-hidden="true"
          />

          {/* Neo-Pop Comic Stepped Sheet */}
          <section
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            data-pop-palette={popPalette.id}
            style={popCssVars}
            className={`pop-sheet-shell relative z-10 w-full max-w-[520px] mx-auto ${HEIGHT_CLASSES[height]} flex flex-col animate-sheet-up`}
          >
          {/* Stepped Comic SVG Header Crest (seamless edge-to-edge top silhouette) */}
          <div className="relative shrink-0 h-[80px]">
            <PopSheetHeaderCrest
              containerRef={dialogRef}
              crestEndRatio={headerRight ? 0.54 : 0.65}
              showStroke={false}
            />

            {/* Top-left overhanging rotating/morphing rounded-pentagon <-> circle sticker badge */}
            {(popIcon || icon) && (
              <div className="absolute left-[-12px] top-[-22px] z-20">
                <PopSheetBadge popIcon={popIcon}>{icon}</PopSheetBadge>
              </div>
            )}

            {/* Bold Comic Title & Subtitle sitting cleanly inside the white arch */}
            <div
              className={`absolute top-[20px] z-10 min-w-0 ${
                popIcon || icon ? 'left-[79px]' : 'left-[22px]'
              } ${headerRight ? 'right-[144px]' : 'right-[114px]'}`}
            >
              <h2 className="font-display font-black text-[19.5px] leading-[1.12] tracking-[-0.02em] text-[#111622] truncate">
                {title}
              </h2>
              {subtitle && (
                <p className="text-[10.5px] font-bold text-[#526071] truncate mt-1">
                  {subtitle}
                </p>
              )}
            </div>

            {/* Optional header-right slot tucked neatly above the upturned wing */}
            {headerRight && (
              <div className="pop-sheet-header-right absolute right-[54px] top-[28px] z-20 flex items-center gap-1.5">
                {headerRight}
              </div>
            )}

            {/* Die-cut lime 4-point sparkle sticker floating cleanly above the upturned wing */}
            {!headerRight && (
              <div className="absolute right-[54px] top-[15px] z-20">
                <PopShelfSparkle className="pop-badge-sparkle-twinkle" />
              </div>
            )}

            {/* Signature overhanging top-right die-cut white squircle close button perched on upturned corner */}
            <div className="absolute right-[-3px] top-[19px] z-30">
              <PopSheetCloseButton label={`关闭${title}`} onClick={handleClose} />
            </div>
          </div>

          {/* Seamless Textured Cream-Mint Body nested cleanly inside the single unbroken outer SVG stroke */}
          <div className="pop-sheet-body relative flex-1 min-h-0 flex flex-col overflow-hidden mx-[1px] mb-[1px] rounded-b-[23.5px] shadow-[0_6px_0_rgba(17,22,34,0.28),0_20px_38px_rgba(12,18,32,0.34)]">
            <PopSheetBodyHalftone />
            <div className="pop-sheet-scroll-bg relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain">
              {children}
            </div>

            {footer && (
              <div
                className="relative z-10 shrink-0 px-3.5 py-2.5 border-t-[2px] border-[#111622]/12"
                style={{ backgroundColor: 'var(--pop-footer-bg, rgba(248, 255, 242, 0.92))' }}
              >
                {footer}
              </div>
            )}
          </div>

          {/* Single continuous closed outer black ink outline spanning header crest, sides, and rounded bottom */}
          <PopSheetFrameOutline
            containerRef={dialogRef}
            crestEndRatio={headerRight ? 0.54 : 0.65}
          />
        </section>
      </div>
      </PopSheetPaletteProvider>
    );
  }

  return (
    <div className="absolute inset-0 z-40 flex flex-col justify-end overflow-hidden">
      {/* Semi-transparent Cloud-Candy scrim (zero backdrop-blur over live Canvas2D) */}
      <div
        className="absolute inset-0 candy-modal-scrim"
        onClick={dismissOnScrim ? handleClose : undefined}
        aria-hidden="true"
      />

      {/* Slide-up Cloud-Candy 3D Sheet */}
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative z-10 w-full max-w-[520px] mx-auto ${HEIGHT_CLASSES[height]} flex flex-col rounded-t-[28px] candy-sheet animate-sheet-up overflow-hidden`}
      >
        {/* Top Grabber Handle */}
        <div className="shrink-0 flex justify-center pt-2.5 pb-1 bg-gradient-to-b from-[#EAF2FF] to-[#EFF5FF]">
          <div className="w-11 h-1.5 rounded-full bg-[#B9CCF5]" />
        </div>

        {/* Sheet Header */}
        <div className="shrink-0 px-4 pt-1 pb-3 candy-header-strip flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {icon && (
              <div
                data-testid="sheet-header-icon"
                className="w-11 h-11 rounded-[14px] candy-header-icon-badge flex items-center justify-center shrink-0 [&>svg]:w-[28px] [&>svg]:h-[28px] [&>svg]:stroke-[2.2]"
              >
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h2 className="font-display font-extrabold text-[15px] leading-tight text-[#1E47A3] truncate">
                {title}
              </h2>
              {subtitle && (
                <p className="text-[11px] font-semibold text-[#6680B8] truncate mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {headerRight}
            <button
              type="button"
              onClick={handleClose}
              className="w-9 h-9 candy-icon-btn flex items-center justify-center cursor-pointer"
              aria-label={`关闭${title}`}
              title="关闭"
            >
              <X className="w-4.5 h-4.5 stroke-[2.8]" />
            </button>
          </div>
        </div>

        {/* Scrollable Sheet Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-[#F6F9FF]">
          {children}
        </div>

        {/* Optional Sticky Footer */}
        {footer && (
          <div className="shrink-0 px-4 py-3 bg-[#EFF5FF] border-t border-[#DCE7FC]">
            {footer}
          </div>
        )}
      </section>
    </div>
  );
};
