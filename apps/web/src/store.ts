import { HttpAuthClient } from "@blurt/native";
import { WebAuth } from "./web-auth.js";
import { WebBlurtStore } from "./web-store.js";
import { WebKeychain } from "./web-keychain.js";

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:3000";

export const keychain = new WebKeychain();
const auth = new WebAuth(new HttpAuthClient(API_BASE_URL), keychain);

export const store = new WebBlurtStore(auth, API_BASE_URL);
