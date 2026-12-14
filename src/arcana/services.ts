import { openDB } from "idb";
import { schema, sessionPlan, type Session } from "./engine";
const stores = [
  "sessions",
  "sessionContexts",
  "messages",
  "dailyReadings",
  "journalEntries",
  "preferences",
  "contentPacks",
  "contentMetadata",
];
let dbPromise: ReturnType<typeof openDB> | null = null;

export function openArcanaDb() {
  if (!dbPromise) {
    dbPromise = openDB("arcana", 2, {
      upgrade(database) {
        for (const s of stores) {
          if (!database.objectStoreNames.contains(s)) database.createObjectStore(s);
        }
      },
    });
    // Prevent unhandled rejection during module init in private/restricted IndexedDB contexts
    dbPromise.catch(() => {
      dbPromise = null;
    });
  }
  return dbPromise;
}

export const db = openArcanaDb();
let privateSession = false;
export function setPrivateSession(value: boolean) {
  privateSession = value;
}
export async function save(s: Session, del = false) {
  if (privateSession) throw Error("Phiên riêng tư");
  const storage = await db;
  if (privateSession) throw Error("Phiên riêng tư");
  schema.parse(s);
  const plan = del ? undefined : sessionPlan(s);
  const data: Record<string, unknown> = {
    sessions: s,
    sessionContexts: {
      turns: plan?.turns,
      memory: plan?.memory,
      people: plan?.relationships,
      unanswered: plan?.unanswered,
      unknowns: plan?.unknowns,
      drawn: s.picked,
      events: plan?.events,
      topic: s.topic,
      roles: s.roles,
      used: s.used,
    },
    messages: s.messages,
    journalEntries: s.note,
  };
  if (s.daily) data.dailyReadings = s.id;
  // Queue every write before yielding. Navigation can otherwise cancel the
  // transaction between the first request and the final journal entry.
  const t = storage.transaction(Object.keys(data), "readwrite");
  const writes = Object.entries(data).map(([store, value]) => {
    const os = t.objectStore(store);
    return del ? os.delete(s.id) : os.put(value, s.id);
  });
  t.commit?.();
  await Promise.all([...writes, t.done]);
}
export async function clearAll() {
  let t = (await db).transaction(stores, "readwrite");
  for (const s of stores) await t.objectStore(s).clear();
  await t.done;
}
export const date = () => new Date().toLocaleDateString("sv-SE");
let ctx: AudioContext | undefined,
  noise: AudioBuffer,
  levels: GainNode[] = [];
export function audio(v: number[]) {
  if (!ctx) {
    ctx = new AudioContext();
    noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    let a = noise.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    for (let hz of [180, 620, 3200]) {
      let s = ctx.createBufferSource(),
        f = ctx.createBiquadFilter(),
        g = ctx.createGain();
      s.buffer = noise;
      s.loop = true;
      f.type = "bandpass";
      f.frequency.value = hz;
      s.connect(f).connect(g).connect(ctx.destination);
      s.start(0, Math.random() * 3);
      levels.push(g);
      let l = ctx.createOscillator(),
        m = ctx.createGain();
      l.frequency.value = hz === 620 ? 5 : 0.12;
      m.gain.value = hz * 0.45;
      l.connect(m).connect(f.frequency);
      l.start();
    }
  }
  ctx.resume();
  levels.forEach((g, i) =>
    g.gain.setTargetAtTime(v[i] / 550, ctx!.currentTime, 0.04),
  );
}
export function paper(vol: number, n = 1) {
  if (!ctx) return;
  for (let j = 0; j < n; j++) {
    let s = ctx.createBufferSource(),
      g = ctx.createGain(),
      f = ctx.createBiquadFilter(),
      t = ctx.currentTime + j * 0.052;
    s.buffer = noise;
    f.type = "bandpass";
    f.frequency.value = 1200 + Math.random() * 1800;
    s.connect(f).connect(g).connect(ctx.destination);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol * 0.003, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    s.start(t, Math.random());
    s.stop(t + 0.2);
  }
}
export function download(href: string, name: string) {
  let el = document.createElement("a");
  el.href = href;
  el.download = name;
  el.click();
}
export async function share(s: Session, h: number) {
  let c = document.createElement("canvas");
  c.width = 1080;
  c.height = h;
  let g = c.getContext("2d")!;
  async function load(url: string) {
    let i = new Image();
    i.src = url;
    await i.decode();
    return i;
  }
  let bg = await load("/room.webp");
  g.drawImage(bg, 540 - h * 0.89, 0, h * 1.78, h);
  g.fillStyle = "#10091cad";
  g.fillRect(0, 0, 1080, h);
  g.fillStyle = "#f2d59c";
  g.textAlign = "center";
  g.font = "60px Georgia";
  g.fillText("✧  THE ARCANA  ✧", 540, 148);
  let n = s.picked.length,
    m = Math.min(5, n),
    rows = Math.ceil(n / m),
    w = Math.min(900 / m, (h - 430) / rows / 1.86);
  for (let [i, d] of s.picked.entries()) {
    let img = await load("/cards/" + d.id + ".webp");
    g.save();
    g.translate(
      540 +
        ((i % m) - (Math.min(m, n - Math.floor(i / m) * m) - 1) / 2) * w * 1.1,
      h / 2 + (Math.floor(i / m) - (rows - 1) / 2) * w * 1.86,
    );
    if (d.rev) g.rotate(Math.PI);
    g.drawImage(img, -w / 2, -w * 0.9, w, w * 1.8);
    g.restore();
  }
  g.font = "42px Georgia";
  g.fillText(s.spread + "   ·   " + s.date, 540, h - 102);
  return c.toDataURL();
}
