/**
 * One of the works' pages, at `/pages/<address>`, inside the shop's header
 * and footer and in the skin it wears.
 *
 * A Landing page the owner made on the dashboard, as Adminium serves it to
 * this install (`_pages/`, the Landing pages add-on attached and switched
 * on), drawn by the skin kit's page renderer; where there is none at that
 * address, the worn skin package's own page of that address; else the
 * shop's own "This one never went to press." A draft, a page switched off
 * and a page nobody made are the same answer. The Landing page wins an
 * address both have: the owner switches it off to show the skin's. The kit
 * checks every document again before it draws it, draws text as text, and
 * takes pictures and links only through the shop (`pictureUrl`, the kit's
 * `renderLink`). With no Landing pages add-on the screen is the 404.
 */
import { shopPageHead } from "@adminiumjs/skin-kit";
import { PageView, SkinPage } from "@adminiumjs/skin-kit/react";
import "@adminiumjs/skin-kit/page.css";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Coffee,
  Gift,
  Heart,
  Home,
  Info,
  Leaf,
  Lock,
  Mail,
  MapPin,
  Menu,
  Move,
  Music,
  Phone,
  Scissors,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  ThumbsUp,
  Truck,
  Users,
  Utensils,
  VolumeX,
  Wind,
  Wrench,
  Zap,
  type LucideProps,
} from "lucide-react";
import { useContext, useEffect, useState, type ComponentType, type ReactNode } from "react";

import { useI18n } from "../../i18n/index.tsx";
import type { ServedPage } from "../port.ts";
import { PAGE_ADDRESS } from "../route.ts";
import { skin, SkinPagesContext } from "../skin/kit.tsx";
import { pageRoute } from "../skin/routes.ts";
import { Missing } from "./Missing.tsx";
import { useShop } from "../store.ts";

/** A page's feature icons: the kit's closed list, each one of the shop's own. */
const PAGE_ICONS: Readonly<Record<string, ComponentType<LucideProps>>> = {
  check: Check,
  star: Star,
  heart: Heart,
  "shield-check": ShieldCheck,
  clock: Clock,
  calendar: Calendar,
  "map-pin": MapPin,
  phone: Phone,
  mail: Mail,
  truck: Truck,
  leaf: Leaf,
  sparkles: Sparkles,
  zap: Zap,
  wind: Wind,
  "volume-x": VolumeX,
  move: Move,
  users: Users,
  wrench: Wrench,
  "thumbs-up": ThumbsUp,
  lock: Lock,
  // The site format's own, after the Landing pages' twenty.
  "arrow-right": ArrowRight,
  "arrow-left": ArrowLeft,
  "chevron-right": ChevronRight,
  menu: Menu,
  search: Search,
  "shopping-bag": ShoppingBag,
  utensils: Utensils,
  coffee: Coffee,
  scissors: Scissors,
  camera: Camera,
  music: Music,
  gift: Gift,
  home: Home,
  info: Info,
};

function pageIcon(name: string, className: string | undefined): ReactNode {
  const Icon = Object.hasOwn(PAGE_ICONS, name) ? PAGE_ICONS[name] : undefined;
  return Icon === undefined ? null : (
    <span className={className}>
      <Icon size={20} aria-hidden="true" />
    </span>
  );
}

/** A picture's address as the read gave it (its `file`): only a path on this site, which the kit checks again. */
const sitePath = (file: string): string | null => (file.startsWith("/") && !file.startsWith("//") && !file.includes("\\") ? file : null);

type Read = { address: string; state: "reading" } | { address: string; state: "found"; page: ServedPage } | { address: string; state: "none" };

export function PageScreen() {
  const { t } = useI18n();
  const address = useShop((s) => (s.view === "page" ? s.productCode : null)) ?? "";
  const port = useShop((s) => s.port);
  const skinPages = useContext(SkinPagesContext);
  const [read, setRead] = useState<Read>({ address, state: "reading" });

  useEffect(() => {
    let live = true;
    setRead({ address, state: "reading" });
    const pages = PAGE_ADDRESS.test(address) ? (port?.pages?.() ?? null) : null;
    if (pages === null) {
      setRead({ address, state: "none" });
      return;
    }
    void pages.page(address).then((page) => {
      if (live) setRead(page === null ? { address, state: "none" } : { address, state: "found", page });
    });
    return () => {
      live = false;
    };
  }, [address, port]);

  // The page's title in the tab while it shows.
  const title = read.state === "found" && read.address === address ? (shopPageHead(read.page)?.title ?? null) : null;
  useEffect(() => {
    if (title === null) return;
    const before = document.title;
    document.title = title;
    return () => {
      document.title = before;
    };
  }, [title]);

  if (read.address !== address || read.state === "reading") {
    return (
      <div className="mp-loading" aria-busy="true">
        <span className="mp-sr">{t("shop.loading")}</span>
        <div className="mp-skel mp-skel--title" />
      </div>
    );
  }
  if (read.state === "none") {
    // No Landing page here: the worn skin package's own page of this address, if it has one; else the 404.
    if (!skinPages.some((p) => p.address === address)) return <Missing />;
    return (
      <section className="mp-screen mp-owner-page">
        <SkinPage address={address} fallback={<Missing />} />
      </section>
    );
  }
  return (
    <section className="mp-screen mp-owner-page">
      <PageView
        page={read.page}
        kind="served"
        pictureUrl={sitePath}
        // Another page by its address, followed by the shop's own router.
        pageRoute={(key) => (PAGE_ADDRESS.test(key) ? pageRoute(key) : null)}
        renderLink={skin.renderLink}
        renderIcon={pageIcon}
        fallback={<Missing />}
      />
    </section>
  );
}
