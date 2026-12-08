/**
 * Profile photo rules and processing (D-028). Everything runs in the browser: the file is checked,
 * center-cropped to a square, resized and turned into a small data URL. Nothing is uploaded.
 */
import { fileExtension, formatBytes } from './materialFiles'

export const AVATAR_MAX_MB = 5
export const AVATAR_MAX_BYTES = AVATAR_MAX_MB * 1024 * 1024
/** Side of the stored square photo, in pixels (sharp at 80px on 3× screens). */
export const AVATAR_SIZE_PX = 256

const AVATAR_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp']

/** For the file input's `accept` (the picker hint; the real checks are below). */
export const AVATAR_ACCEPT = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp'

export const AVATAR_HINT = `JPG, PNG or WebP, up to ${AVATAR_MAX_MB} MB. Cropped to a square.`

/** Checks name and size. Returns an error message for the student, or null if acceptable. */
export function checkAvatarFile(file: Pick<File, 'name' | 'size'>): string | null {
  const extension = fileExtension(file.name)
  if (!AVATAR_EXTENSIONS.includes(extension)) {
    const what = extension ? `.${extension} files` : 'Files without an extension'
    return `${what} can’t be used as a photo. Choose a JPG, PNG or WebP image.`
  }
  if (file.size === 0) return 'This file is empty. Choose another image.'
  if (file.size > AVATAR_MAX_BYTES) {
    return `This image is ${formatBytes(file.size)}. Photos can be up to ${AVATAR_MAX_MB} MB.`
  }
  return null
}

/**
 * Checks the first bytes against the extension, so a renamed file isn't accepted:
 * JPEG starts with FF D8 FF, PNG with 89 "PNG", WebP with "RIFF" … "WEBP" (bytes 8–11).
 */
export function hasImageSignature(header: Uint8Array, fileName: string): boolean {
  const startsWith = (bytes: number[], offset = 0) => bytes.every((byte, index) => header[offset + index] === byte)
  switch (fileExtension(fileName)) {
    case 'jpg':
    case 'jpeg':
      return startsWith([0xff, 0xd8, 0xff])
    case 'png':
      return startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    case 'webp':
      return startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8)
    default:
      return false
  }
}

/** Reads the first bytes of a file (enough for `hasImageSignature`). */
export async function readFileHeader(file: Blob, length = 12): Promise<Uint8Array> {
  return new Uint8Array(await file.slice(0, length).arrayBuffer())
}

async function loadImage(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * Center-crops the image to a square, resizes it to `size`×`size` and returns a data URL:
 * WebP when the browser can encode it, otherwise JPEG (some Safari versions silently return PNG
 * for WebP, so the result is checked rather than assumed). Throws if the image can't be decoded.
 */
export async function cropToSquareDataUrl(file: Blob, size = AVATAR_SIZE_PX): Promise<string> {
  const image = await loadImage(file)
  const side = Math.min(image.naturalWidth, image.naturalHeight)
  if (!side) throw new Error('Image has no size')
  const sx = (image.naturalWidth - side) / 2
  const sy = (image.naturalHeight - side) / 2

  const render = (background?: string) => {
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas is not available')
    if (background) {
      context.fillStyle = background
      context.fillRect(0, 0, size, size)
    }
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, sx, sy, side, side, 0, 0, size, size)
    return canvas
  }

  const webp = render().toDataURL('image/webp', 0.85)
  if (webp.startsWith('data:image/webp')) return webp
  // JPEG has no transparency: put transparent PNGs on white instead of black
  return render('#ffffff').toDataURL('image/jpeg', 0.85)
}
