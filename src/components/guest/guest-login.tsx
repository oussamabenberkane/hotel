"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { loginGuest } from "@/app/[locale]/stay/actions";
import styles from "./guest.module.css";

export function GuestLogin() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  return <main className={styles.shell}><div className={styles.loginGrid}><div className={styles.loginIntro}><span className={styles.symbol}>✳</span><p className={styles.overline}>Aqua Hotel / Votre séjour</p><h1>Bienvenue dans votre espace.</h1><p>Retrouvez votre chambre, les services de l’hôtel et vos échanges avec l’équipe.</p></div><form className={styles.loginForm} onSubmit={(event) => { event.preventDefault(); const data = new FormData(event.currentTarget); setError(""); startTransition(async () => { const result = await loginGuest(String(data.get("email") ?? ""), String(data.get("password") ?? "")); if (result.ok) router.refresh(); else setError(result.error ?? "Connexion impossible."); }); }}><h2>Se connecter</h2><p>Utilisez le compte remis par votre hôtel.</p><label>Adresse e-mail<input name="email" type="email" autoComplete="email" required /></label><label>Mot de passe<input name="password" type="password" autoComplete="current-password" required /></label>{error && <p className={styles.error} role="alert">{error}</p>}<button className={styles.primary} disabled={pending}>{pending ? "Connexion…" : "Accéder à mon séjour"}</button></form></div></main>;
}
