/**
 * Tests hors ligne des publishers (fausse API : aucun appel réseau réel).
 * npx tsx --test tests/publishers.mock.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const calls: { url: string; method: string; headers: any; body: any }[] = [];
let savedSecret = "";
const video = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pz-")), "v.mp4");
fs.writeFileSync(video, Buffer.alloc(3_000_000, 1));

process.env.TIKTOK_CLIENT_KEY = "ck_test"; process.env.TIKTOK_CLIENT_SECRET = "cs_test_secret";
process.env.TIKTOK_REFRESH_TOKEN = "rft.old-refresh-token"; process.env.GH_SECRETS_PAT = "github_pat_test_123456";
process.env.GITHUB_REPOSITORY = "o/r"; process.env.YT_CLIENT_ID = "ytid"; process.env.YT_CLIENT_SECRET = "ytsecret_test_123"; process.env.YT_REFRESH_TOKEN = "1//yt-refresh-test"; process.env.PUBLISH_POLL_MS = "1"; process.env.FB_PAGE_ID = "123"; process.env.FB_PAGE_TOKEN = "EAAtestpagetoken";

const sodium = (await import("libsodium-wrappers")).default; await sodium.ready;
const kp = sodium.crypto_box_keypair();
const reply = (o: unknown, status = 200) => new Response(typeof o === "string" ? o : JSON.stringify(o), { status });

globalThis.fetch = (async (input: any, init: any = {}) => {
  const url = String(input); const method = init.method ?? "GET";
  calls.push({ url, method, headers: init.headers ?? {}, body: init.body });
  if (url.endsWith("/actions/secrets/public-key")) return reply({ key: sodium.to_base64(kp.publicKey, sodium.base64_variants.ORIGINAL), key_id: "k1" });
  if (url.includes("/actions/secrets/TIKTOK_REFRESH_TOKEN")) {
    const b = JSON.parse(init.body);
    savedSecret = sodium.to_string(sodium.crypto_box_seal_open(sodium.from_base64(b.encrypted_value, sodium.base64_variants.ORIGINAL), kp.publicKey, kp.privateKey));
    return reply("", 201);
  }
  if (url === "https://oauth2.googleapis.com/token") return reply({ access_token: "ya29.test", scope: "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly", expires_in: 3599 });
  if (url.startsWith("https://www.googleapis.com/upload/youtube/v3/videos?upload_id=abc")) return reply({ id: "yt123" });
  if (url.startsWith("https://www.googleapis.com/upload/youtube/v3/videos")) return new Response("", { status: 200, headers: { Location: "https://www.googleapis.com/upload/youtube/v3/videos?upload_id=abc" } });
  if (url.endsWith("/oauth/token/")) return reply({ access_token: "act.new", refresh_token: "rft.new-refresh-token", open_id: "oid", scope: "user.info.basic,video.upload", expires_in: 86400, refresh_expires_in: 31536000 });
  if (url.endsWith("/inbox/video/init/")) return reply({ data: { publish_id: "v_inbox_file~1", upload_url: "https://open-upload.tiktokapis.com/video/?upload_id=1" }, error: { code: "ok" } });
  if (url.startsWith("https://open-upload.tiktokapis.com/")) return reply("", 201);
  if (url.endsWith("/status/fetch/")) return reply({ data: { status: "SEND_TO_USER_INBOX" }, error: { code: "ok" } });
  if (url.includes("/123/video_reels") && JSON.stringify(init.body ?? "").includes("start")) return reply({ video_id: "vid1", upload_url: "x" });
  if (url.startsWith("https://rupload.facebook.com/")) return reply({ success: true });
  if (url.includes("/123/video_reels")) return reply({ success: true });
  if (url.includes("/vid1?fields=status")) return reply({ status: { video_status: "ready", processing_phase: { status: "complete" }, publishing_phase: { status: "complete" } } });
  return reply({ error: "route inconnue " + url }, 404);
}) as any;


test("TikTok brouillon : rotation du refresh token sauvegardée + envoi en un morceau + statut", { timeout: 60_000 }, async () => {
  const { tiktok } = await import("../publishers/tiktok");
  const ids: string[] = [];
  const res = await tiktok.publish({ videoPath: video, caption: "test", entryId: "cae-001", onRemoteId: (i) => ids.push(i) });
  assert.equal(res.id, "v_inbox_file~1");
  assert.ok(res.url.startsWith("tiktok:brouillon"));
  assert.deepEqual(ids, ["v_inbox_file~1"]);
  assert.equal(savedSecret, "rft.new-refresh-token", "le nouveau refresh token doit être chiffré et sauvegardé");
  const put = calls.find((c) => c.method === "PUT" && c.url.startsWith("https://open-upload"));
  assert.equal(put!.headers["Content-Range"], "bytes 0-2999999/3000000");
  const init = calls.find((c) => c.url.endsWith("/inbox/video/init/"))!;
  assert.deepEqual(JSON.parse(init.body).source_info, { source: "FILE_UPLOAD", video_size: 3000000, chunk_size: 3000000, total_chunk_count: 1 });
});

test("Facebook : start -> upload -> finish PUBLISHED", { timeout: 60_000 }, async () => {
  const { facebook } = await import("../publishers/facebook");
  const res = await facebook.publish({ videoPath: video, caption: "Légende ayudas-cae.es", entryId: "cae-001" });
  assert.equal(res.url, "https://www.facebook.com/reel/vid1");
  const fin = calls.find((c) => c.url.includes("/123/video_reels") && String(c.body).includes("finish"))!;
  assert.match(String(fin.body), /video_state=PUBLISHED/);
  assert.ok(await facebook.checkPrevious!("vid1"), "une vidéo déjà publiée est détectée (anti-doublon)");
});

test("Facebook programmé : SCHEDULED + scheduled_publish_time", { timeout: 60_000 }, async () => {
  const { facebook } = await import("../publishers/facebook");
  const at = Math.floor(Date.now() / 1000) + 7200;
  await facebook.publish({ videoPath: video, caption: "x ayudas-cae.es", entryId: "cae-002", scheduleAt: at });
  const fin = calls.filter((c) => c.url.includes("/123/video_reels") && String(c.body).includes("finish")).pop()!;
  assert.match(String(fin.body), /video_state=SCHEDULED/);
  assert.match(String(fin.body), new RegExp(`scheduled_publish_time=${at}`));
});

test("YouTube : envoi resumable, Short programmé (privé + publishAt), contenu synthétique déclaré", { timeout: 60_000 }, async () => {
  const { youtube } = await import("../publishers/youtube");
  const at = Math.floor(Date.now() / 1000) + 7200;
  const res = await youtube.publish({ videoPath: video, caption: "Légende\n\n#a #b ayudas-cae.es", title: "Un hook < très > accrocheur", tags: ["#CAE"], entryId: "cae-002", scheduleAt: at });
  assert.equal(res.url, "https://www.youtube.com/shorts/yt123");
  const init = calls.find((c) => c.url.startsWith("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable"))!;
  const meta = JSON.parse(init.body);
  assert.equal(meta.status.privacyStatus, "private");
  assert.equal(meta.status.publishAt, new Date(at * 1000).toISOString());
  assert.equal(meta.status.containsSyntheticMedia, true);
  assert.equal(meta.snippet.defaultLanguage, "es");
  assert.equal(meta.snippet.defaultAudioLanguage, "es");
  assert.equal(meta.snippet.title, "Un hook très accrocheur");
  assert.deepEqual(meta.snippet.tags, ["CAE"]);
  const put = calls.find((c) => c.method === "PUT" && c.url.includes("upload_id=abc"))!;
  assert.equal(put.headers["Content-Type"], "video/mp4");
});

test("Les journaux masquent les secrets", async () => {
  const { redact } = await import("../publishers/http");
  assert.ok(!redact("x cs_test_secret y EAAtestpagetoken access_token=abc").includes("cs_test_secret"));
  assert.ok(!redact("EAAtestpagetoken").includes("EAAtestpagetoken"));
  assert.ok(!redact("?access_token=abcdef&x=1").includes("abcdef"));
});

test("Légendes : avertissement, lien, hashtags ; TikTok < 150 caractères ; titre YouTube = hook", async () => {
  const { buildCaption } = await import("../scripts/lib/captions");
  const stories = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "../content/stories.json"), "utf8"));
  for (const e of stories) {
    for (const p of ["facebook", "instagram", "tiktok", "youtube"] as const) {
      const c = buildCaption(e, p);
      assert.match(c, /No somos un organismo público/, `${e.id} ${p}`);
      assert.match(c, /ayudas-cae\.es/, `${e.id} ${p}`);
      if (p === "tiktok") assert.ok(c.length < 150, `${e.id} tiktok ${c.length} caractères`);
      else assert.ok((c.match(/#\w+/g) ?? []).length >= 5, `${e.id} ${p} : 5 hashtags minimum`);
    }
    assert.match(buildCaption(e, "youtube"), /Fuentes: https:\/\//);
    assert.equal(e.captions.youtube_title, e.segments[0].text);
  }
});
