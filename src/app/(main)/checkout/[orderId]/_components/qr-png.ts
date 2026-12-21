

// Render the QR (PNG from Stripe) onto a white canvas and export a PNG,
// since banking apps can only read QR codes from gallery images.
export async function qrToPng(src: string): Promise<Blob> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const size = 1024;
  const pad = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, pad, pad, size - pad * 2, size - pad * 2);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png")
  );
}
