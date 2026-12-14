import { readTurn } from "./memory/store";
import { openArcanaDb } from "./services";
import { Corpus } from "./corpus";
import { schema, interpretSession, analyze } from "./engine";
import { z } from "zod";

const IDB_TIMEOUT_MS = 1500;

const input = z.discriminatedUnion("type", [
  z.object({ type: z.literal("INITIALIZE"), requestId: z.string().optional() }),
  z.object({ type: z.literal("CANCEL") }),
  z.object({
    type: z.literal("ANALYZE_QUESTION"),
    text: z.string(),
    requestId: z.string().optional(),
  }),
  z.object({
    type: z.enum(["INTERPRET_SPREAD", "PROCESS_FOLLOW_UP"]),
    session: schema,
    text: z.string(),
    allowMemory: z.boolean().default(false),
    requestId: z.string().optional(),
  }),
]);

let index: Corpus | undefined;
let checksum = "";

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error("IDB_TIMEOUT")), ms);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

onmessage = async (e) => {
  const rawReqId =
    e.data && typeof e.data === "object" && typeof e.data.requestId === "string"
      ? e.data.requestId
      : undefined;
  try {
    const m = input.parse(e.data);
    if (m.type === "CANCEL") return close();
    if (m.type === "INITIALIZE") {
      return postMessage({ type: "READY", requestId: m.requestId });
    }
    if (m.type === "ANALYZE_QUESTION") {
      return postMessage({
        type: "RESULT",
        requestId: m.requestId,
        value: analyze(m.text),
      });
    }

    try {
      const storage = await withTimeout(openArcanaDb(), IDB_TIMEOUT_MS);
      const tx = storage.transaction(["contentMetadata", "contentPacks"]);
      const meta = await withTimeout(
        tx.objectStore("contentMetadata").get("external"),
        IDB_TIMEOUT_MS,
      );
      if (!meta) {
        index = undefined;
        checksum = "";
      } else if (checksum !== meta.checksum) {
        const loaded = await withTimeout(
          tx.objectStore("contentPacks").get("external"),
          IDB_TIMEOUT_MS,
        );
        index = loaded ? new Corpus(loaded) : undefined;
        checksum = meta.checksum;
      }
    } catch {
      index = undefined;
      checksum = "";
    }

    let result;
    try {
      result = await readTurn(m.session, m.text, index, m.allowMemory);
    } catch {
      result = interpretSession(m.session, m.text, index);
      return postMessage({
        type: "RESULT",
        requestId: m.requestId,
        value: result.text,
        used: result.used,
        memoryError: true,
      });
    }

    postMessage({
      type: "RESULT",
      requestId: m.requestId,
      value: result.text,
      used: result.used,
    });
  } catch (err) {
    postMessage({
      type: "ERROR",
      requestId: rawReqId,
      message:
        err instanceof Error
          ? err.message
          : "Không thể xử lý yêu cầu Offline trong Web Worker.",
    });
  }
};
