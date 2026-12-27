import { newId } from '@shared/id'
import type { Attachment, AttachmentKind, UploadRequest } from '@shared/types'

export const FILE_ACCEPT =
  'image/png,image/jpeg,image/webp,image/gif,.pdf,.doc,.docx,.ppt,.pptx,.txt,.md,.markdown,.csv,.tsv,.json,.jsonl,.yaml,.yml,.xml,.html,.css,.js,.ts,.tsx,.jsx,.py,.java,.c,.cpp,.h,.go,.rs,.rb,.php,.sh,.sql,.log,.ini,.toml,.xlsx,.xls,.epub,.mobi'

export const MAX_ATTACHMENTS = 6

const IMAGE_MIME = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
const LAYOUT_EXTS = new Set(['pdf', 'doc', 'docx', 'ppt', 'pptx'])
const DATA_EXTS = new Set([
  'txt', 'md', 'markdown', 'csv', 'tsv', 'json', 'jsonl', 'yaml', 'yml', 'xml', 'html', 'htm', 'css', 'js', 'mjs',
  'cjs', 'ts', 'tsx', 'jsx', 'py', 'java', 'c', 'cpp', 'h', 'hpp', 'go', 'rs', 'rb', 'php', 'sh', 'bash', 'sql',
  'log', 'ini', 'toml', 'xlsx', 'xls', 'epub', 'mobi'
])

const MB = 1024 * 1024

export interface PreparedUpload {
  id: string
  kind: AttachmentKind
  name: string
  mimeType: string
  size: number
  previewUrl?: string
  request: UploadRequest
}

function extensionOf(name: string): string {
  const index = name.lastIndexOf('.')
  return index >= 0 ? name.slice(index + 1).toLowerCase() : ''
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('读取图片失败'))
    reader.readAsDataURL(blob)
  })
}

async function compressImage(file: File): Promise<{ bytes: Uint8Array; mimeType: string; previewUrl: string }> {
  if (file.type === 'image/gif') {
    const bytes = new Uint8Array(await file.arrayBuffer())
    return { bytes, mimeType: file.type, previewUrl: await blobToDataUrl(file) }
  }
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('无法解析这张图片，请更换为 PNG、JPEG、WebP 或 GIF。')
  }
  const maxEdge = 1600
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) {
    bitmap.close()
    throw new Error('当前环境无法处理图片。')
  }
  context.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  const keepAlpha = file.type === 'image/png' || file.type === 'image/webp'
  const mimeType = keepAlpha ? 'image/webp' : 'image/jpeg'
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => (result ? resolve(result) : reject(new Error('图片压缩失败'))),
      mimeType,
      keepAlpha ? 0.9 : 0.86
    )
  })
  return {
    bytes: new Uint8Array(await blob.arrayBuffer()),
    mimeType,
    previewUrl: await blobToDataUrl(blob)
  }
}

export async function prepareFile(file: File): Promise<PreparedUpload> {
  const ext = extensionOf(file.name)
  const isImage = IMAGE_MIME.has(file.type) || ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext)
  const id = newId('att')
  if (isImage) {
    if (file.size > 32 * MB) {
      throw new Error(`图片「${file.name}」超过 32 MB 上限。`)
    }
    const prepared = await compressImage(file)
    return {
      id,
      kind: 'image',
      name: file.name || `image.${prepared.mimeType === 'image/webp' ? 'webp' : 'jpg'}`,
      mimeType: prepared.mimeType,
      size: prepared.bytes.byteLength,
      previewUrl: prepared.previewUrl,
      request: {
        name: file.name || 'image',
        mimeType: prepared.mimeType,
        kind: 'image',
        purpose: null,
        data: prepared.bytes
      }
    }
  }

  let purpose: UploadRequest['purpose']
  let limit: number
  if (LAYOUT_EXTS.has(ext)) {
    purpose = 'text_recognition'
    limit = 100 * MB
  } else if (DATA_EXTS.has(ext)) {
    purpose = 'user_data'
    limit = 32 * MB
  } else {
    throw new Error(`暂不支持「${file.name}」的文件类型。支持图片、PDF、Word、PPT、文本、代码、表格与 EPUB。`)
  }
  if (file.size > limit) {
    throw new Error(`文件「${file.name}」超过 ${Math.round(limit / MB)} MB 上限。`)
  }
  if (file.size === 0) {
    throw new Error(`文件「${file.name}」是空的。`)
  }
  const bytes = new Uint8Array(await file.arrayBuffer())
  return {
    id,
    kind: 'document',
    name: file.name,
    mimeType: file.type || 'application/octet-stream',
    size: file.size,
    request: {
      name: file.name,
      mimeType: file.type || 'application/octet-stream',
      kind: 'document',
      purpose,
      data: bytes
    }
  }
}

export function toStoredAttachment(attachment: Attachment): Attachment {
  return {
    id: attachment.id,
    kind: attachment.kind,
    name: attachment.name,
    mimeType: attachment.mimeType,
    size: attachment.size,
    fileId: attachment.fileId,
    previewUrl: attachment.previewUrl,
    status: attachment.status
  }
}

export function attachmentLabel(attachment: Attachment): string {
  if (attachment.kind === 'image') return '图片'
  const ext = extensionOf(attachment.name)
  return ext ? ext.toUpperCase() : '文档'
}
