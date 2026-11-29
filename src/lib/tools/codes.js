// qrcode is the global from the qrcode-generator CDN script.
export function qrSvg(text, qrcode, { level = 'M', cellSize = 8 } = {}) {
  if (!text) throw new Error('Enter some text to encode');
  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
  const code = qrcode(0, level);
  code.addData(text);
  try {
    code.make();
  } catch {
    throw new Error('Too much text for one QR code');
  }
  return code.createSvgTag({ cellSize, margin: cellSize * 4, scalable: true });
}
