import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { playCloseSheetSfx } from '../lib/mobileGameSfx';

interface MobileBottomSheetProps {
  isOpen?: boolean;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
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
  headerRight,
  footer,
  height = 'standard',
  dismissOnScrim = true,
  onClose,
  children,
}) => {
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
