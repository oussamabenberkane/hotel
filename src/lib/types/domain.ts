export type { HotelSummary, HotelDetail, StayInquiry } from "@/lib/discovery/contracts";

export type Role = "client" | "staff" | "admin";
export type DataError = "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "INVALID_INPUT" | "UNAVAILABLE";
export type Result<T> = { data: T; error: null } | { data: null; error: DataError };
export interface Actor { userId: string; hotelId: string; role: Role }
export interface ActiveStay { id: string; hotelId: string; clientId: string; roomId: string | null; arrivalDate: string; departureDate: string; status: "active" }
export interface Order { id: string; hotelId: string; stayId: string; status: "new" | "accepted" | "preparing" | "delivered" | "cancelled"; totalDzd: number; createdAt: string }
export interface ServiceRequest { id: string; hotelId: string; stayId: string; kind: string; detail: string; status: "new" | "assigned" | "resolved" | "cancelled"; createdAt: string }
export interface Message { id: string; hotelId: string; stayId: string; senderId: string; body: string; createdAt: string }
export interface InquiryRecord { id: string; hotelId: string; fullName: string; email: string; phone: string; arrivalDate: string; departureDate: string; guests: number; message: string; status: "new" | "in_progress" | "closed"; createdAt: string }
