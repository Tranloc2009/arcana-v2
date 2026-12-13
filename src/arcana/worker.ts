import { readTurn } from "./memory/store";
import { db } from "./services";
import { Corpus } from "./corpus";
import { schema, interpretSession, analyze } from "./engine";
import { z } from "zod";
const input = z.discriminatedUnion("type", [
  z.object({ type: z.literal("INITIALIZE") }),
  z.object({ type: z.literal("CANCEL") }),
  z.object({ type: z.literal("ANALYZE_QUESTION"), text: z.string() }),
  z.object({
    type: z.enum(["INTERPRET_SPREAD", "PROCESS_FOLLOW_UP"]),
    session: schema,
    text: z.string(),
    allowMemory: z.boolean().default(false),
  }),
]);
let index: Corpus | undefined,
  checksum = "";
onmessage = async (e) => {
  try {
    let m = input.parse(e.data);
    if (m.type === "CANCEL") return close();
    if (m.type === "INITIALIZE") return postMessage({ type: "READY" });
    if (m.type === "ANALYZE_QUESTION")
      return postMessage({ type: "RESULT", value: analyze(m.text) });
    try {
      const storage = await db;
      const tx = storage.transaction(["contentMetadata", "contentPacks"]);
      const meta = await tx.objectStore("contentMetadata").get("external");
      if (!meta) {
        index = undefined;
        checksum = "";
      } else if (checksum !== meta.checksum) {
        const loaded = await tx.objectStore("contentPacks").get("external");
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
        value: result.text,
        used: result.used,
        memoryError: true,
      });
    }
    postMessage({ type: "RESULT", value: result.text, used: result.used });
  } catch {
    postMessage({ type: "ERROR" });
  }
};
