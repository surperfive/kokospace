import React from 'react';
import { Check, X } from 'lucide-react';

interface CandyToggleProps {
  checked: boolean;
  onChange: () => void;
  label?: string;
  ariaLabel?: string;
  size?: 'sm' | 'md';
}

/**
 * Glossy Cloud-Candy 3D Pill Toggle Switch matched directly to the
 * Music (Off: rose-lavender track + white knob with red X) &
 * Sound (On: sky-mint track + white knob with mint checkmark) reference controls.
 */
export const CandyToggle: React.FC<CandyToggleProps> = ({
  checked,
  onChange,
  label,
  ariaLabel,
  size = 'md',
}) => {
  const isSm = size === 'sm';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel || label}
      onClick={onChange}
      className="inline-flex items-center gap-2.5 group cursor-pointer select-none shrink-0"
    >
      {label && (
        <span className="candy-toggle-label font-display font-bold text-xs tracking-tight whitespace-nowrap">
          {label}
        </span>
      )}
      <span
        className={`candy-toggle-track ${
          checked ? 'candy-toggle-track-on' : 'candy-toggle-track-off'
        } relative inline-flex items-center rounded-full transition-all duration-200 ${
          isSm ? 'w-13 h-7' : 'w-16 h-8.5'
        }`}
      >
        <span
          className={`candy-toggle-knob flex items-center justify-center rounded-full transition-transform duration-200 ease-out ${
            isSm ? 'w-5.5 h-5.5' : 'w-6.5 h-6.5'
          }`}
          style={{
            transform: checked
              ? isSm
                ? 'translateX(24px)'
                : 'translateX(31px)'
              : 'translateX(1px)',
          }}
        >
          {checked ? (
            <Check
              className={`${isSm ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#0D9F6E] stroke-[3.2]`}
            />
          ) : (
            <X
              className={`${isSm ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#C94B5C] stroke-[3.2]`}
            />
          )}
        </span>
      </span>
    </button>
  );
};
