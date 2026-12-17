"use server";
import { revalidatePath } from "next/cache";
import { currentActor, signIn, signOut } from "@/lib/auth/session";
import { adminChange, sendWorkMessage, updateWork, type QueueKind, type WorkResult } from "@/lib/data/operations";

const denied: WorkResult = { ok:false,error:"Accès refusé ou session expirée. Reconnectez-vous." };
async function actorFor(hotelId:string) { if (!process.env.DATABASE_URL) return null; const a=await currentActor(hotelId); return a && a.role !== "client" ? a : null; }
export async function loginWork(email:string,password:string):Promise<WorkResult> { if (!process.env.DATABASE_URL) return {ok:false,error:"Connexion disponible après l’ouverture de l’hôtel."}; try { const ok=await signIn(email,password); if (ok) revalidatePath("/fr/operations"); return ok ? {ok:true} : {ok:false,error:"Identifiants invalides."}; } catch { return {ok:false,error:"Connexion indisponible."}; } }
export async function logoutWork() { await signOut(); revalidatePath("/fr/operations"); }
export async function updateWorkAction(hotelId:string,kind:QueueKind,id:string,version:number,status:string,assignedTo:string,note:string,reply:string):Promise<WorkResult> { try { const a=await actorFor(hotelId); if (!a) return denied; const r=await updateWork(a,kind,id,version,status,assignedTo,note,reply); if (r.ok) revalidatePath("/fr/operations"); return r; } catch { return {ok:false,error:"Modification indisponible."}; } }
export async function sendWorkMessageAction(hotelId:string,stayId:string,body:string):Promise<WorkResult> { try { const a=await actorFor(hotelId); if (!a) return denied; const r=await sendWorkMessage(a,stayId,body); if (r.ok) revalidatePath("/fr/operations"); return r; } catch { return {ok:false,error:"Message indisponible."}; } }
export async function adminAction(hotelId:string,type:string,data:Record<string,string>):Promise<WorkResult> { try { const a=await actorFor(hotelId); if (!a || a.role !== "admin") return denied; const r=await adminChange(a,type,data); if (r.ok) revalidatePath("/fr/operations"); return r; } catch { return {ok:false,error:"Administration indisponible."}; } }
