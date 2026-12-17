import type { HotelSummary } from "@/lib/discovery/contracts";
import styles from "./discovery.module.css";

export function HotelArt({ category, large = false }: { category: HotelSummary["category"]; large?: boolean }) {
  return <div className={`${styles.art} ${styles[category]} ${large ? styles.artLarge : ""}`} role="img" aria-label="Illustration architecturale de démonstration, aucune photo de l’hôtel">
    <span className={styles.artSun}/><span className={styles.artHalo}/><span className={styles.artBuilding}><i/><i/><i/><i/><i/><i/></span><span className={styles.artGround}/>
    <span className={styles.artCaption}>Illustration de démonstration</span>
  </div>;
}
