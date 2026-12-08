import type { Publisher } from "./types";
// Implémenté à l'étape 8 (désactivé par défaut via ENABLED_PLATFORMS).
export const instagram: Publisher = { name: "instagram", requiredEnv: [], publish: async () => { throw new Error("instagram : pas encore implémenté"); } };
