import { useState } from "react";
import { consent, enabled, manage } from "./store";
import { ledger, type History } from "./records";
import { info } from "../engine";
import "./memory.css";
const role: Record<string, string> = {
  person: "Người được nhắc",
  partner: "Người yêu",
  ex: "Người cũ",
  crush: "Crush",
  self: "Bản thân",
};
export function MemoryPanel({
  privateMode,
  busy,
}: {
  privateMode: boolean;
  busy: boolean;
}) {
  const [on, setOn] = useState<boolean>();
  const [list, setList] = useState<History>();
  const [message, status] = useState("");
  const [working, wait] = useState(false);
  const [editing, edit] = useState(""),
    [draft, write] = useState("");
  if (privateMode)
    return <p>Bộ nhớ của Arcana · Tạm ngưng trong phiên riêng tư</p>;
  async function run(action: () => Promise<void>) {
    if (working || privateMode || busy) return;
    wait(true);
    status("");
    try {
      await action();
    } catch {
      status("Không thể truy cập bộ nhớ trên thiết bị. Hãy thử lại.");
    } finally {
      wait(false);
    }
  }
  function exportFile(rows: History) {
    const blob = new Blob(
      [
        JSON.stringify(
          { version: 1, episodes: rows, ...ledger(rows) },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download =
      "Arcana-memory-" + new Date().toISOString().slice(0, 10) + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  const disabled = working || busy;
  return (
    <details
      className="arc-memory"
      onToggle={(e) => {
        if (e.currentTarget.open) {
          setList(undefined);
          run(async () => setOn(await enabled()));
        } else {
          edit("");
          write("");
          setList(undefined);
        }
      }}
    >
      <summary>Bộ nhớ của Arcana</summary>
      <p>
        Chỉ khi bạn bật, Arcana mới ghi nhớ những lượt trò chuyện tiếp theo, gồm
        câu hỏi, lá đã rút, cảm xúc và quyết định bạn chia sẻ. Dữ liệu lưu trên
        trình duyệt này, không mã hóa. Phiên riêng tư và bài hằng ngày không
        dùng bộ nhớ.
      </p>
      {on !== undefined && (
        <button
          type="button"
          className="line"
          role="switch"
          aria-label="Bộ nhớ dài hạn"
          aria-checked={on}
          disabled={disabled}
          onClick={() =>
            run(async () => {
              await consent(!on);
              setOn(!on);
              setList(undefined);
              edit("");
              write("");
              status(
                on
                  ? "Đã tắt. Dữ liệu cũ được giữ để bạn quản lý."
                  : "Đã bật cho các lượt tiếp theo.",
              );
            })
          }
        >
          Bộ nhớ dài hạn <b>{on ? "Đang bật" : "Đang tắt"}</b>
        </button>
      )}
      <p>
        Tắt để ngừng tra cứu và ghi thêm. Xóa ở đây không xóa bản sao trong Nhật
        ký hay tin nhắn đã hiển thị. Bạn có thể xem và xóa dữ liệu đã lưu ngay
        cả khi tắt.
      </p>
      <div className="mem-buttons">
        <button
          disabled={disabled}
          onClick={() => run(async () => setList(await manage("list")))}
        >
          Xem bộ nhớ
        </button>
        <button
          disabled={disabled}
          onClick={() => run(async () => exportFile(await manage("list")))}
        >
          Xuất bộ nhớ
        </button>
        <button
          disabled={disabled}
          onClick={() =>
            run(async () => {
              if (
                confirm(
                  "Xóa vĩnh viễn mọi dữ kiện và lịch sử trong bộ nhớ dài hạn?",
                )
              ) {
                setList(await manage("clear"));
                edit("");
                write("");
                status("Đã xóa toàn bộ bộ nhớ.");
              }
            })
          }
        >
          Xóa toàn bộ bộ nhớ
        </button>
      </div>
      {message && <p aria-live="polite">{message}</p>}
      {list && (
        <div className="memory-list">
          <small>
            {list.length} lượt · {ledger(list).readings.length} phiên
          </small>
          {list
            .slice()
            .reverse()
            .map((r) => (
              <div className="mem-record" key={r.id}>
                <small>
                  {new Date(r.edited ?? r.at).toLocaleString("vi-VN")} ·{" "}
                  {r.topic} · {r.name || role[r.relation]}{" "}
                  {r.pending
                    ? "· Chưa xác định người"
                    : r.link === "confirmed"
                      ? "· Đã xác nhận"
                      : ""}
                </small>
                {editing === r.id ? (
                  <textarea
                    aria-label="Sửa thông tin"
                    value={draft}
                    maxLength={1000}
                    onChange={(e) => write(e.target.value)}
                  />
                ) : (
                  <p>{r.text}</p>
                )}
                {r.facts.map((f) => (
                  <p key={f.slot}>
                    {f.label} ·{" "}
                    {f.state === "superseded"
                      ? "Đã thay đổi"
                      : f.certainty === "confirmed"
                        ? "Đã xác nhận"
                        : "Bạn chia sẻ"}
                  </p>
                ))}
                <small>
                  {r.reading.spread} ·{" "}
                  {r.reading.cards.map((c) => info(c).label).join(", ")}
                </small>
                <div className="mem-buttons">
                  {editing === r.id ? (
                    <>
                      <button
                        disabled={disabled || !draft.trim()}
                        onClick={() =>
                          run(async () => {
                            setList(await manage("edit", r.id, draft));
                            edit("");
                            write("");
                            status("Đã cập nhật.");
                          })
                        }
                      >
                        Lưu thay đổi
                      </button>
                      <button
                        onClick={() => {
                          edit("");
                          write("");
                        }}
                      >
                        Hủy sửa
                      </button>
                    </>
                  ) : (
                    <button
                      disabled={disabled}
                      onClick={() => {
                        edit(r.id);
                        write(r.text);
                      }}
                    >
                      Chỉnh sửa
                    </button>
                  )}
                  <button
                    disabled={disabled}
                    onClick={() =>
                      run(async () => {
                        if (confirm("Xóa lượt này và các dữ kiện của lượt?")) {
                          setList(await manage("erase", r.id));
                          edit("");
                          write("");
                        }
                      })
                    }
                  >
                    Xóa mục
                  </button>
                </div>
              </div>
            ))}
        </div>
      )}
    </details>
  );
}
