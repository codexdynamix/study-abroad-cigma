import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/study/home-page";

export const Route = createFileRoute("/")({ component: HomePage });
