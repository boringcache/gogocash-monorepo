import Image from "next/image";

export const GO_BW_SRC = "/images/logo/go-bw.png";

type Props = {
  compact?: boolean;
  className?: string;
  /** Tailwind size classes for the GO square. */
  markClassName?: string;
};

/** Black-and-white GO mark used in admin chrome (header, sidebar, sign-in). */
export default function AdminBrandMark({
  compact = false,
  className = "",
  markClassName = "h-8 w-8",
}: Props) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-2 ${className}`}>
      <Image
        src={GO_BW_SRC}
        alt=""
        width={128}
        height={128}
        className={`rounded-[22%] [corner-shape:squircle] dark:invert ${markClassName}`}
        priority
      />
      {compact ? (
        <span className="sr-only">GoGoCash Admin</span>
      ) : (
        <span className="truncate text-lg font-semibold tracking-tight text-gray-900 dark:text-white">
          Admin
        </span>
      )}
    </span>
  );
}
