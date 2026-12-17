import { Image } from 'react-native';
import type { DocumentPickerAsset } from 'expo-document-picker';
import { prepareCameraPhoto } from './prepareCameraPhoto';
import { uriToBase64DataUrl, type SelectedAttachment } from './fileToBase64';

/** Prepare images from the native Files picker with the same pipeline as Gallery.
 * PDFs retain their original bytes; image preview and upload use the re-encoded PNG. */
export async function prepareNativeDocument(asset: DocumentPickerAsset): Promise<{ attachment: SelectedAttachment; localUri: string }> {
  const mime = asset.mimeType?.toLowerCase() ?? '';
  const imageExtension = /\.(jpe?g|png|heic|heif|webp|gif|bmp|tiff?)$/i.test(asset.name);
  const isImage = mime.startsWith('image/') || ((!mime || mime === 'application/octet-stream') && imageExtension);
  if (isImage) {
    const { width, height } = await Image.getSize(asset.uri);
    const preserveTransparency = mime === 'image/png' || /\.png$/i.test(asset.name);
    const png = await prepareCameraPhoto(asset.uri, width, height, preserveTransparency);
    return {
      localUri: png.uri,
      attachment: {
        name: `${asset.name.replace(/\.[^.]+$/, '') || 'Bild'}.png`,
        mimeType: 'image/png',
        sizeBytes: png.sizeBytes,
        base64DataUrl: png.base64DataUrl,
      },
    };
  }
  const documentMime = /\.pdf$/i.test(asset.name) ? 'application/pdf' : mime || 'application/pdf';
  const dataUrl = await uriToBase64DataUrl(asset.uri, documentMime);
  const base64 = dataUrl.split(',')[1] ?? '';
  const sizeBytes = asset.size ?? (base64.length * 3 / 4 - (base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0));
  return {
    localUri: asset.uri,
    attachment: { name: asset.name, mimeType: documentMime, sizeBytes, base64DataUrl: dataUrl },
  };
}
