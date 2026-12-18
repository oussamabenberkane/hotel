/** Gallery images. TODO: add `src` paths under /public/images/gallery when photos arrive. */
export type GalleryItem = {
  id: string;
  label: string;
  /** Alt text for real photos. */
  alt: string;
  src?: string;
  /** Width / height ratio. Fixed per item so layout never shifts. */
  ratio: "4/5" | "1/1" | "4/3" | "3/4";
};

export const gallery: GalleryItem[] = [
  {
    id: "facade",
    src: "/images/gallery/facade.webp",
    label: "Façade de l’hôtel",
    alt: "Façade de l’hôtel",
    ratio: "4/5",
  },
  {
    id: "piscine",
    src: "/images/gallery/piscine.webp",
    label: "Piscine à courant",
    alt: "Piscine à courant du parc",
    ratio: "4/3",
  },
  {
    id: "toboggans",
    src: "/images/gallery/toboggans.webp",
    label: "Toboggans",
    alt: "Toboggans du parc aquatique",
    ratio: "1/1",
  },
  {
    id: "chambre",
    src: "/images/gallery/chambre.webp",
    label: "Chambre Vue mer",
    alt: "Chambre avec vue sur la mer",
    ratio: "4/3",
  },
  {
    id: "terrasse",
    src: "/images/gallery/terrasse.webp",
    label: "Terrasse du restaurant",
    alt: "Terrasse du restaurant",
    ratio: "3/4",
  },
  {
    id: "baie",
    src: "/images/gallery/baie.webp",
    label: "La baie de Melbou",
    alt: "La baie de Melbou au coucher du soleil",
    ratio: "4/3",
  },
  {
    id: "spa",
    src: "/images/gallery/spa.webp",
    label: "Hammam",
    alt: "Espace hammam du spa",
    ratio: "1/1",
  },
  {
    id: "enfants",
    src: "/images/gallery/enfants.webp",
    label: "Bassin enfants",
    alt: "Bassin pour enfants",
    ratio: "4/5",
  },
];

export const gallerySection = {
  title: "L’hôtel en images",
  intro: "Touchez une photo pour l’agrandir.",
  open: (label: string) => `Agrandir : ${label}`,
  dialogLabel: "Galerie photo",
  close: "Fermer",
  previous: "Photo précédente",
  next: "Photo suivante",
  counter: (i: number, n: number) => `Photo ${i} sur ${n}`,
} as const;
