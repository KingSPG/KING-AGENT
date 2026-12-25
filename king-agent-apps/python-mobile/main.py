#!/usr/bin/env python3
"""
KING AGENT Mobile Application (Python + Kivy -> Android .apk via Buildozer)
Copyright (C) 2026 KING AGENT. All rights reserved.
"""

from __future__ import annotations

import argparse
import json
import os
import threading
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

APP_TITLE = "KING AGENT Mobile"
DEFAULT_SERVER_URL = os.environ.get("KING_AGENT_URL", "http://10.0.2.2:3000")


def mobile_api_call(
    server_url: str,
    endpoint: str,
    method: str = "GET",
    payload: dict[str, Any] | None = None,
    token: str | None = None,
) -> dict[str, Any]:
    url = f"{server_url.rstrip('/')}{endpoint}"
    headers = {"Accept": "application/json", "Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=30) as response:
            return json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(body)
        except Exception:
            parsed = {"success": False, "message": f"HTTP {exc.code}"}
        return parsed
    except Exception as exc:
        return {"success": False, "message": str(exc)}


def run_kivy_app() -> int:
    try:
        from kivy.app import App  # type: ignore[import-not-found]
        from kivy.clock import Clock  # type: ignore[import-not-found]
        from kivy.uix.boxlayout import BoxLayout  # type: ignore[import-not-found]
        from kivy.uix.button import Button  # type: ignore[import-not-found]
        from kivy.uix.label import Label  # type: ignore[import-not-found]
        from kivy.uix.scrollview import ScrollView  # type: ignore[import-not-found]
        from kivy.uix.textinput import TextInput  # type: ignore[import-not-found]
    except ImportError:
        print(
            "Kivy is not installed in this environment. "
            "Install requirements.txt or run `buildozer android debug` to build the Android APK."
        )
        return 1

    class KingAgentMobileApp(App):
        title = APP_TITLE

        def build(self) -> Any:
            self.server_url = DEFAULT_SERVER_URL
            self.token: str | None = None

            root = BoxLayout(orientation="vertical", padding=12, spacing=8)

            top_bar = BoxLayout(size_hint_y=None, height=44, spacing=6)
            self.url_input = TextInput(
                text=self.server_url,
                multiline=False,
                hint_text="KING AGENT Server URL",
            )
            save_btn = Button(text="Connect", size_hint_x=0.3)
            save_btn.bind(on_press=lambda *_: self._save_url())
            top_bar.add_widget(self.url_input)
            top_bar.add_widget(save_btn)
            root.add_widget(top_bar)

            auth_bar = BoxLayout(size_hint_y=None, height=44, spacing=6)
            self.username_input = TextInput(hint_text="Username", multiline=False)
            self.password_input = TextInput(
                hint_text="Password (12+ chars)", multiline=False, password=True
            )
            signin_btn = Button(text="Sign In", size_hint_x=0.35)
            signup_btn = Button(text="Sign Up", size_hint_x=0.35)
            signin_btn.bind(on_press=lambda *_: self._auth("/api/auth/login"))
            signup_btn.bind(on_press=lambda *_: self._auth("/api/auth/signup"))
            auth_bar.add_widget(self.username_input)
            auth_bar.add_widget(self.password_input)
            auth_bar.add_widget(signin_btn)
            auth_bar.add_widget(signup_btn)
            root.add_widget(auth_bar)

            scroll = ScrollView()
            self.chat_label = Label(
                text="KING AGENT Mobile Ready (Guest Mode)\n",
                size_hint_y=None,
                halign="left",
                valign="top",
            )
            self.chat_label.bind(
                texture_size=lambda inst, val: setattr(inst, "height", val[1])
            )
            scroll.add_widget(self.chat_label)
            root.add_widget(scroll)

            bottom_bar = BoxLayout(size_hint_y=None, height=48, spacing=6)
            self.prompt_input = TextInput(
                hint_text="Ask KING AGENT...", multiline=False
            )
            send_btn = Button(text="Send", size_hint_x=0.25)
            send_btn.bind(on_press=lambda *_: self._send_message())
            bottom_bar.add_widget(self.prompt_input)
            bottom_bar.add_widget(send_btn)
            root.add_widget(bottom_bar)

            return root

        def _append(self, text: str) -> None:
            self.chat_label.text += text + "\n"

        def _save_url(self) -> None:
            url = self.url_input.text.strip().rstrip("/")
            if url.startswith(("http://", "https://")):
                self.server_url = url
                self._append(f"[Server] Connected to {url}")

        def _auth(self, endpoint: str) -> None:
            username = self.username_input.text.strip()
            password = self.password_input.text
            if not username or not password:
                self._append("[Auth] Enter username and password.")
                return

            def worker() -> None:
                res = mobile_api_call(
                    self.server_url,
                    endpoint,
                    method="POST",
                    payload={"username": username, "password": password},
                )

                def update(_dt: float) -> None:
                    if res.get("success") and isinstance(res.get("data"), dict):
                        data = res["data"]
                        if data.get("approvalRequired"):
                            self._append("[Auth] Account created (awaiting admin approval).")
                        else:
                            self.token = data.get("token")
                            self._append(f"[Auth] Signed in as {username}.")
                    else:
                        msg = (
                            (res.get("errors") or [None])[0]
                            or res.get("message")
                            or "Authentication failed"
                        )
                        self._append(f"[Auth Error] {msg}")

                Clock.schedule_once(update)

            threading.Thread(target=worker, daemon=True).start()

        def _send_message(self) -> None:
            message = self.prompt_input.text.strip()
            if not message:
                return
            self.prompt_input.text = ""
            self._append(f"You: {message}")

            def worker() -> None:
                res = mobile_api_call(
                    self.server_url,
                    "/api/guest/chat",
                    method="POST",
                    payload={"messages": [{"role": "user", "content": message}]},
                    token=self.token,
                )

                def update(_dt: float) -> None:
                    if res.get("success") and isinstance(res.get("data"), dict):
                        self._append(f"KING AGENT: {res['data'].get('message', '')}")
                    else:
                        self._append(
                            f"[Error] {res.get('message', 'Request failed')}"
                        )

                Clock.schedule_once(update)

            threading.Thread(target=worker, daemon=True).start()

    KingAgentMobileApp().run()
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=APP_TITLE)
    parser.add_argument(
        "--check",
        action="store_true",
        help="Validate mobile client module metadata and exit",
    )
    args = parser.parse_args(argv)
    if args.check:
        print(
            json.dumps(
                {
                    "app": APP_TITLE,
                    "package": "com.kingagent.kingagent",
                    "default_server_url": DEFAULT_SERVER_URL,
                    "buildozer_spec": str(Path(__file__).with_name("buildozer.spec")),
                },
                indent=2,
            )
        )
        return 0
    return run_kivy_app()


if __name__ == "__main__":
    raise SystemExit(main())
