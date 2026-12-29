// 아이디·비밀번호 로그인: 아이디는 "아이디@id.anam1-runners.web.app" 꼴로 저장해요 (실제로 받는 메일이 아니에요)
import { randomInt } from "node:crypto";
export const ID_DOMAIN = "id.anam1-runners.web.app";
export const ID_RE = /^[a-z0-9_]{4,20}$/;
const fail = (code, msg) => Object.assign(new Error(msg), { code });
const hasPw = u => u.providerData.some(p => p.providerId === "password");
const idOf = u => (u.email || "").endsWith("@" + ID_DOMAIN) ? u.email.split("@")[0] : "";

// 구글로 쓰던 멤버가 자기 계정에 아이디를 붙여요 (uid가 그대로라 이름·권한·기록도 그대로)
export async function linkId(auth, db, uid, { id, password } = {}) {
  if (!uid) throw fail("unauthenticated", "로그인이 필요해요");
  id = String(id || "").trim().toLowerCase();
  if (!ID_RE.test(id)) throw fail("invalid-argument", "아이디는 영문 소문자·숫자 4~20자예요");
  if (typeof password !== "string" || password.length < 8 || password.length > 100) throw fail("invalid-argument", "비밀번호는 8자 이상이에요");
  const me = (await db.doc(`members/${uid}`).get()).data();
  if (!me || me.status !== "approved") throw fail("permission-denied", "승인된 멤버만 쓸 수 있어요");
  // 최고 관리자는 구글 이메일로 확인하므로 이메일이 바뀌면 권한을 잃어요
  if (me.owner) throw fail("failed-precondition", "최고 관리자는 구글로만 로그인해요");
  if (hasPw(await auth.getUser(uid))) throw fail("already-exists", "이미 아이디가 있어요");
  try { await auth.updateUser(uid, { email: `${id}@${ID_DOMAIN}`, emailVerified: false, password }); }
  catch (e) { if (e.code === "auth/email-already-exists") throw fail("already-exists", "이미 쓰는 아이디예요"); throw e; }
  return { ok: true, id };
}

// 관리자가 임시 비밀번호를 만들어 줘요. 관리자 계정 것은 최고 관리자만
const CH = "abcdefghjkmnpqrstuvwxyz23456789";
export async function resetPw(auth, db, uid, { target } = {}) {
  if (!uid) throw fail("unauthenticated", "로그인이 필요해요");
  const me = (await db.doc(`members/${uid}`).get()).data() || {};
  if (!(me.owner || (me.status === "approved" && me.role === "admin"))) throw fail("permission-denied", "관리자만 할 수 있어요");
  if (typeof target !== "string" || !target || target.includes("/")) throw fail("invalid-argument", "멤버를 찾지 못했어요");
  const m = (await db.doc(`members/${target}`).get()).data();
  if (!m) throw fail("not-found", "멤버를 찾지 못했어요");
  if (m.owner || (m.role === "admin" && !me.owner)) throw fail("permission-denied", "관리자 비밀번호는 최고 관리자만 바꿀 수 있어요");
  const u = await auth.getUser(target).catch(() => null);
  if (!u || !hasPw(u) || !idOf(u)) throw fail("failed-precondition", "아이디로 로그인하는 멤버가 아니에요");
  const password = Array.from({ length: 10 }, () => CH[randomInt(CH.length)]).join("");
  await auth.updateUser(target, { password });
  await auth.revokeRefreshTokens(target);
  return { ok: true, id: idOf(u), password };
}
