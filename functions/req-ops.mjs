// 요청게시판 읽기/답변 쓰기 (GitHub Actions에서만 실행)
// 공개 저장소라 실행 기록에는 건수만 남기고, 요청 내용은 실행할 때마다 받은 일회용 공개키(PUBKEY)로 암호화해서 넘겨요.
// 그 짝인 개인키는 요청한 작업 세션 안에만 있다가 사라져요. 실행(읽기·답변)은 저장소 쓰기 권한이 있어야 할 수 있어요.
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import crypto from "node:crypto";
import fs from "node:fs";

const PUB = Buffer.from(process.env.PUBKEY || "", "base64").toString("utf8");
// 무작위 AES 키로 내용을 잠그고, 그 키를 공개키로 다시 잠가요
const enc = obj => { const key = crypto.randomBytes(32), iv = crypto.randomBytes(12); const c = crypto.createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([c.update(JSON.stringify(obj), "utf8"), c.final()]);
  const wk = crypto.publicEncrypt({ key: PUB, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, key);
  // 기록에서 { } 같은 글자가 가려지지 않게 통째로 base64로 바꿔요
  return Buffer.from(JSON.stringify({ wk: wk.toString("base64"), iv: iv.toString("base64"), tag: c.getAuthTag().toString("base64"), data: data.toString("base64") })).toString("base64"); };

initializeApp({ credential: applicationDefault(), projectId: "runners-prepare" });
const db = getFirestore();
const out = (k, v) => process.env.GITHUB_OUTPUT && fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
const mode = process.argv[2];
if ((mode === "read" || mode === "test") && !PUB.includes("BEGIN PUBLIC KEY")) { console.error("공개키(pubkey)가 필요해요"); process.exit(1); }

if (mode === "test") { console.log("REQ_ENC:" + enc([{ id: "test", status: "open", text: "연결 확인용 테스트" }])); console.log("테스트 파일 1건"); out("count", 1); }
else if (mode === "read") {
  const snap = await db.collection("requests").where("status", "in", ["open", "doing"]).get();
  const iso = t => t?.toDate ? t.toDate().toISOString() : (typeof t === "number" ? new Date(t).toISOString() : "");
  const rows = snap.docs.map(x => { const r = x.data();
    return { id: x.id, status: r.status, cat: r.cat || "etc", where: r.where || "", text: String(r.text || ""), name: r.name || "", reply: r.reply || "", createdAt: iso(r.createdAt || r.at) }; })
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  // 암호문만 기록에 남겨요 (개인키 없이는 못 풀어요). 읽은 뒤 실행 기록은 지워요.
  if (rows.length) console.log("REQ_ENC:" + enc(rows));
  const n = s => rows.filter(r => r.status === s).length;
  console.log(`처리할 요청 ${rows.length}건 (새 요청 ${n("open")} · 확인 중 ${n("doing")})`);
  out("count", rows.length);
} else if (mode === "write") {
  const list = JSON.parse(Buffer.from(process.env.PAYLOAD || "", "base64").toString("utf8"));
  if (!Array.isArray(list)) throw new Error("형식 오류");
  let ok = 0;
  for (const u of list) {
    if (typeof u.id !== "string" || !/^[A-Za-z0-9]{10,40}$/.test(u.id)) continue;
    if (!["open", "doing", "done", "hold"].includes(u.status)) continue;
    const reply = String(u.reply ?? "").slice(0, 2000);
    const ref = db.collection("requests").doc(u.id); if (!(await ref.get()).exists) continue;
    await ref.update({ status: u.status, reply, updatedAt: FieldValue.serverTimestamp() }); ok++;
  }
  console.log(`요청 ${ok}건 상태·답변 저장`);
} else { console.error("mode: read | write"); process.exit(1); }
