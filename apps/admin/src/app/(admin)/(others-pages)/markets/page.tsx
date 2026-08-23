import { Metadata } from "next";

import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import MarketsIndex from "@/components/market/MarketsIndex";
import {
  awaitPageDynamicProps,
  type DefaultAppPageProps,
} from "@/lib/nextAppPageProps";

export const metadata: Metadata = {
  title: "Markets | GoGoCash Admin",
};

export default async function MarketsPage(props: DefaultAppPageProps) {
  await awaitPageDynamicProps(props);
  return (
    <div>
      <PageBreadcrumb
        pageTitle="Markets"
        items={[{ label: "Home", href: "/" }, { label: "Markets" }]}
      />
      <div className="space-y-6">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Launch, payout brakes, and the customer menu for every country in the
          registry. Create country inserts identity only. It does not compile a
          new binary, add GCash/MoMo, or ship a locale pack.
        </p>
        <MarketsIndex />
      </div>
    </div>
  );
}
