import type { Language } from './journal';

// Expo Go can reject URI-backed FormData parts. Pass fetch a complete binary body.
export class ReadingUpload {
  readonly contentType: string;
  readonly body: ArrayBuffer;

  constructor(language: Language, files: Uint8Array[], audio: boolean, boundary: string) {
    this.contentType = 'multipart/form-data; boundary=' + boundary;
    const encoder = new TextEncoder();
    const parts: Uint8Array[] = [
      encoder.encode(`--${boundary}\r\nContent-Disposition: form-data; name="language"\r\n\r\n${language}\r\n`),
    ];
    files.forEach((bytes, index) => {
      const name = audio ? 'voice.m4a' : `page-${index}.jpg`;
      const type = audio ? 'audio/mp4' : 'image/jpeg';
      parts.push(
        encoder.encode(
          `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: ${type}\r\n\r\n`,
        ),
        bytes,
        encoder.encode('\r\n'),
      );
    });
    parts.push(encoder.encode(`--${boundary}--\r\n`));
    const buffer = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
    let offset = 0;
    for (const part of parts) {
      buffer.set(part, offset);
      offset += part.length;
    }
    this.body = buffer.buffer;
  }
}
