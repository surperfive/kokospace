import React from 'react';
import { Check, X } from 'lucide-react';
import { useActiveUiTheme } from '../lib/popTheme';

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
 * In `pop` theme, adapts automatically to crisp ink-outlined comic-sticker style.
 */
export const CandyToggle: React.FC<CandyToggleProps> = ({
  checked,
  onChange,
  label,
  ariaLabel,
  size = 'md',
}) => {
  const uiTheme = useActiveUiTheme();
  const isPop = uiTheme === 'pop';
  const isSm = size === 'sm';

  if (isPop) {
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
          <span className="font-display font-black text-xs text-[#111622] tracking-tight whitespace-nowrap">
            {label}
          </span>
        )}
        <span
          className={`relative inline-flex items-center rounded-full border-[2px] border-[#111622] transition-colors duration-200 ${
            isSm ? 'w-[50px] h-[28px]' : 'w-[60px] h-[32px]'
          } ${
            checked
              ? 'bg-[#73EC20] shadow-[inset_0_2px_0_rgba(255,255,255,0.45),0_2.5px_0_#111622]'
              : 'bg-[#E9EDF3] shadow-[inset_0_2px_0_rgba(17,22,34,0.08),0_2.5px_0_#111622]'
          }`}
        >
          <span
            className={`flex items-center justify-center rounded-full bg-white border-[2px] border-[#111622] transition-transform duration-200 ease-out shadow-[0_1.5px_0_rgba(17,22,34,0.2)] ${
              isSm ? 'w-[22px] h-[22px]' : 'w-[26px] h-[26px]'
            }`}
            style={{
              transform: checked
                ? isSm
                  ? 'translateX(23px)'
                  : 'translateX(29px)'
                : 'translateX(1px)',
            }}
          >
            {checked ? (
              <Check className={`${isSm ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-[#111622] stroke-[3.5]`} />
            ) : (
              <X className={`${isSm ? 'w-3 h-3' : 'w-3.5 h-3.5'} text-[#526071] stroke-[3.2]`} />
            )}
          </span>
        </span>
      </button>
    );
  }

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
