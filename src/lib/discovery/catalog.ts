import type { HotelDetail, HotelSummary } from "./contracts";


export type DiscoveryResult<T> = { data: T; error: string | null };

export async function listHotels(): Promise<DiscoveryResult<HotelSummary[]>> {
  if (process.env.DATABASE_URL) {
    try { return { data: await (await import("@/lib/data/hotels")).listPublishedHotels(), error: null }; }
    catch { return { data: [], error: "Le catalogue est momentanément indisponible." }; }
  }
  return { data: [], error: null };
}

export async function getHotel(slug: string): Promise<DiscoveryResult<HotelDetail | null>> {
  if (process.env.DATABASE_URL) {
    try { return { data: await (await import("@/lib/data/hotels")).getPublishedHotel(slug), error: null }; }
    catch { return { data: null, error: "La fiche est momentanément indisponible." }; }
  }
  return { data: null, error: null };
}
