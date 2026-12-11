import { useMemo } from "react";

export interface MapPoint {
  id: number;
  title: string;
  lat: number | null;
  lng: number | null;
}

export function LandingMap({ points, label }: { points: MapPoint[]; label: string }) {
  const src = useMemo(() => {
    const valid = points.filter((p): p is MapPoint & { lat: number; lng: number } => p.lat != null && p.lng != null);
    if (valid.length === 0) return null;

    const lats = valid.map((p) => p.lat);
    const lngs = valid.map((p) => p.lng);
    const centerLat = (Math.min(...lats) + Math.max(...lats)) / 2;
    const centerLng = (Math.min(...lngs) + Math.max(...lngs)) / 2;
    const span = Math.max(Math.max(...lats) - Math.min(...lats), (Math.max(...lngs) - Math.min(...lngs)) * 0.6);
    const zoom = span > 3 ? 7 : span > 1.2 ? 8 : span > 0.5 ? 9 : span > 0.2 ? 10 : 11;

    const markers = valid
      .slice(0, 60)
      .map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)},pm2gnm1`)
      .join("~");

    const params = new URLSearchParams({
      ll: `${centerLng.toFixed(6)},${centerLat.toFixed(6)}`,
      z: String(zoom),
      pt: markers,
      lang: "ru_RU",
    });
    return `https://yandex.ru/map-widget/v1/?${params.toString()}`;
  }, [points]);

  if (!src) return null;

  return (
    <section className="mt-16">
      <h2 className="font-display text-2xl font-bold text-[#1f1f1f] sm:text-3xl">Коттеджи на карте</h2>
      <p className="mt-2 text-sm text-[#1f1f1f]/55">{label}</p>
      <div className="mt-6 aspect-[16/10] w-full overflow-hidden border border-[#e3e7e4] bg-[#e3e7e4] sm:aspect-[21/9]">
        <iframe
          src={src}
          title={`Карта: ${label}`}
          loading="lazy"
          className="h-full w-full border-0"
          allowFullScreen
        />
      </div>
    </section>
  );
}
