// Photos for a request (or a business's page): taken with the camera or
// chosen from the gallery, then shrunk to a JPEG data URL small enough to
// send, like the website's request form (src/app/request/request-wizard.tsx).
import { Platform } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

export const MAX_PHOTOS = 6;
// The most a photo may be once encoded. The database allows 400,000
// characters; the website keeps the same margin under it.
const MAX_PHOTO_CHARS = 380_000;
// Longest side and JPEG quality to try, until the photo is small enough.
const SIZES = [
  [1600, 0.7],
  [1280, 0.65],
  [1024, 0.6],
  [800, 0.55],
  [640, 0.5],
] as const;

export const PHOTO_ERROR = "We couldn't read that photo. Try a JPG or PNG.";

type Picked = { uri: string; width: number; height: number };

// How big a photo may be: its encoded length and its longest side.
export type PhotoLimits = { maxChars?: number; largest?: number };

// Shrinks one photo to a JPEG data URL under the limit.
async function toPhoto({ uri, width, height }: Picked, { maxChars = MAX_PHOTO_CHARS, largest = SIZES[0][0] }: PhotoLimits): Promise<string> {
  if (!width || !height) {
    // Some galleries don't say how big a photo is.
    const probe = await ImageManipulator.manipulate(uri).renderAsync();
    width = probe.width;
    height = probe.height;
  }
  for (const [most, quality] of SIZES) {
    const side = Math.min(most, largest);
    const context = ImageManipulator.manipulate(uri);
    if (Math.max(width, height) > side) context.resize(width >= height ? { width: side } : { height: side });
    const image = await context.renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: quality, base64: true });
    const url = saved.base64 ? `data:image/jpeg;base64,${saved.base64}` : saved.uri;
    if (url.startsWith("data:image/jpeg;base64,") && url.length <= maxChars) return url;
  }
  throw new Error("Photo too large");
}

export type AddedPhotos = { photos: string[]; error?: string };

// Opens the camera or the gallery and returns up to `room` shrunk photos,
// with a message when some couldn't be used. Nothing when they cancel.
export async function addPhotos(source: "camera" | "library", room: number, limits: PhotoLimits = {}): Promise<AddedPhotos> {
  if (room <= 0) return { photos: [] };
  let result: ImagePicker.ImagePickerResult;
  try {
    if (source === "camera") {
      if (Platform.OS !== "web") {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          return { photos: [], error: "Camera access is blocked. Allow it in your phone's settings, or choose photos from your gallery." };
        }
      }
      result = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 1 });
    } else {
      result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: room > 1,
        selectionLimit: room,
        orderedSelection: true,
        quality: 1,
      });
    }
  } catch {
    return { photos: [], error: source === "camera" ? "We couldn't open the camera. Choose photos from your gallery instead." : PHOTO_ERROR };
  }
  if (result.canceled) return { photos: [] };

  const photos: string[] = [];
  let failed = 0;
  // One at a time, so big photos don't all sit in memory together.
  for (const asset of result.assets.slice(0, room)) {
    try {
      photos.push(await toPhoto(asset, limits));
    } catch {
      failed++;
    }
  }
  return { photos, error: failed ? PHOTO_ERROR : undefined };
}
