import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/study/home-page";
import { getPublicSiteContent } from "@/lib/backoffice";
import { getDefaultCmsContent, type SiteContentPayload } from "@/lib/cms-types";

export const Route = createFileRoute("/")({
  component: HomeRoute,
});

function HomeRoute() {
  const [content, setContent] = useState<SiteContentPayload>(() => getDefaultCmsContent());

  useEffect(() => {
    let active = true;
    void getPublicSiteContent().then((loaded) => {
      if (active) setContent(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  return <HomePage content={content} />;
}
