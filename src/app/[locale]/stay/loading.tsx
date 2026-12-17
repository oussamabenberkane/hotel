import styles from "@/components/guest/guest.module.css";
export default function Loading() { return <main className={styles.shell}><div className={styles.empty} role="status">Chargement de votre séjour…</div></main>; }
