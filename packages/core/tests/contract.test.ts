import { describe, it, expect, beforeEach } from "vitest";
import { InMemoryBlurtStore } from "../src/fake.js";

describe("BlurtStore contract (in-memory fake)", () => {
  let store: InMemoryBlurtStore;

  beforeEach(() => {
    store = new InMemoryBlurtStore();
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

  it("is idempotent on client uuid", async () => {
    await store.register("a@b.com", "password123456");
    const a = await store.saveThought("x", "u1");
    const b = await store.saveThought("x", "u1");
    expect(a.id).toBe(b.id);
    const { items } = await store.listThoughts();
    expect(items).toHaveLength(1);
  });

  it("deletes a thought", async () => {
    await store.register("a@b.com", "password123456");
    await store.saveThought("x", "u1");
    await store.deleteThought("u1");
    const { items } = await store.listThoughts();
    expect(items).toHaveLength(0);
  });

  it("searches case-insensitively", async () => {
    await store.register("a@b.com", "password123456");
    await store.saveThought("Hello World", "u1");
    const res = await store.searchThoughts("hello");
    expect(res).toHaveLength(1);
  });

  it("exports json", async () => {
    await store.register("a@b.com", "password123456");
    await store.saveThought("x", "u1");
    const out = await store.exportAll("json");
    expect(out).toContain("x");
  });

  it("deletes account with reauth", async () => {
    await store.register("a@b.com", "password123456");
    await store.deleteAccount("password123456");
    expect(store.getAuthState()).toBe("signed-out");
  });
});
