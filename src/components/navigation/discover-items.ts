import {
  BookOpen,
  RefreshCw,
  Sparkles,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { DISCOVER_VIEW_DEFINITIONS, type ViewFilter } from "@/lib/feed-views";

const VIEW_ICONS: Record<ViewFilter, LucideIcon> = {
  latest: Sparkles,
  "quick-look": Zap,
  "deep-dive": BookOpen,
  "recently-updated": RefreshCw,
};

export const DISCOVER_ITEMS = DISCOVER_VIEW_DEFINITIONS.map((item) => ({
  ...item,
  icon: VIEW_ICONS[item.id],
}));
