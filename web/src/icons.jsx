// Hand-drawn line icon set for Madrasi Dosa. Every icon is a 24px SVG that takes
// the text colour (currentColor), so icons follow the theme.

function Svg({ children, size = 20, ...rest }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export function Logo({ size = 44 }) {
  return (
    <span className="logo-mark" style={{ width: size, height: size }}>
      <svg viewBox="0 0 48 48" width={size * 0.74} height={size * 0.74} aria-hidden="true">
        <circle cx="24" cy="27" r="14.5" fill="#f6c15b" />
        <circle cx="24" cy="27" r="14.5" fill="none" stroke="#c97b1e" strokeWidth="1.6" />
        <path
          d="M24 27c0-4 6-4 6 0s-6 6-10 3-2-9 4-10 10 3 10 9"
          fill="none"
          stroke="#a85d12"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <circle cx="17.5" cy="33" r="1.6" fill="#4bbf7f" />
        <circle cx="30.5" cy="34.5" r="1.6" fill="#4bbf7f" />
        <path
          d="M17 8.5c-1.5 2 1.5 3 0 5M24 6.5c-1.5 2 1.5 3 0 5M31 8.5c-1.5 2 1.5 3 0 5"
          fill="none"
          stroke="#f2b34b"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity=".9"
        />
      </svg>
    </span>
  );
}

export const IconBag = p => (
  <Svg {...p}>
    <path d="M5.5 8.5h13l-1.1 11.2a1 1 0 0 1-1 .8H7.6a1 1 0 0 1-1-.8L5.5 8.5Z" />
    <path d="M9 8.5V6.8a3 3 0 0 1 6 0v1.7" />
  </Svg>
);

export const IconReceipt = p => (
  <Svg {...p}>
    <path d="M6 3.5h12v17l-2.4-1.6L13.2 20.5 12 19.4l-1.2 1.1-2.4-1.6L6 20.5v-17Z" />
    <path d="M9 8h6M9 11.5h6M9 15h3.5" />
  </Svg>
);

export const IconBook = p => (
  <Svg {...p}>
    <path d="M12 6.2C9.8 4.7 7 4.6 4.5 5.5v13c2.5-.9 5.3-.8 7.5.7 2.2-1.5 5-1.6 7.5-.7v-13c-2.5-.9-5.3-.8-7.5.7Z" />
    <path d="M12 6.2v13" />
  </Svg>
);

export const IconCard = p => (
  <Svg {...p}>
    <rect x="3" y="5.5" width="18" height="13" rx="3" />
    <path d="M3 10h18M7 14.5h4" />
  </Svg>
);

export const IconChart = p => (
  <Svg {...p}>
    <path d="M4 20h16" />
    <path d="M7 16.5l3.8-4.6 3 2.8 4.7-6.4" />
    <path d="M15.5 8.3h3v3" />
  </Svg>
);

export const IconQr = p => (
  <Svg {...p}>
    <rect x="4" y="4" width="6.5" height="6.5" rx="1.4" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.4" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.4" />
    <path d="M14 14h2v2h-2zM18 14h2M14 18h2v2h-2zM18 18h2v2h-2z" />
  </Svg>
);

export const IconSliders = p => (
  <Svg {...p}>
    <path d="M5 7h9M18 7h1M5 17h1M10 17h9" />
    <circle cx="16" cy="7" r="2" />
    <circle cx="8" cy="17" r="2" />
  </Svg>
);

export const IconLogout = p => (
  <Svg {...p}>
    <path d="M14.5 4H18a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3.5" />
    <path d="M10 8l-4 4 4 4" />
    <path d="M6 12h9" />
  </Svg>
);

export const IconClock = p => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Svg>
);

export const IconTable = p => (
  <Svg {...p}>
    <rect x="4" y="4" width="16" height="16" rx="3" />
    <path d="M4 12h16M12 4v16" />
  </Svg>
);

export const IconPlus = p => (
  <Svg {...p}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);

export const IconMinus = p => (
  <Svg {...p}>
    <path d="M5 12h14" />
  </Svg>
);

export const IconX = p => (
  <Svg {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
);

export const IconCheck = p => (
  <Svg {...p}>
    <path d="M5 12.5l4.5 4.5L19 7" />
  </Svg>
);

export const IconArrowLeft = p => (
  <Svg {...p}>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </Svg>
);

export const IconArrowRight = p => (
  <Svg {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Svg>
);

export const IconUpi = p => (
  <Svg {...p}>
    <rect x="7.5" y="2.8" width="9" height="18.4" rx="2.2" />
    <path d="M11 18.3h2" />
  </Svg>
);

export const IconCash = p => (
  <Svg {...p}>
    <rect x="3" y="6.5" width="18" height="11" rx="2" />
    <circle cx="12" cy="12" r="2.6" />
    <path d="M6.5 9.5v.01M17.5 14.5v.01" />
  </Svg>
);

export const IconEdit = p => (
  <Svg {...p}>
    <path d="M4 20h4l10.5-10.5-4-4L4 16v4Z" />
    <path d="M13 7l4 4" />
  </Svg>
);

export const IconFlame = p => (
  <Svg {...p}>
    <path d="M12 3.2c3 3.8 6 5.9 6 10a6 6 0 0 1-12 0c0-2 1-3.2 2.1-4.9.1 1.9.9 2.9 1.9 3.2 0-3 .3-5.3 2-8.3Z" />
  </Svg>
);

export const IconTrash = p => (
  <Svg {...p}>
    <path d="M4.5 7h15M9.5 7V4.2h5V7M6.5 7l.8 12.3a1 1 0 0 0 1 .9h7.4a1 1 0 0 0 1-.9L17.5 7" />
    <path d="M10 11v5.5M14 11v5.5" />
  </Svg>
);

export const IconRefresh = p => (
  <Svg {...p}>
    <path d="M20 12a8 8 0 1 1-2.3-5.7" />
    <path d="M20 4.5V10h-5.5" />
  </Svg>
);

export const IconUser = p => (
  <Svg {...p}>
    <circle cx="12" cy="8" r="3.8" />
    <path d="M4.5 20.2c.8-3.6 3.9-5.4 7.5-5.4s6.7 1.8 7.5 5.4" />
  </Svg>
);

export const IconDownload = p => (
  <Svg {...p}>
    <path d="M12 4v11M8 11.5l4 4 4-4" />
    <path d="M5 20h14" />
  </Svg>
);

export const IconInfo = p => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 11v5M12 7.8v.01" />
  </Svg>
);

export const IconSpark = p => (
  <Svg {...p}>
    <path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9L12 3.5Z" />
    <path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />
  </Svg>
);
