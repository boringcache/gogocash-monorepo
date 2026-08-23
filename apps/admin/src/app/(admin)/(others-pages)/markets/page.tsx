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
          Launch, payout brakes, and the customer menu for every country this
          binary already ships. Open a row to edit that country. This does not
          create a new country.
        </p>
        <MarketsIndex />
      </div>
    </div>
  );
}
