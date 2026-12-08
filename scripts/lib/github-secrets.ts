/**
 * Met à jour un secret GitHub Actions via l'API (chiffrement libsodium « sealed box », exigé par GitHub).
 * Nécessite GH_SECRETS_PAT : PAT « fine-grained » limité à CE repo, permission « Secrets : Read and write ».
 */
import sodium from "libsodium-wrappers";
import { request } from "../../publishers/http";

export async function setRepoSecret(name: string, value: string): Promise<void> {
  const pat = process.env.GH_SECRETS_PAT;
  const repo = process.env.GITHUB_REPOSITORY;
  if (!pat || !repo) throw new Error("GH_SECRETS_PAT ou GITHUB_REPOSITORY manquant : impossible de sauvegarder le secret");
  const headers = { Authorization: `Bearer ${pat}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
  const { key, key_id } = await request(`https://api.github.com/repos/${repo}/actions/secrets/public-key`, { headers });
  await sodium.ready;
  const sealed = sodium.crypto_box_seal(sodium.from_string(value), sodium.from_base64(key, sodium.base64_variants.ORIGINAL));
  await request(`https://api.github.com/repos/${repo}/actions/secrets/${name}`, {
    method: "PUT", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ encrypted_value: sodium.to_base64(sealed, sodium.base64_variants.ORIGINAL), key_id }),
  });
}

/** Vérifie que le PAT peut lire la clé publique des secrets (droits suffisants), sans rien modifier. */
export async function canWriteSecrets(): Promise<boolean> {
  try {
    const repo = process.env.GITHUB_REPOSITORY;
    await request(`https://api.github.com/repos/${repo}/actions/secrets/public-key`, {
      headers: { Authorization: `Bearer ${process.env.GH_SECRETS_PAT}`, Accept: "application/vnd.github+json" },
    }, 1);
    return true;
  } catch { return false; }
}
