import { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  awaitPageDynamicProps,
  type DefaultAppPageProps,
} from "@/lib/nextAppPageProps";

export const metadata: Metadata = {
  title: "Markets | GoGoCash Admin",
};

export default async function MarketAvailabilityPage(
  props: DefaultAppPageProps,
) {
  await awaitPageDynamicProps(props);
  redirect("/markets");
}
