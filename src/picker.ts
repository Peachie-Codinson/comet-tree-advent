/** The 3D scene registers how to find the ornament under a point in CSS pixels. Null until it is up. */
export const picker: { at: ((x: number, y: number) => number | null) | null } = { at: null };
