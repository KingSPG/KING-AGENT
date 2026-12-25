#!/usr/bin/env python3
"""
KING AGENT Python Desktop Application
Copyright (C) 2026 KING AGENT. All rights reserved.

Launches KING AGENT inside a native desktop WebView window (pywebview),
with a built-in tkinter desktop client fallback supporting Guest Chat,
Account Sign-In, and Account Creation when pywebview is not installed.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import threading
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any
import webbrowser

APP_NAME = "KING AGENT"
DEFAULT_SERVER_URL = os.environ.get("KING_AGENT_URL", "http://localhost:3000")
CONFIG_DIR = Path.home() / ".king-agent"
CONFIG_PATH = CONFIG_DIR / "desktop-config.json"


def load_config() -> dict[str, str]:
    try:
        data = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
        url = str(data.get("server_url", "")).strip()
        if url.startswith(("http://", "https://")):
            return {"server_url": url.rstrip("/")}
    except Exception:
        pass
    return {"server_url": DEFAULT_SERVER_URL.rstrip("/")}


def save_config(server_url: str) -> dict[str, str]:
    CONFIG_DIR.mkdir(parents=True, exist_ok=True)
    cleaned = server_url.strip().rstrip("/")
    payload = {"server_url": cleaned}
    CONFIG_PATH.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return payload


def api_request(
    base_url: str,
    path: str,
    method: str = "GET",
    body: dict[str, Any] | None = None,
    token: str | None = None,
) -> dict[str, Any]:
    url = f"{base_url.rstrip('/')}{path}"
    headers = {"Accept": "application/json", "Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    raw = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=raw, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        err_text = exc.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(err_text)
        except Exception:
            parsed = {"success": False, "message": f"HTTP {exc.code}: {err_text}"}
        parsed.setdefault("status", exc.code)
        return parsed
    except Exception as exc:
        return {"success": False, "message": str(exc)}


def launch_webview(server_url: str) -> bool:
    try:
        import webview  # type: ignore[import-not-found]
    except ImportError:
        return False

    webview.create_window(
        APP_NAME,
        server_url,
        width=1360,
        height=880,
        min_size=(900, 600),
    )
    webview.start()
    return True


def launch_tkinter_fallback(initial_url: str) -> None:
    try:
        import tkinter as tk
        from tkinter import messagebox, scrolledtext
    except ImportError:
        print(f"[{APP_NAME}] Neither pywebview nor tkinter is installed.")
        print(f"Open {initial_url} in your browser.")
        return

    root = tk.Tk()
    root.title(f"{APP_NAME} Desktop")
    root.geometry("920x680")
    root.configure(bg="#0c0d12")

    state: dict[str, Any] = {
        "server_url": initial_url,
        "token": None,
        "user": None,
    }

    header = tk.Frame(root, bg="#131622", padx=16, pady=12)
    header.pack(fill=tk.X)

    tk.Label(
        header,
        text="KING AGENT",
        fg="#818cf8",
        bg="#131622",
        font=("Segoe UI", 14, "bold"),
    ).pack(side=tk.LEFT)

    url_var = tk.StringVar(value=state["server_url"])
    url_entry = tk.Entry(
        header,
        textvariable=url_var,
        width=36,
        bg="#0c0d12",
        fg="#f4f4f7",
        insertbackground="#f4f4f7",
        relief=tk.FLAT,
    )
    url_entry.pack(side=tk.LEFT, padx=(16, 8))

    status_var = tk.StringVar(value="Guest Mode")
    tk.Label(
        header,
        textvariable=status_var,
        fg="#a6aab8",
        bg="#131622",
        font=("Segoe UI", 9),
    ).pack(side=tk.RIGHT)

    def apply_url() -> None:
        val = url_var.get().strip().rstrip("/")
        if not val.startswith(("http://", "https://")):
            messagebox.showerror("Invalid URL", "Use http:// or https://")
            return
        state["server_url"] = val
        save_config(val)
        append_log(f"Connected server set to {val}\n")

    tk.Button(
        header,
        text="Save URL",
        command=apply_url,
        bg="#4f46e5",
        fg="#ffffff",
        relief=tk.FLAT,
        padx=10,
    ).pack(side=tk.LEFT, padx=4)

    tk.Button(
        header,
        text="Open Web UI",
        command=lambda: webbrowser.open(state["server_url"]),
        bg="#26293a",
        fg="#ffffff",
        relief=tk.FLAT,
        padx=10,
    ).pack(side=tk.LEFT, padx=4)

    auth_bar = tk.Frame(root, bg="#10121b", padx=16, pady=8)
    auth_bar.pack(fill=tk.X)

    user_var = tk.StringVar()
    pass_var = tk.StringVar()
    email_var = tk.StringVar()

    tk.Label(auth_bar, text="Username:", fg="#d6d8e0", bg="#10121b").pack(
        side=tk.LEFT
    )
    tk.Entry(
        auth_bar, textvariable=user_var, width=16, bg="#1a1d2b", fg="#ffffff"
    ).pack(side=tk.LEFT, padx=6)

    tk.Label(auth_bar, text="Password:", fg="#d6d8e0", bg="#10121b").pack(
        side=tk.LEFT
    )
    tk.Entry(
        auth_bar,
        textvariable=pass_var,
        show="*",
        width=16,
        bg="#1a1d2b",
        fg="#ffffff",
    ).pack(side=tk.LEFT, padx=6)

    tk.Label(auth_bar, text="Email:", fg="#d6d8e0", bg="#10121b").pack(
        side=tk.LEFT
    )
    tk.Entry(
        auth_bar, textvariable=email_var, width=18, bg="#1a1d2b", fg="#ffffff"
    ).pack(side=tk.LEFT, padx=6)

    transcript = scrolledtext.ScrolledText(
        root,
        bg="#0c0d12",
        fg="#eef0f6",
        insertbackground="#ffffff",
        font=("Segoe UI", 10),
        wrap=tk.WORD,
        state=tk.DISABLED,
    )
    transcript.pack(fill=tk.BOTH, expand=True, padx=16, pady=12)

    def append_log(text: str) -> None:
        transcript.configure(state=tk.NORMAL)
        transcript.insert(tk.END, text)
        transcript.see(tk.END)
        transcript.configure(state=tk.DISABLED)

    def do_auth(endpoint: str) -> None:
        username = user_var.get().strip()
        password = pass_var.get()
        email = email_var.get().strip()
        if not username or not password:
            messagebox.showwarning("Required", "Enter username and password.")
            return

        payload: dict[str, Any] = {"username": username, "password": password}
        if endpoint == "/api/auth/signup" and email:
            payload["email"] = email

        def worker() -> None:
            res = api_request(
                state["server_url"], endpoint, method="POST", body=payload
            )

            def on_done() -> None:
                if res.get("success") and isinstance(res.get("data"), dict):
                    data = res["data"]
                    if data.get("approvalRequired"):
                        status_var.set("Pending Admin Approval")
                        append_log(
                            f"[Auth] Account '{username}' created (awaiting admin approval).\n"
                        )
                    else:
                        state["token"] = data.get("token")
                        state["user"] = data.get("user")
                        status_var.set(f"Signed in: {username}")
                        append_log(f"[Auth] Signed in as {username}.\n")
                else:
                    msg = (
                        (res.get("errors") or [None])[0]
                        or res.get("message")
                        or "Authentication failed"
                    )
                    append_log(f"[Auth Error] {msg}\n")

            root.after(0, on_done)

        threading.Thread(target=worker, daemon=True).start()

    tk.Button(
        auth_bar,
        text="Sign In",
        command=lambda: do_auth("/api/auth/login"),
        bg="#312e81",
        fg="#ffffff",
        relief=tk.FLAT,
        padx=8,
    ).pack(side=tk.LEFT, padx=4)

    tk.Button(
        auth_bar,
        text="Create Account",
        command=lambda: do_auth("/api/auth/signup"),
        bg="#4f46e5",
        fg="#ffffff",
        relief=tk.FLAT,
        padx=8,
    ).pack(side=tk.LEFT, padx=4)

    composer = tk.Frame(root, bg="#131622", padx=16, pady=12)
    composer.pack(fill=tk.X)

    prompt_var = tk.StringVar()
    prompt_entry = tk.Entry(
        composer,
        textvariable=prompt_var,
        bg="#0c0d12",
        fg="#ffffff",
        insertbackground="#ffffff",
        font=("Segoe UI", 10),
    )
    prompt_entry.pack(side=tk.LEFT, fill=tk.X, expand=True, padx=(0, 8), ipady=6)

    def send_chat() -> None:
        text = prompt_var.get().strip()
        if not text:
            return
        prompt_var.set("")
        append_log(f"\nYou: {text}\n")

        def worker() -> None:
            res = api_request(
                state["server_url"],
                "/api/guest/chat",
                method="POST",
                body={"messages": [{"role": "user", "content": text}]},
                token=state["token"],
            )

            def on_done() -> None:
                if res.get("success") and isinstance(res.get("data"), dict):
                    reply = res["data"].get("message", "")
                    append_log(f"KING AGENT: {reply}\n")
                else:
                    append_log(
                        f"KING AGENT [Error]: {res.get('message', 'Request failed')}\n"
                    )

            root.after(0, on_done)

        threading.Thread(target=worker, daemon=True).start()

    prompt_entry.bind("<Return>", lambda _e: send_chat())
    tk.Button(
        composer,
        text="Send",
        command=send_chat,
        bg="#6366f1",
        fg="#ffffff",
        relief=tk.FLAT,
        padx=16,
        pady=6,
    ).pack(side=tk.RIGHT)

    append_log(
        "KING AGENT Desktop Ready.\n"
        f"Server: {state['server_url']}\n"
        "You can chat immediately in Guest Mode, or Sign In / Create Account above.\n\n"
    )
    root.mainloop()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="KING AGENT Desktop Client")
    parser.add_argument("--url", help="KING AGENT backend URL")
    parser.add_argument(
        "--check",
        action="store_true",
        help="Verify server connectivity and exit cleanly",
    )
    parser.add_argument(
        "--tk",
        action="store_true",
        help="Force tkinter desktop client instead of pywebview",
    )
    args = parser.parse_args(argv)

    cfg = load_config()
    server_url = args.url.strip().rstrip("/") if args.url else cfg["server_url"]
    if args.url:
        save_config(server_url)

    if args.check:
        info = api_request(server_url, "/api/auth/system-info")
        print(json.dumps({"server_url": server_url, "system_info": info}, indent=2))
        return 0 if info.get("success") else 1

    if not args.tk and launch_webview(server_url):
        return 0

    launch_tkinter_fallback(server_url)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
