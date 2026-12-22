import { Unzip, UnzipInflate } from "fflate";

// Stream a plain file or inflate a single matching entry. Never unpack other health files or GPS routes.
export async function readExport(
  file,
  { entryName, maxExpanded, badFile, tooLarge, onText, progress },
) {
  const zipped = /\.zip$/i.test(file.name);
  if (file.size > (zipped ? 2 * 1024 ** 3 : maxExpanded)) throw Error(tooLarge);
  let found = false,
    complete = false,
    total = 0;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  function consume(bytes, final) {
    total += bytes.byteLength;
    if (total > maxExpanded) throw Error(tooLarge);
    onText(decoder.decode(bytes, { stream: !final }), final);
    if (final) {
      complete = true;
    }
  }
  const zip = zipped
    ? new Unzip((entry) => {
        if (!entryName.test(entry.name) || found) return;
        if (entry.originalSize > maxExpanded) throw Error(tooLarge);
        found = true;
        entry.ondata = (error, chunk, final) => {
          if (error) throw error;
          consume(chunk, final);
        };
        entry.start();
      })
    : null;
  zip?.register(UnzipInflate);
  let last = -1;
  try {
    // Keep compressed input chunks small even for very large iPhone exports.
    const block = zipped ? 65536 : 524288;
    for (let pos = 0; !complete && pos < file.size; pos += block) {
      const bytes = new Uint8Array(
        await file.slice(pos, pos + block).arrayBuffer(),
      );
      const final = pos + block >= file.size;
      if (zip) zip.push(bytes, final);
      else consume(bytes, final);
      const percent = Math.floor((100 * (pos + bytes.length)) / file.size);
      if (percent !== last) {
        last = percent;
        progress(percent);
      }
    }
  } catch (e) {
    throw Error(e.message === tooLarge ? tooLarge : badFile);
  }
  if (!complete) throw Error(badFile);
}
