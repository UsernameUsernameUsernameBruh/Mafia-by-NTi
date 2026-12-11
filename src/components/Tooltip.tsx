import React from 'react';

interface TooltipProps {
  title: string;
  description?: string;
  side?: 'top' | 'bottom';
  align?: 'center' | 'left' | 'right';
  children: React.ReactNode;
  className?: string;
}

export const Tooltip: React.FC<TooltipProps> = ({
  title,
  description,
  side = 'top',
  align = 'center',
  children,
  className = '',
}) => {
  const verticalClass = side === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2';
  const alignClass =
    align === 'left'
      ? 'left-0'
      : align === 'right'
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

  return (
    <span className={`relative inline-flex group/tip ${className}`}>
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none invisible opacity-0 group-hover/tip:visible group-hover/tip:opacity-100 group-focus-within/tip:visible group-focus-within/tip:opacity-100 transition-opacity duration-100 absolute z-50 ${verticalClass} ${alignClass} w-48 sm:w-56 rounded-lg border border-[#D99B38]/45 bg-[#14110E]/96 px-2.5 py-2 text-left shadow-[0_12px_28px_rgba(0,0,0,0.88)]`}
      >
        <span className="block text-[11px] font-semibold text-[#D99B38] leading-snug">{title}</span>
        {description && (
          <span className="block text-[10px] text-[#CFC3AE] leading-snug mt-0.5 font-normal whitespace-normal">
            {description}
          </span>
        )}
      </span>
    </span>
  );
};
