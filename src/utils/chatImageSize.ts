/** Fit the complete image into the chat column without cropping or a fixed square frame. */
export function fitChatImage(width: number, height: number, availableWidth: number) {
  if (![width, height, availableWidth].every(value => Number.isFinite(value) && value > 0)) {
    throw new Error('Ungültige Bildabmessungen');
  }
  const scale = Math.min(1, Math.min(270, availableWidth) / width, 420 / height);
  return { width: width * scale, height: height * scale };
}
