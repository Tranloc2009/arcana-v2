import { openDB, type DBSchema } from "idb";
import type { Session } from "../engine";
import type { Corpus } from "../corpus";
import { compose } from "../narrative/composer";
import { advance, correct, erase } from "./engine";
import type { History } from "./records";
interface Vault extends DBSchema {
  control: { key: string; value: boolean };
  archive: { key: string; value: History };
}
// A separate, lazy database keeps journal import, private mode and past sessions out of recall.
async function openVault() {
  return openDB<Vault>("arcana-memory", 1, {
    upgrade(d) {
      d.createObjectStore("control");
      d.createObjectStore("archive");
    },
  });
}
export async function enabled() {
  const d = await openVault();
  try {
    return (await d.get("control", "enabled")) === true;
  } finally {
    d.close();
  }
}
export async function consent(on: boolean) {
  const d = await openVault();
  try {
    await d.put("control", on, "enabled");
  } finally {
    d.close();
  }
}
export async function manage(
  op: "list" | "erase" | "clear" | "edit" | "purge",
  id = "",
  text = "",
) {
  const d = await openVault();
  try {
    const t = d.transaction(["control", "archive"], "readwrite");
    const store = t.objectStore("archive");
    if (op === "purge") await t.objectStore("control").clear();
    if (op === "clear" || op === "purge") {
      await store.clear();
      await t.done;
      return [];
    }
    const rows = (await store.get("rows")) || [];
    const updated =
      op === "erase"
        ? erase(rows, id)
        : op === "edit"
          ? correct(rows, id, text)
          : rows;
    if (op !== "list") await store.put(updated, "rows");
    await t.done;
    return updated;
  } finally {
    d.close();
  }
}
export async function readTurn(
  s: Session,
  text: string,
  pack: Corpus | undefined,
  allow: boolean,
) {
  if (!allow || s.daily) return compose(s, text, pack);
  const d = await openVault();
  try {
    // Serialize toggle, corrections, clear and turns across tabs. No delayed snapshot writes.
    const t = d.transaction(["control", "archive"], "readwrite");
    if ((await t.objectStore("control").get("enabled")) !== true) {
      await t.done;
      return compose(s, text, pack);
    }
    const archive = t.objectStore("archive");
    const rows = (await archive.get("rows")) || [];
    const updated = advance(rows, s, text, pack);
    if (updated.rows !== rows) await archive.put(updated.rows, "rows");
    await t.done;
    return updated.result;
  } finally {
    d.close();
  }
}
