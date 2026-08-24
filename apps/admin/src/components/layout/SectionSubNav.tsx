"use client";

import {
  ADMIN_SUBNAV_SCROLL_CLASS,
  ADMIN_SUBNAV_TAB_CLASS,
  scrollAdminSubnavTabIntoView,
} from "@/lib/adminResponsive";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type SectionSubNavItem = { href: string; label: string };

function tabClass(active: boolean) {
  return `border-b-2 px-4 py-3 text-sm font-medium transition-colors ${ADMIN_SUBNAV_TAB_CLASS} ${
    active
      ? "border-brand-500 text-brand-600 dark:border-brand-400 dark:text-brand-400"
      : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700 dark:text-gray-400 dark:hover:border-gray-600 dark:hover:text-gray-300"
  }`;
}

type Props = {
  items: readonly SectionSubNavItem[];
};

/** Horizontal sub-navigation: item is active when `pathname === item.href`. */
export default function SectionSubNav({ items }: Props) {
  const pathname = usePathname();

  return (
    <div className={ADMIN_SUBNAV_SCROLL_CLASS}>
      {items.map((item) => {
        const active = pathname === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={tabClass(active)}
            ref={(node) => {
              if (active) scrollAdminSubnavTabIntoView(node);
            }}
          >
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}
