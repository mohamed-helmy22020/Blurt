import { contractTests } from "../src/contract.js";
import { InMemoryBlurtStore } from "../src/fake.js";

contractTests(() => new InMemoryBlurtStore(), "in-memory fake");
