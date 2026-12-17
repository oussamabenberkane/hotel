import styles from "@/components/discovery/discovery.module.css";

export default function Loading() {
  return <main className={styles.container} aria-busy="true" aria-label="Chargement d’Aqua Hotel"><div className={styles.loadingIntro}/><div className={styles.loadingGrid}><div className={styles.loadingCard}/></div><p>Chargement d’Aqua Hotel…</p></main>;
}
