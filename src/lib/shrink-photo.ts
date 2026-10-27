// Shrinks a photo in the browser to a JPEG data URL of at most `maxChars`,
// trying smaller sizes until it fits, while keeping enough detail to see
// the job. Used by every form that sends photos.
export async function shrinkPhoto(file: File, maxChars: number, largest = 1280): Promise<string> {
  const bitmap = await createImageBitmap(file);
  for (const [side, quality] of [
    [largest, 0.78],
    [Math.min(largest, 1024), 0.72],
    [800, 0.66],
    [640, 0.6],
  ] as const) {
    const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/jpeg", quality);
    if (url.length <= maxChars) return url;
  }
  throw new Error("Photo too large");
}
