/** Shared easing so every entrance on the page decelerates the same way. */
export const ease = [0.22, 1, 0.36, 1] as const;

/** Triggers a little before the element is fully in view, and only once. */
export const viewOnce = { once: true, margin: "0px 0px -12% 0px" } as const;
