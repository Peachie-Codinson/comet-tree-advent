/**
 * A pinch in progress: how far out the camera is pulled, 0 (the day in focus) to 1 (the whole
 * tree), following the fingers. null when no pinch is under way. Read by the camera each frame.
 */
export const gesture = { pinch: null as number | null };
