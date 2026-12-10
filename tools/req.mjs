// 작업자(Claude)용: 요청 파일 풀기 / 답변 payload 만들기
//   REQ_PRIV=개인키파일 node tools/req.mjs open run.log   → 실행 기록 속 암호문을 풀어 요청 목록(JSON) 출력
//   node tools/req.mjs seal replies.json                  → write용 payload (base64, 답변은 공개 기록에 남으니 이름·개인정보 쓰지 않기)
import crypto from "node:crypto"; import fs from "node:fs";
const [cmd, file] = process.argv.slice(2);
if (cmd === "open") {
  const priv = fs.readFileSync(process.env.REQ_PRIV || "", "utf8"); const raw = fs.readFileSync(file, "utf8"); const m = raw.match(/REQ_ENC:([A-Za-z0-9+/=]+)/); const o = JSON.parse(Buffer.from(m ? m[1] : raw.trim(), "base64").toString("utf8"));
  const key = crypto.privateDecrypt({ key: priv, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" }, Buffer.from(o.wk, "base64"));
  const d = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(o.iv, "base64")); d.setAuthTag(Buffer.from(o.tag, "base64"));
  console.log(JSON.stringify(JSON.parse(Buffer.concat([d.update(Buffer.from(o.data, "base64")), d.final()]).toString("utf8")), null, 2));
} else if (cmd === "seal") process.stdout.write(Buffer.from(JSON.stringify(JSON.parse(fs.readFileSync(file, "utf8")))).toString("base64"));
else { console.error("open | seal"); process.exit(1); }
