"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { loginWork } from "@/app/[locale]/operations/actions";
import styles from "./operations.module.css";
export function WorkLogin() { const router=useRouter(); const [error,setError]=useState(""); const [busy,start]=useTransition(); return <main className={styles.login}><div><span className={styles.mark}>✳</span><h1>Le bureau de votre hôtel.</h1><p>Demandes de séjour, services et administration dans un seul espace.</p></div><form onSubmit={e=>{e.preventDefault();const d=new FormData(e.currentTarget);start(async()=>{const r=await loginWork(String(d.get("email")??""),String(d.get("password")??"")); if(r.ok) router.refresh(); else setError(r.error);});}}><h2>Connexion équipe</h2><label>Adresse e-mail<input name="email" type="email" autoComplete="email" required /></label><label>Mot de passe<input name="password" type="password" autoComplete="current-password" required /></label>{error&&<p role="alert" className={styles.error}>{error}</p>}<button disabled={busy}>{busy?"Connexion…":"Ouvrir le bureau"}</button></form></main>; }
