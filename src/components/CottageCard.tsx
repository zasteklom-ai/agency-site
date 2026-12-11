import { Link } from "react-router";
import { BedDouble, Users, Maximize, Waves, Flame, Droplets } from "lucide-react";
import { cottagePath } from "@contracts/cottage-seo";
import { formatPrice } from "@/lib/format";

export interface CottageCardData {
  id: number;
  slug?: string | null;
  title: string;
  district: string | null;
  price: number | null;
  priceWeekday?: number | null;
  bedrooms: number | null;
  beds: number | null;
  totalArea: number | null;
  hasBanya: boolean;
  hasPool: boolean;
  hasKupel: boolean;
  hasSauna: boolean;
  photos: { url: string; webUrl?: string; thumbUrl?: string }[];
}

export function CottageCard({ cottage }: { cottage: CottageCardData }) {
  const coverPhoto = cottage.photos[0];
  const cover = coverPhoto?.webUrl ?? coverPhoto?.url ?? "/placeholder.jpg";
  const displayPrice = cottage.priceWeekday ?? cottage.price;

  return (
    <Link
      to={cottagePath(cottage)}
      className="group block overflow-hidden bg-white shadow-sm transition-all duration-300 hover:shadow-xl"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-[#e3e7e4]">
        <img
          src={cover}
          alt={`${cottage.title} — аренда посуточно`}
          loading="lazy"
          decoding="async"
          width={640}
          height={480}
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
          <span className="text-xs uppercase tracking-widest text-white/80">
            {cottage.district ?? "Ленинградская область"}
          </span>
          <div className="flex gap-2 text-white">
            {cottage.hasPool && <Waves size={16} />}
            {cottage.hasBanya && <Flame size={16} />}
            {cottage.hasKupel && <Droplets size={16} />}
          </div>
        </div>
      </div>
      <div className="p-5">
        <h3 className="font-display text-lg leading-snug text-[#1f1f1f] transition-colors group-hover:text-[#1f7567]">
          {cottage.title}
        </h3>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#1f1f1f]/60">
          {cottage.bedrooms != null && (
            <span className="flex items-center gap-1.5">
              <BedDouble size={14} className="text-[#1f7567]" />
              {cottage.bedrooms} спален
            </span>
          )}
          {cottage.beds != null && (
            <span className="flex items-center gap-1.5">
              <Users size={14} className="text-[#1f7567]" />
              до {cottage.beds} мест
            </span>
          )}
          {cottage.totalArea != null && (
            <span className="flex items-center gap-1.5">
              <Maximize size={14} className="text-[#1f7567]" />
              {cottage.totalArea} м²
            </span>
          )}
        </div>
        <div className="mt-4 flex items-baseline justify-between border-t border-[#e3e7e4] pt-4">
          <span className="font-display text-xl font-bold text-[#1f7567]">{formatPrice(displayPrice)}</span>
          <span className="text-xs uppercase tracking-wider text-[#1f1f1f]/50">за сутки</span>
        </div>
      </div>
    </Link>
  );
}
