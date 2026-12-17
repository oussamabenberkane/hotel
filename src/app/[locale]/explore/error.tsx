"use client";

import styles from "@/components/discovery/discovery.module.css";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return <main className={styles.container}><div className={styles.empty} role="alert"><h1>Aqua Hotel est momentanément indisponible</h1><p>La page n’a pas pu être chargée. Réessayez dans un instant.</p><button type="button" onClick={reset}>Réessayer</button></div></main>;
}
