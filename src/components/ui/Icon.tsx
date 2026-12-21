import type { IconName } from "../../types.ts";

type IconProps = {
  name: IconName;
  className?: string;
};

export function Icon({ name, className = "h-5 w-5" }: IconProps) {
  const props = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true as const,
  };

  switch (name) {
    case "plus":
      return (
        <svg {...props}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case "messages":
      return (
        <svg {...props}>
          <path d="M7 17.2 4.5 19.5V7.2A2.2 2.2 0 0 1 6.7 5h10.6a2.2 2.2 0 0 1 2.2 2.2v7.2a2.2 2.2 0 0 1-2.2 2.2H8.2z" />
        </svg>
      );
    case "briefcase":
      return (
        <svg {...props}>
          <path d="M8 7V6.2A2.2 2.2 0 0 1 10.2 4h3.6A2.2 2.2 0 0 1 16 6.2V7" />
          <path d="M4.5 9.2h15v8.2a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2V9.2z" />
          <path d="M4.5 13h15" />
        </svg>
      );
    case "search":
      return (
        <svg {...props}>
          <circle cx="11" cy="11" r="6" />
          <path d="m16 16 4 4" />
        </svg>
      );
    case "folder":
      return (
        <svg {...props}>
          <path d="M3.5 7.5A2 2 0 0 1 5.5 5.5h3.2l1.8 2h8a2 2 0 0 1 2 2v7.2a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />
        </svg>
      );
    case "check":
      return (
        <svg {...props}>
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <path d="m8 12.2 2.4 2.4L16 9.2" />
        </svg>
      );
    case "settings":
      return (
        <svg {...props}>
          <path d="M4 8h10M18 8h2M4 16h2M10 16h10" />
          <circle cx="16" cy="8" r="2" />
          <circle cx="8" cy="16" r="2" />
        </svg>
      );
    case "menu":
      return (
        <svg {...props}>
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      );
    case "close":
      return (
        <svg {...props}>
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      );
    case "send":
      return (
        <svg {...props}>
          <path d="M12 19V6M6.5 11.5 12 6l5.5 5.5" />
        </svg>
      );
  }
}
