/** A cassette is 187 mm by 103. Everything on its face is placed on a drawing of twice that. */
export const FACE = { w: 374, h: 206 } as const;
export const faceHeight = (width: number) => Math.round((width * FACE.h) / FACE.w);
