import { validatePack } from "./corpus";
import { db } from "./services";
onmessage = async ({ data }) => {
  try {
    if (!(data instanceof Blob) || data.size > 32 * 1024 * 1024)
      throw Error("Vui lòng chọn tệp JSON tối đa 32 MiB.");
    const raw = await data.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw Error("Tệp không phải JSON hợp lệ.");
    }
    const pack = validatePack(parsed);
    const hash = Array.from(
      new Uint8Array(
        await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(JSON.stringify(pack)),
        ),
      ),
    )
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("");
    const meta = {
      version: pack.version,
      checksum: hash,
      count: pack.fragments.length,
    };
    const tx = (await db).transaction(
      ["contentMetadata", "contentPacks"],
      "readwrite",
    );
    await Promise.all([
      tx.objectStore("contentPacks").put(pack, "external"),
      tx.objectStore("contentMetadata").put(meta, "external"),
      tx.done,
    ]);
    postMessage({ ok: true, meta });
  } catch (e) {
    postMessage({
      ok: false,
      message: e instanceof Error ? e.message : "Không thể đọc gói",
    });
  }
};
