import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import type { Photo } from "./models";

async function processPhoto(uri: string, position: number): Promise<Photo> {
  const context = ImageManipulator.manipulate(uri);
  context.resize({ width: 1200 });
  const rendered = await context.renderAsync();
  const image = await rendered.saveAsync({
    format: SaveFormat.JPEG,
    compress: 0.76,
    base64: true,
  });
  if (!image.base64 || image.base64.length * 0.75 > 5 * 1024 * 1024)
    throw new Error("photoLarge");
  return {
    name: `photo-${Date.now()}-${position}.jpg`,
    type: "image/jpeg",
    data: image.base64,
    uri: image.uri,
    tempId: `${Date.now()}-${position}-${Math.random().toString(36).slice(2)}`,
  };
}

export async function pickPhotos(remaining?: number): Promise<Photo[]> {
  if (remaining !== undefined && remaining < 1) return [];
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 0.85,
    allowsMultipleSelection: true,
    orderedSelection: true,
    ...(remaining === undefined ? {} : { selectionLimit: remaining }),
  });
  if (result.canceled) return [];
  const assets = result.assets.slice(0, remaining ?? result.assets.length);
  const photos = new Array<Photo>(assets.length);
  let nextIndex = 0;
  const worker = async () => {
    while (nextIndex < assets.length) {
      const index = nextIndex++;
      photos[index] = await processPhoto(assets[index].uri, index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(2, assets.length) }, () => worker()));
  return photos;
}

export async function takePhoto(): Promise<Photo | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) throw new Error("cameraPermission");
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ["images"],
    quality: 0.85,
    cameraType: ImagePicker.CameraType.back,
  });
  if (result.canceled) return null;
  return processPhoto(result.assets[0].uri, 0);
}

export async function pickPhoto(): Promise<Photo | null> {
  return (await pickPhotos(1))[0] ?? null;
}
