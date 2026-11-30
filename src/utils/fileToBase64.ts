import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

export interface SelectedAttachment {
  name: string;
  mimeType: string;
  sizeBytes: number;
  base64DataUrl: string;
}

/**
 * Converts a native file URI (from expo-camera, expo-image-picker, or expo-document-picker)
 * or a Web data URL / blob URI into a base64 data URL (`data:<mime>;base64,...`) expected by `postmessage`.
 */
export async function uriToBase64DataUrl(uri: string, mimeType = 'image/jpeg'): Promise<string> {
  if (uri.startsWith('data:')) {
    return uri;
  }

  if (Platform.OS === 'web') {
    const res = await fetch(uri);
    const blob = await res.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  const base64 = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return `data:${mimeType};base64,${base64}`;
}
