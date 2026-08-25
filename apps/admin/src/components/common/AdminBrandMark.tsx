export const GO_BW_SRC = "/images/logo/go-bw.png";
export const GO_BW_DARK_SRC = "/images/logo/go-bw-dark.png";

type Props = {
  compact?: boolean;
  /** When false, only the GO square is shown (sign-in / forgot password). */
  showLabel?: boolean;
  className?: string;
  /** Tailwind size classes for the GO square. */
  markClassName?: string;
  /** Accessible name when the mark is not inside a labeled parent. */
  markAlt?: string;
};

const MARK_SHAPE = "rounded-[22%] [corner-shape:squircle]";

/**
 * Black-and-white GO mark for admin chrome.
 *
 * Safari blurs this mark when it goes through `next/image` (lossy WebP at
 * default q=75) and when dark mode uses `filter: invert()` (WebKit applies
 * the filter at 1x then upscales). Serve the 1024 PNG as a plain <img> and
 * swap a pre-inverted asset in dark mode instead.
 */
export default function AdminBrandMark({
  compact = false,
  showLabel,
  className = "",
  markClassName = "h-8 w-8",
  markAlt,
}: Props) {
  const labelVisible = showLabel ?? !compact;
  const imgClass = `block ${MARK_SHAPE} ${markClassName}`;
  const named = Boolean(markAlt);

  return (
    <span className={`inline-flex min-w-0 items-center gap-2 ${className}`}>
      <span
        className="relative shrink-0"
        {...(named ? { role: "img" as const, "aria-label": markAlt } : {})}
      >
        <img
          src={GO_BW_SRC}
          alt=""
          width={128}
          height={128}
          aria-hidden
          draggable={false}
          decoding="async"
          className={`${imgClass} dark:hidden`}
        />
        <img
          src={GO_BW_DARK_SRC}
          alt=""
          width={128}
          height={128}
          aria-hidden
          draggable={false}
          decoding="async"
          className={`${imgClass} hidden dark:block`}
        />
      </span>
      {compact ? (
        <span className="sr-only">GoGoCash Admin</span>
      ) : labelVisible ? (
        <span className="truncate text-lg font-semibold tracking-tight text-gray-900 dark:text-white">
          Admin
        </span>
      ) : null}
    </span>
  );
}
