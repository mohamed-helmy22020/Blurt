import React, { useEffect, useState } from "react";
import { LocalBlurtStore, LocalStorageBackend, HttpAuthClient, TauriKeychain } from "@blurt/native";
import type { Thought } from "@blurt/core";
import { CaptureBox, EmptyState, PasswordResetConfirmScreen, PasswordResetRequestScreen, SettingsScreen, Stream } from "@blurt/ui";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getVersion } from "@tauri-apps/api/app";
import { save } from "@tauri-apps/plugin-dialog";

const store = new LocalBlurtStore(new LocalStorageBackend("blurt.thoughts"), {
  authClient: new HttpAuthClient("http://localhost:3000"),
  keychain: new TauriKeychain(),
  baseUrl: "http://localhost:3000",
});

export function App() {
  const [isCapture] = useState(() => {
    try {
      return getCurrentWindow().label === "capture";
    } catch {
      return false;
    }
  });
  const [thoughts, setThoughts] = useState<Thought[]>([]);
  const [authState, setAuthState] = useState(store.getAuthState());
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [resetMode, setResetMode] = useState<"none" | "request" | "confirm">("none");
  const [resetCode, setResetCode] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [pendingDeletes, setPendingDeletes] = useState<Map<string, Thought>>(new Map());
  const [snapshotProgress, setSnapshotProgress] = useState<number | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Thought[] | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sessions, setSessions] = useState<Array<{ id: string; userAgent: string; createdAt: string; expiresAt: string; revokedAt?: string; lastUsedAt: string }>>([]);
  const [autostart, setAutostart] = useState(false);
  const [version, setVersion] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(searchQuery), 200);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (settingsOpen && authState === "signed-in") {
      void store.listSessions?.().then((s) => setSessions(s ?? []));
    }
  }, [settingsOpen, authState]);

  useEffect(() => {
    if (!debouncedQuery) {
      setSearchResults(null);
      return;
    }
    void store.searchThoughts(debouncedQuery).then(setSearchResults);
  }, [debouncedQuery]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setSearchOpen(true);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === ",") {
        e.preventDefault();
        setSettingsOpen(true);
      }
      if (e.key === "Escape") {
        if (isCapture) {
          void invoke("hide_capture_window").catch(() => {});
          return;
        }
        setSearchOpen(false);
        setSearchQuery("");
        setDebouncedQuery("");
        setSearchResults(null);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isCapture]);

  useEffect(() => {
    void getVersion().then(setVersion).catch(() => {});
    void invoke<boolean>("autostart_enabled").then(setAutostart).catch(() => {});
    let unlistenSettings: (() => void) | null = null;
    void listen("open-settings", () => setSettingsOpen(true)).then((fn) => {
      unlistenSettings = fn;
    });
    void store.init().then(async () => {
      setAuthState(store.getAuthState());
      if (store.getAuthState() === "signed-in") {
        setSnapshotProgress(0);
        await store.downloadSnapshot?.((done) => setSnapshotProgress(done));
        await refresh();
        setSnapshotProgress(null);
      }
    });
    void store.listThoughts().then(({ items }) => setThoughts(items));
    const unsubAuth = store.onAuthStateChange(setAuthState);
    const unsubChanges = store.subscribeToChanges?.(() => void refresh()) ?? (() => {});
    return () => {
      unsubAuth();
      unsubChanges();
      unlistenSettings?.();
    };
  }, []);

  const refresh = async () => {
    const { items } = await store.listThoughts();
    setThoughts(items);
  };

  const handleAuth = async (mode: "login" | "register") => {
    setError(null);
    try {
      if (mode === "login") await store.login(email, password);
      else await store.register(email, password);
      setAuthState(store.getAuthState());
      setSnapshotProgress(0);
      await store.downloadSnapshot?.((done) => setSnapshotProgress(done));
      await refresh();
      setSnapshotProgress(null);
    } catch {
      setError(
        mode === "login" ? "Couldn't sign in. Check your email and password." : "Couldn't create your account. Please try again.",
      );
    }
  };

  const handleSave = async (text: string) => {
    await store.saveThought(text, crypto.randomUUID());
    await refresh();
    if (isCapture) {
      try {
        await invoke("hide_capture_window");
      } catch {
        // ignore
      }
    }
  };

  const handleDelete = (id: string) => {
    const target = thoughts.find((t) => t.id === id);
    if (!target) return;
    setThoughts((prev) => prev.filter((t) => t.id !== id));
    setPendingDeletes((prev) => new Map(prev).set(id, target));
    window.setTimeout(() => {
      void store.deleteThought(id).then(() => {
        setPendingDeletes((prev) => {
          const next = new Map(prev);
          next.delete(id);
          return next;
        });
      });
    }, 5000);
  };

  const handleUndo = (id: string) => {
    const target = pendingDeletes.get(id);
    if (!target) return;
    setThoughts((prev) => [target, ...prev]);
    setPendingDeletes((prev) => {
      const next = new Map(prev);
      next.delete(id);
      return next;
    });
  };

  const handleExport = async (format: "json" | "markdown" | "text") => {
    const content = await store.exportAll(format);
    const path = await save({ defaultPath: `blurt-export.${format === "json" ? "json" : format === "markdown" ? "md" : "txt"}` });
    if (!path) return;
    await invoke("write_file", { path, content });
  };

  const handleDeleteAccount = async (password: string) => {
    setError(null);
    setDeleteError(null);
    try {
      await store.deleteAccount(password);
    } catch {
      setDeleteError("Couldn't delete your account. Check your password and try again.");
    }
  };

  const handleCopy = async (thought: Thought) => {
    try {
      await navigator.clipboard.writeText(thought.text);
    } catch {
      // ignore
    }
  };

  if (isCapture) {
    return (
      <main style={{ padding: 16, fontFamily: "var(--blurt-font-ui)", maxWidth: 520 }}>
        <CaptureBox onSave={handleSave} />
      </main>
    );
  }

  if (authState !== "signed-in") {
    if (resetMode === "request") {
      return (
        <PasswordResetRequestScreen
          email={email}
          onEmailChange={setEmail}
          onSubmit={async () => {
            setError(null);
            try {
              await store.requestPasswordReset?.(email);
              setResetMode("confirm");
            } catch {
              setError("Couldn't send reset code. Please try again.");
            }
          }}
          onBack={() => setResetMode("none")}
          error={error ?? undefined}
        />
      );
    }
    if (resetMode === "confirm") {
      return (
        <PasswordResetConfirmScreen
          code={resetCode}
          onCodeChange={setResetCode}
          password={resetPassword}
          onPasswordChange={setResetPassword}
          onSubmit={async () => {
            setError(null);
            try {
              await store.confirmPasswordReset?.(email, resetCode, resetPassword);
              setResetMode("none");
              setResetCode("");
              setResetPassword("");
            } catch {
              setError("Couldn't reset your password. Check the code and try again.");
            }
          }}
          onBack={() => setResetMode("none")}
          error={error ?? undefined}
        />
      );
    }
    return (
      <main style={{ padding: 24, fontFamily: "var(--blurt-font-ui)", maxWidth: "var(--blurt-column)" }}>
        <h1>Blurt</h1>
        <input
          type="email"
          placeholder="Email"
          aria-label="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <input
          type="password"
          placeholder="Password (min 12 chars)"
          aria-label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error ? <p style={{ color: "var(--blurt-error)" }}>{error}</p> : null}
        <button type="button" onClick={() => void handleAuth("login")}>
          Log in
        </button>
        <button type="button" onClick={() => void handleAuth("register")}>
          Register
        </button>
        <button type="button" onClick={() => setResetMode("request")}>
          Forgot password
        </button>
      </main>
    );
  }

  if (settingsOpen) {
    return (
      <SettingsScreen
        accountEmail={store.getAccount?.()?.email ?? undefined}
        sessions={sessions.map((s) => ({ ...s, lastUsedAt: s.lastUsedAt ?? s.createdAt }))}
        autostart={autostart}
        onAutostartChange={async (v) => {
          setAutostart(v);
          await invoke("autostart_set", { enabled: v });
        }}
        shortcut="Super+Shift+Space"
        version={version}
        onRevoke={async (id) => {
          await store.revokeSession?.(id);
          setSessions((prev) => prev.filter((x) => x.id !== id));
        }}
        onBack={() => setSettingsOpen(false)}
        onExport={(format) => void handleExport(format)}
        onDeleteAccount={(password) => void handleDeleteAccount(password)}
        deleteError={deleteError}
        privacyHref="/privacy-policy.html"
        termsHref="/terms.html"
      />
    );
  }

  return (
    <main style={{ padding: 24, fontFamily: "var(--blurt-font-ui)", maxWidth: "var(--blurt-column)" }}>
      <div style={{ display: "flex", justifyContent: "space-between" }}>
        <h1>Blurt</h1>
        <button type="button" onClick={() => void store.logout().then(() => setAuthState("signed-out"))}>
          Log out
        </button>
      </div>
      <CaptureBox onSave={handleSave} />
      {searchOpen ? (
        <input
          autoFocus
          type="search"
          placeholder="Search thoughts"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{ width: "100%", marginTop: 8 }}
        />
      ) : null}
      {snapshotProgress !== null ? <p>Downloading snapshot… {snapshotProgress} thoughts</p> : null}
      {pendingDeletes.size > 0 ? (
        <div style={{ marginTop: 8 }}>
          {Array.from(pendingDeletes.keys()).map((id) => (
            <button key={id} type="button" onClick={() => handleUndo(id)}>
              Undo delete
            </button>
          ))}
        </div>
      ) : null}
      {(() => {
        const list = searchResults ?? thoughts;
        if (list.length === 0 && pendingDeletes.size === 0) return <EmptyState />;
        return <Stream thoughts={list} onCopy={handleCopy} onDelete={handleDelete} />;
      })()}
    </main>
  );
}
