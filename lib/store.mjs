import { Firestore } from "@google-cloud/firestore";
import { firebaseConfig } from "../dist/firebase-config.mjs";

let store;
export function database() {
  if (!store) {
    const credentials = process.env.KALA_SERVICE_ACCOUNT;
    store = new Firestore({
      projectId: firebaseConfig.projectId,
      ...(credentials && { credentials: JSON.parse(credentials) }),

    });
  }
  return store;
}
