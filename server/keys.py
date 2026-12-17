"""Only local users enter API keys, outside of the browser and Git."""
import ctypes as ct
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PRIVATE = ROOT / ".local" / "ai"
OPENAI = "gpt-6-luna"
GEMINI = "gemini-3.1-flash-lite"
VARIABLE = {OPENAI: "OPENAI_API_KEY", GEMINI: "GEMINI_API_KEY"}


class Blob(ct.Structure):
    _fields_ = [("size", ct.c_uint32), ("data", ct.c_void_p)]


def _windows_protect(data: bytes, encrypt: bool) -> bytes:
    # DPAPI, current Windows user only. UI forbidden even on decryption error.
    if os.name != "nt":
        raise OSError("Set environment variables on this operating system.")
    source = ct.create_string_buffer(data)
    incoming, result = Blob(len(data), ct.addressof(source)), Blob()
    crypt = ct.WinDLL("crypt32", use_last_error=True)
    local_free = ct.WinDLL("kernel32").LocalFree
    local_free.argtypes = [ct.c_void_p]
    local_free.restype = ct.c_void_p
    operation = crypt.CryptProtectData if encrypt else crypt.CryptUnprotectData
    if not operation(ct.byref(incoming), None, None, None, None, 1, ct.byref(result)):
        raise ct.WinError(ct.get_last_error())
    try:
        return ct.string_at(result.data, result.size)
    finally:
        ct.memset(result.data, 0, result.size)
        local_free(result.data)


def secret_file(model):
    return PRIVATE / (VARIABLE[model] + ".dpapi")


def read_key(model):
    if value := os.getenv(VARIABLE[model], "").strip():
        return value
    try:
        return _windows_protect(secret_file(model).read_bytes(), False).decode()
    except (OSError, UnicodeError):
        return ""


def store_key(model, value):
    PRIVATE.mkdir(parents=True, exist_ok=True)
    path = secret_file(model)
    tmp = path.with_suffix(".tmp.dpapi")
    tmp.write_bytes(_windows_protect(value.encode(), True))
    if _windows_protect(tmp.read_bytes(), False) != value.encode():
        raise OSError("Could not verify protected key")
    tmp.replace(path)


def configure():
    import tkinter as tk
    from tkinter import messagebox
    import webbrowser
    root = tk.Tk()
    root.title("UI PICK  ·  AI 연결")
    root.configure(bg="white")
    root.resizable(False, False)
    root.option_add("*Font", "{Malgun Gothic} 10")
    body = tk.Frame(root, bg="white", padx=26, pady=22)
    body.pack()

    def label(text, large=False):
        tk.Label(body, text=text, bg="white", justify="left",
                 font=("Malgun Gothic", 15 if large else 10, "bold" if large else "normal"),
                 fg="#142045" if large else "#47546b").pack(anchor="w", pady=4)

    label("UI PICK   /   AI 연결 준비", True)
    label("각 사이트에서 발급한 API 키를 여기에만 붙여넣으세요.\n키는 현재 Windows 계정으로 암호화해 이 PC에 보관합니다.")
    inputs = {}
    for model, title, url in [
        (OPENAI, "OpenAI  ·  GPT-6 Luna", "https://platform.openai.com/api-keys"),
        (GEMINI, "Google AI Studio  ·  무료 등급 프로젝트", "https://aistudio.google.com/apikey"),
    ]:
        row = tk.Frame(body, bg="white")
        row.pack(fill="x", pady=(13, 4))
        tk.Label(row, bg="white", text=title+("  ✓ 등록됨" if read_key(model) else ""), fg="#192845").pack(side="left")
        tk.Button(row, text="키 발급 페이지 ↗", command=lambda link=url: webbrowser.open(link),
                  fg="#285aff", bg="white", cursor="hand2", relief="flat").pack(side="right")
        inputs[model] = tk.Entry(body, width=57, show="●", exportselection=False, relief="solid", borderwidth=1)
        inputs[model].pack(fill="x", ipady=7)
    label("빈칸은 기존 설정을 유지합니다. 여기서는 결제하거나 API를 호출하지 않아요.")
    label("비교 실험은 공개 가능한 가상 요청 15개씩만 두 서비스로 전송합니다.")
    status = tk.StringVar()
    tk.Label(body, textvariable=status, bg="white", fg="#b33229").pack(anchor="w", pady=3)
    def save():
        for model, field in inputs.items():
            value = field.get().strip()
            if not value:
                continue
            if len(value) < 20 or not value.isascii() or not value.isprintable() or " " in value or (model == OPENAI and not value.startswith("sk-")):
                status.set(("OpenAI" if model==OPENAI else "Google")+" 키의 형식을 확인해 주세요.")
                return
        try:
            for model, field in inputs.items():
                if value := field.get().strip():
                    store_key(model, value)
                    field.delete(0, "end")
        except OSError:
            status.set("암호화 저장을 완료하지 못했습니다. Windows 계정을 확인해 주세요.")
            return
        if not all(read_key(m) for m in VARIABLE):
            status.set("입력한 키만 보관했어요. 두 모델을 비교하려면 나머지 키도 필요해요.")
            return
        messagebox.showinfo("UI PICK", "두 키를 이 PC에 보관했어요. 대화에 ‘준비됐어’라고만 알려 주세요.")
        root.destroy()
    tk.Button(body, text="이 PC에 안전하게 저장", command=save, relief="flat", bg="#285aff", fg="white",
              cursor="hand2", pady=9).pack(fill="x")
    root.bind("<Return>", lambda _: save())
    root.bind("<Escape>", lambda _: root.destroy())
    root.mainloop()


if __name__ == "__main__":
    configure()
