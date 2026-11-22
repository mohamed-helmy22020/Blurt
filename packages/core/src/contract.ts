import { describe, it, expect, beforeEach } from "vitest";
import type { BlurtStore } from "./store.js";

export type StoreFactory = () => BlurtStore | Promise<BlurtStore>;

export type ContractOptions = { persistent?: boolean };

export function contractTests(
  makeStore: StoreFactory,
  label = "BlurtStore contract",
  options?: ContractOptions,
): void {
  describe(label, () => {
    let store: BlurtStore;

    beforeEach(async () => {
      store = await makeStore();
    });

    it("starts signed out", () => {
      expect(store.getAuthState()).toBe("signed-out");
    });

    it("registers and signs in", async () => {
      const user = await store.register("a@b.com", "password123456");
      expect(user.email).toBe("a@b.com");
      expect(store.getAuthState()).toBe("signed-in");
    });

    it("saves and lists thoughts newest first", async () => {
      await store.register("a@b.com", "password123456");
      const first = await store.saveThought("first", "u1");
      await new Promise((r) => setTimeout(r, 2));
      const second = await store.saveThought("second", "u2");
      const { items } = await store.listThoughts();
      expect(items.map((t) => t.id)).toEqual([second.id, first.id]);
    });

    it("is idempotent on idempotency key", async () => {
      await store.register("a@b.com", "password123456");
      const a = await store.saveThought("x", "u1");
      const b = await store.saveThought("x", "u1");
      expect(a.id).toBe(b.id);
      const { items } = await store.listThoughts();
      expect(items).toHaveLength(1);
    });

    it("deletes a thought", async () => {
      await store.register("a@b.com", "password123456");
      const thought = await store.saveThought("x", "u1");
      await store.deleteThought(thought.id);
      const { items } = await store.listThoughts();
      expect(items).toHaveLength(0);
    });

    it("searches case-insensitively", async () => {
      await store.register("a@b.com", "password123456");
      await store.saveThought("Hello World", "u1");
      const res = await store.searchThoughts("HELLO");
      expect(res).toHaveLength(1);
    });

    it("includes saved (possibly pending) thoughts in search", async () => {
      await store.register("a@b.com", "password123456");
      await store.saveThought("pending needle", "u1");
      const res = await store.searchThoughts("needle");
      expect(res).toHaveLength(1);
    });

    it("matches substrings inside words", async () => {
      await store.register("a@b.com", "password123456");
      await store.saveThought("the quick brown fox", "u1");
      const res = await store.searchThoughts("uic");
      expect(res).toHaveLength(1);
    });

    it("caps search results at 50", async () => {
      await store.register("a@b.com", "password123456");
      for (let i = 0; i < 60; i++) {
        await store.saveThought(`item number ${i}`, `u${i}`);
      }
      const res = await store.searchThoughts("item");
      expect(res.length).toBeLessThanOrEqual(50);
    });

    it("rejects invalid saves", async () => {
      await store.register("a@b.com", "password123456");
      await expect(store.saveThought("", "bad1")).rejects.toThrow();
      await expect(store.saveThought("x".repeat(10001), "bad2")).rejects.toThrow();
    });

    it("deletes a thought and it stays deleted", async () => {
      await store.register("a@b.com", "password123456");
      const thought = await store.saveThought("x", "u1");
      await store.deleteThought(thought.id);
      const { items } = await store.listThoughts();
      expect(items).toHaveLength(0);
    });

    if (options?.persistent) {
      it("persists across re-instantiation", async () => {
        await store.register("a@b.com", "password123456");
        await store.saveThought("persisted thought", "persist-key");
        const second = await makeStore();
        const { items } = await second.listThoughts();
        expect(items.some((t) => t.text === "persisted thought")).toBe(true);
      });
    }

    it("exports json", async () => {
      await store.register("a@b.com", "password123456");
      await store.saveThought("x", "u1");
      const out = await store.exportAll("json");
      const parsed = JSON.parse(out) as Array<{ id: string; text: string; createdAt: string; receivedAt?: string }>;
      expect(Array.isArray(parsed)).toBe(true);
      expect(parsed).toHaveLength(1);
      const item = parsed[0]!;
      expect(typeof item.id).toBe("string");
      expect(item.text).toBe("x");
      expect(typeof item.createdAt).toBe("string");
      if (item.receivedAt !== undefined) expect(typeof item.receivedAt).toBe("string");
    });

    it("exports json with all thoughts", async () => {
      await store.register("a@b.com", "password123456");
      await store.saveThought("first", "u1");
      await store.saveThought("second", "u2");
      const out = await store.exportAll("json");
      const parsed = JSON.parse(out) as Array<{ id: string; text: string }>;
      expect(parsed).toHaveLength(2);
      const texts = parsed.map((t) => t.text);
      expect(texts).toContain("first");
      expect(texts).toContain("second");
    });

    it("exports markdown in chronological order", async () => {
      await store.register("a@b.com", "password123456");
      await store.saveThought("first", "u1");
      await new Promise((r) => setTimeout(r, 2));
      await store.saveThought("second", "u2");
      const out = await store.exportAll("markdown");
      expect(out.indexOf("first")).toBeLessThan(out.indexOf("second"));
    });

    it("exports plain text in chronological order", async () => {
      await store.register("a@b.com", "password123456");
      await store.saveThought("first", "u1");
      await new Promise((r) => setTimeout(r, 2));
      await store.saveThought("second", "u2");
      const out = await store.exportAll("text");
      expect(out.indexOf("first")).toBeLessThan(out.indexOf("second"));
    });

    it("deletes account with reauth", async () => {
      await store.register("a@b.com", "password123456");
      await store.deleteAccount("password123456");
      expect(store.getAuthState()).toBe("signed-out");
    });
  });
}
