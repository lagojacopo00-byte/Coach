import type { ReactNode } from "react";

type IconProps = { className?: string };

function Svg({ children, className = "h-6 w-6" }: { children: ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {children}
    </svg>
  );
}

export const IconToday = ({ className }: IconProps) => (
  <Svg className={className}>
    <rect x="3" y="4.5" width="18" height="16" rx="3" />
    <path d="M3 9.5h18M8 3v3M16 3v3" />
    <circle cx="12" cy="15" r="1.7" fill="currentColor" stroke="none" />
  </Svg>
);

export const IconWeeks = ({ className }: IconProps) => (
  <Svg className={className}>
    <rect x="3" y="3.5" width="18" height="17" rx="3" />
    <path d="M3 9h18M3 14.5h18M9 9v11.5M15 9v11.5" />
  </Svg>
);

export const IconRuns = ({ className }: IconProps) => (
  <Svg className={className}>
    <circle cx="15.5" cy="4.5" r="1.7" />
    <path d="M13.5 8.5 11 13.5" />
    <path d="M13.5 8.5 16.5 11 19.5 9.5" />
    <path d="M13.5 8.5 10 9.5 8 12.5" />
    <path d="M11 13.5 14.5 15.5 13.5 20" />
    <path d="M11 13.5 8 16.5 4.5 15.5" />
  </Svg>
);

export const IconUser = ({ className }: IconProps) => (
  <Svg className={className}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
  </Svg>
);

export const IconCheck = ({ className }: IconProps) => (
  <Svg className={className}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Svg>
);

export const IconX = ({ className }: IconProps) => (
  <Svg className={className}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
);

export const IconAlert = ({ className }: IconProps) => (
  <Svg className={className}>
    <path d="M12 3.5l9.5 16.5h-19z" />
    <path d="M12 10v4.5M12 17.5v.01" />
  </Svg>
);

export const IconStop = ({ className }: IconProps) => (
  <Svg className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M5.7 5.7l12.6 12.6" />
  </Svg>
);

export const IconInfo = ({ className }: IconProps) => (
  <Svg className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5M12 8v.01" />
  </Svg>
);

export const IconChevron = ({ className }: IconProps) => (
  <Svg className={className}>
    <path d="M9 6l6 6-6 6" />
  </Svg>
);

export const IconDumbbell = ({ className }: IconProps) => (
  <Svg className={className}>
    <path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" />
  </Svg>
);

export const IconStretch = ({ className }: IconProps) => (
  <Svg className={className}>
    <circle cx="12" cy="5" r="2" />
    <path d="M12 8v6M12 10l-5-2M12 10l5-2M12 14l-3 6M12 14l3 6" />
  </Svg>
);

export const IconTimer = ({ className }: IconProps) => (
  <Svg className={className}>
    <circle cx="12" cy="13" r="8" />
    <path d="M12 9v4l3 2M9 2h6" />
  </Svg>
);

export const IconHome = ({ className }: IconProps) => (
  <Svg className={className}>
    <path d="M3 11.5 12 4l9 7.5" />
    <path d="M5.5 10v9.5h13V10" />
    <path d="M10 19.5v-5.5h4v5.5" />
  </Svg>
);

export const IconBack = ({ className }: IconProps) => (
  <Svg className={className}>
    <path d="M15 5 8 12l7 7" />
  </Svg>
);

export const IconSettings = ({ className }: IconProps) => (
  <Svg className={className}>
    <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
    <circle cx="16" cy="7" r="2" />
    <circle cx="8" cy="17" r="2" />
  </Svg>
);
