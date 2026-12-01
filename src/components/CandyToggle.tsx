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
        <span className="font-display font-bold text-xs text-[#2B6CE0] tracking-tight whitespace-nowrap">
          {label}
        </span>
      )}
      <span
        className={`relative inline-flex items-center rounded-full border-[3px] border-white transition-all duration-200 ${
          isSm ? 'w-13 h-7' : 'w-16 h-8.5'
        }`}
        style={{
          background: checked
            ? 'linear-gradient(95deg, #8EC5FA 0%, #4FD4A6 100%)'
            : 'linear-gradient(95deg, #D5798B 0%, #A9B8E8 100%)',
          boxShadow:
            'inset 0 2px 5px rgba(56, 78, 146, 0.24), 0 0 0 1px rgba(173, 194, 244, 0.78), 0 3.5px 0 #B6C7F1, 0 6px 12px rgba(68, 98, 182, 0.18)',
        }}
      >
        <span
          className={`flex items-center justify-center rounded-full bg-white transition-transform duration-200 ease-out ${
            isSm ? 'w-5.5 h-5.5' : 'w-6.5 h-6.5'
          }`}
          style={{
            transform: checked
              ? isSm
                ? 'translateX(24px)'
                : 'translateX(31px)'
              : 'translateX(1px)',
            boxShadow:
              '0 2px 5px rgba(66, 94, 174, 0.28), inset 0 -1.5px 0 rgba(188, 206, 248, 0.65)',
          }}
        >
          {checked ? (
            <Check
              className={`${isSm ? 'w-3.5 h-3.5' : 'w-4 h-4'} text-[#1FBE86] stroke-[3.2]`}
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
