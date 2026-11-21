import type { BlurtStore } from "./store.js";
import type { Thought } from "./types.js";

export type StoreFactory = () => BlurtStore | Promise<BlurtStore>;

export function runContractTests(makeStore: StoreFactory): void {
  // Scaffold only: concrete assertions live in tests/contract.test.ts and adapter test files.
  // Adapters (native, web) will call runContractTests with their own factory.
  void makeStore;
  void (0 as unknown as Thought);
}
