const CHUNK = 0x8000; // a call can take only so many arguments

/** A file, or the body of an answer, as base64: how pictures are sent, and how they are put on the page. */
export async function base64Of(file: Blob | Response): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let letters = "";
  for (let start = 0; start < bytes.length; start += CHUNK)
    letters += String.fromCharCode(...bytes.subarray(start, start + CHUNK));
  return btoa(letters);
}
