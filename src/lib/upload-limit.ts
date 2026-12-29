/**
 * The most one upload can be: the API's host refuses any request over 4.5 MB, so every
 * upload stays under it. The server checks the same limit.
 */
export const UPLOAD_MAX_BYTES = 4 * 1024 * 1024
export const UPLOAD_MAX_LABEL = '4 MB'

/** True when the file is over the limit. */
export function tooBig(file: File): boolean {
  return file.size > UPLOAD_MAX_BYTES
}
