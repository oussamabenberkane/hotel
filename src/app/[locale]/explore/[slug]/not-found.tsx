import Link from "next/link";
import styles from "@/components/discovery/discovery.module.css";

export default function HotelNotFound() {
  return <main className={styles.container}><div className={styles.empty}><h1>Cette page est introuvable</h1><p>Retrouvez Aqua Hotel depuis la page de découverte.</p><Link href="/fr/explore">Découvrir Aqua Hotel</Link></div></main>;
}
