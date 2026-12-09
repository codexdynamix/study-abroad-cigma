import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/study/home-page";
import { getPublicSiteContent } from "@/lib/backoffice";

export const Route = createFileRoute("/")({
  loader: () => getPublicSiteContent(),
  component: HomeRoute,
});

function HomeRoute() {
  const content = Route.useLoaderData();
  return <HomePage content={content} />;
}
