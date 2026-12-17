/** Public discovery contract. Data adapters may replace the local demonstration catalog. */
export interface HotelSummary {
  id: string;
  slug: string;
  name: string;
  city: string;
  district: string;
  tagline: string;
  category: "littoral" | "ville" | "désert";
  amenities: string[];
  indicativePriceDzd: number | null;
  isDemo: boolean;
}

export interface HotelPhoto {
  src: string;
  alt: string;
  isDemo: boolean;
}

export interface HotelDetail extends HotelSummary {
  description: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  photos: HotelPhoto[];
}

/** Intent to contact an hotel. Creating one does not imply availability or a reservation. */
export interface StayInquiry {
  hotelId: string;
  fullName: string;
  email: string;
  phone: string;
  arrivalDate: string;
  departureDate: string;
  guests: number;
  message: string;
}
