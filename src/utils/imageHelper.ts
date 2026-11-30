export interface CompressedImageResult {
  base64: string;
  mimeType: 'image/jpeg';
  dataUrl: string;
}

export async function compressImageToJpeg(
  source: File | Blob | string,
  maxDimension = 960,
  quality = 0.78
): Promise<CompressedImageResult> {
  const dataUrl =
    typeof source === 'string' ? source : await readBlobAsDataUrl(source);

  const img = await loadImage(dataUrl);
  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Não foi possível processar a imagem no navegador.');
  }
  ctx.drawImage(img, 0, 0, width, height);

  const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
  const base64 = compressedDataUrl.split(',')[1] ?? '';
  if (!base64) {
    throw new Error('Falha ao codificar imagem JPEG.');
  }

  return {
    base64,
    mimeType: 'image/jpeg',
    dataUrl: compressedDataUrl,
  };
}

export async function urlToCompressedJpeg(url: string): Promise<CompressedImageResult> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Não foi possível carregar a imagem selecionada.');
  }
  const blob = await response.blob();
  return compressImageToJpeg(blob);
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Erro ao ler ficheiro de imagem.'));
      }
    };
    reader.onerror = () => reject(new Error('Erro ao ler ficheiro de imagem.'));
    reader.readAsDataURL(blob);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Imagem inválida ou corrompida.'));
    img.src = src;
  });
}
