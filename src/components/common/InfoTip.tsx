import { useState } from 'react';

interface InfoTipProps {
  text: string;
  align?: 'center' | 'left' | 'right';
}

/**
 * 通用感叹号悬浮说明徽标（样式完全隔离，防止被 prologue.css 等外部表单样式干扰）
 */
export function InfoTip({ text, align = 'center' }: InfoTipProps) {
  const [open, setOpen] = useState(false);

  const posClass =
    align === 'left'
      ? 'left-0'
      : align === 'right'
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

  return (
    <span
      className="info-tip-root relative inline-flex items-center align-middle"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        marginLeft: '6px',
        width: 'auto',
        height: 'auto',
        padding: 0,
        verticalAlign: 'middle',
      }}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      <button
        type="button"
        tabIndex={0}
        aria-label="查看详细说明"
        className="info-tip-btn cursor-help"
        style={{
          all: 'unset',
          boxSizing: 'border-box',
          width: '16px',
          height: '16px',
          minWidth: '16px',
          minHeight: '16px',
          borderRadius: '9999px',
          border: '1px solid rgba(230, 197, 122, 0.72)',
          background: 'rgba(184, 137, 45, 0.2)',
          color: '#f7e4b6',
          fontSize: '10px',
          fontWeight: 700,
          lineHeight: 1,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'help',
          flexShrink: 0,
        }}
      >
        !
      </button>

      {open && (
        <span
          role="tooltip"
          className={`absolute bottom-full mb-2 ${posClass} z-[90] w-60 p-2.5 rounded-lg border border-brass-400/70 bg-[#0d111c]/96 backdrop-blur-md text-[11px] text-slate-200 font-normal leading-relaxed shadow-[0_10px_28px_rgba(0,0,0,0.8)] pointer-events-none whitespace-normal text-left`}
          style={{
            letterSpacing: '0.01em',
            textIndent: 0,
            textTransform: 'none',
          }}
        >
          {text}
        </span>
      )}
    </span>
  );
}
