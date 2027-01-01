/** Convert a MOV container to MP4 by copying its tracks without re-encoding. */
export async function remuxChatVideo(file: File): Promise<File> {
  try {
    const mb = await import("mediabunny");
    const input = new mb.Input({ source: new mb.BlobSource(file), formats: mb.ALL_FORMATS });
    try {
      const video = await input.getPrimaryVideoTrack();
      const audio = await input.getPrimaryAudioTrack();
      if (!video) return file;
      const target = new mb.BufferTarget();
      const output = new mb.Output({
        format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }),
        target,
      });
      const conversion = await mb.Conversion.init({
        input,
        output,
        tracks: "primary",
        copy: { mode: "forced" },
        showWarnings: false,
      });
      if (
        !conversion.isValid ||
        !conversion.utilizedTracks.includes(video) ||
        (audio && !conversion.utilizedTracks.includes(audio))
      )
        return file;
      await conversion.execute();
      if (!target.buffer?.byteLength) return file;
      return new File([target.buffer], file.name.replace(/\.[^.]+$/, "") + ".mp4", {
        type: "video/mp4",
      });
    } finally {
      input.dispose();
    }
  } catch {
    return file;
  }
}
