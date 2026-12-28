import { getAnalyticsPageData } from "@/api/queries";
import { getAnalyticsRange } from "@/features/admin/analytics/analytics-calculations";
import { AnalyticsPage } from "@/features/admin/analytics/analytics-page";
import { useLoaderData, type LoaderFunctionArgs } from "react-router";
export const metadata = { title: "Analytics" };
export async function loader({ request }: LoaderFunctionArgs) {
  const ranges = new URL(request.url).searchParams.getAll("range");
  const requestedRange = ranges.length === 1 ? ranges[0] : undefined;
  const range = getAnalyticsRange(requestedRange);
  const data = await getAnalyticsPageData(range, request.signal);
  return { requestedRange, range, data };
}
export default function AdminAnalyticsPage() {
  const { data } = useLoaderData<typeof loader>();

  return <AnalyticsPage data={data} />;
}
