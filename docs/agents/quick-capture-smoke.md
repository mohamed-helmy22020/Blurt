# Quick capture manual smoke test (issue #9)

Automated (cargo check/clippy, typecheck, lint): Rust `Platform` seams compile; `FakePlatform` covers hotkey/tray/autostart/focus no-op behavior; Tauri builds with the capture window and tray.

Manual (Wayland and X11):
- Launch Blurt, press Super+Shift+Space from another app; verify the 520x170 capture window appears always-on-top.
- Type a thought, press Ctrl+Enter; verify the window closes and focus returns to the previous app, and the thought appears in the stream.
- Press Esc in the capture window; verify it closes without saving.
- Verify tray menu: Open Blurt, New thought, Quit.
- Launch a second instance; verify it focuses the existing instance instead of duplicating.
- Toggle autostart and verify the desktop entry is created/removed.

Wayland notes: global shortcuts may require the xdg-desktop-portal GlobalShortcuts portal; X11 uses XGrabKey. Document any compositor-specific limitations observed.

Focus restoration: after hide, verify the previously focused application regains focus. On Linux this is best-effort (hiding the capture window yields focus back to the OS-focused window); there is no universal cross-desktop API. Verify on both Wayland and X11.
