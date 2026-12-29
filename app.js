import { firebaseConfig, vapidKey } from "./firebase-config.js";

const SDK = "https://www.gstatic.com/firebasejs/10.12.2/";
let FB = null;
let AUTH = { signOut: async () => {} };
let IMPORT = async () => { throw new Error("no-db"); };

const EVENTS = ["통합예배","전국학생수양회","봄수양회","여름수양회","가을수양회","겨울수양회","WMC"];
const DEFAULT_TOPICS = `1. 지난 주 주신 말씀에 대한 감사
- 무슨 말씀이었는지, 러너스에게 어떤 의미가 있는지

2. 세계선교

3. 성서한국

4. 러너스

5. 예배
- 예배 모든 순서 하나님 홀로 영광 받으시길

(관리자가 더보기 → 기도제목에서 실제 기도제목을 적어 두면 이 내용 대신 보여요)`;

const APP_VERSION = "12.29-3";   // 더보기 맨 아래에 보여서, 휴대폰이 최신 버전인지 확인할 수 있어요
const store = { get:k=>{ try{ return localStorage.getItem(k); }catch{ return null; } }, set:(k,v)=>{ try{ v==null?localStorage.removeItem(k):localStorage.setItem(k,v); }catch{} } };
// 알림 종류: 기본 요일(0=일 … 6=토)과 시각(시). 각자 앱에서 바꿀 수 있어요.
const ALERTS = [
  {k:"notice",   g:"러너스", instant:true, t:"공지 알림", d:"관리자가 게시판 글을 공지로 올리면 바로 알려 드려요", days:[0,1,2,3,4,5,6], hour:0},
  {k:"prayer",   mc:true, g:"주일 준비 (사회자)", dept:"social", t:"대표기도 미정",     d:"사회 맡은 주에 대표기도가 아직 비어 있으면",        days:[3,4], hour:12},
  {k:"hymn",     mc:true, g:"주일 준비 (사회자)", dept:"social", t:"헌금찬송 미정",     d:"사회 맡은 주에 헌금찬송이 아직 비어 있으면",        days:[3,4], hour:12},
  {k:"script",   mc:true, g:"주일 준비 (사회자)", dept:"social", t:"기도문 작성",       d:"사회 맡은 주에 묵도·헌금기도 문장이 아직 비어 있으면", days:[3,4], hour:12},
  {k:"mcDay",    mc:true, g:"주일 준비 (사회자)", dept:"social", t:"사회 차례 알림",    d:"내가 사회인 주에 미리 알려 드려요",                 days:[6],   hour:20},
  {k:"prayDay",  g:"주일 준비 (대표기도)", dept:"social", t:"대표기도 차례 알림", d:"내가 대표기도인 주에 미리 알려 드려요",              days:[6],   hour:20},
  {k:"fallback", g:"사회부", dept:"social", t:"사회자 대신 받기",   d:"사회자가 알림을 안 켰을 때 대표기도 미정 알림을 대신 받아요", days:[3,4], hour:12, edit:true},
  {k:"bdToday",  g:"챙김부", dept:"care",   t:"오늘 생일",         d:"고른 요일에 그날 생일인 사람이 있으면",              days:[0,1,2,3,4,5,6], hour:9},
  {k:"bdWeek",   g:"챙김부", dept:"care",   t:"이번 주 생일 미리보기", d:"앞으로 7일 안의 생일을 한 번에 알려 드려요",       days:[1], hour:9},
  {k:"join",     g:"관리자", admin:true, instant:true, t:"가입 신청 도착", d:"누가 가입을 신청하면 바로 알려 드려요 (보통 5분 안팎)", days:[0,1,2,3,4,5,6], hour:0},
  {k:"request",  g:"관리자", admin:true, instant:true, t:"수정 요청 도착", d:"멤버가 수정 요청을 보내면 바로 알려 드려요 (보통 5분 안팎)", days:[0,1,2,3,4,5,6], hour:0},
  {k:"expense",  g:"총무부", dept:"finance", edit:true, instant:true, t:"지출결의서 도착", d:"누가 지출결의서를 내면 바로 알려 드려요", days:[0,1,2,3,4,5,6], hour:0},
  {k:"expResult", g:"지출결의서", instant:true, t:"내 지출결의서 결과", d:"내가 낸 지출결의서가 승인·반려되면 바로 알려 드려요", days:[0,1,2,3,4,5,6], hour:0},
  {k:"chg_social",  g:"부서 변경 알림", dept:"social",  edit:true, instant:true, t:"사회부가 바뀌면", d:"다른 운영자가 일정·명단·기도제목을 고치면 알려 드려요", days:[0,1,2,3,4,5,6], hour:0},
  {k:"chg_care",    g:"부서 변경 알림", dept:"care",    edit:true, instant:true, t:"챙김부가 바뀌면", d:"다른 운영자가 생일·군입대 명단을 고치면 알려 드려요", days:[0,1,2,3,4,5,6], hour:0},
  {k:"chg_finance", g:"부서 변경 알림", dept:"finance", edit:true, instant:true, t:"총무부가 바뀌면", d:"다른 운영자가 장부를 고치면 알려 드려요", days:[0,1,2,3,4,5,6], hour:0},
  {k:"chg_leaders", g:"부서 변경 알림", dept:"leaders", edit:true, instant:true, t:"리더단이 바뀌면", d:"다른 운영자가 팀 명단을 고치면 알려 드려요", days:[0,1,2,3,4,5,6], hour:0},
];
const DAYS = ["일","월","화","수","목","금","토"];
const DAY_ORDER = [1,2,3,4,5,6,0];
const HOURS = Array.from({length:18},(_,i)=>i+6);   // 오전 6시 ~ 밤 11시
const fmtHour = h => h<12 ? `오전 ${h}시` : h===12 ? "낮 12시" : h<18 ? `오후 ${h-12}시` : `저녁 ${h-12}시`;
const daysText = ds => DAY_ORDER.filter(d=>ds.includes(d)).map(d=>DAYS[d]).join("·");
function normPrefs(p){
  p = p || {}; const o = { all: p.all!==false };
  for(const a of ALERTS){ const v = p[a.k];
    o[a.k] = (v && typeof v==="object")
      ? { on: v.on!==false, days: Array.isArray(v.days)&&v.days.length ? v.days.filter(d=>d>=0&&d<=6) : a.days, hour: Number.isInteger(v.hour) ? v.hour : a.hour }
      : { on: v!==false, days: [...a.days], hour: a.hour }; }
  return o;
}
function loadPrefs(){ try{ return normPrefs(JSON.parse(store.get("runners-push-prefs")||"{}")); }catch{ return normPrefs(); } }
const S = {
  approved:false, isOwner:false,
  push:{ token: store.get("runners-push-token")||"", prefs: loadPrefs() },
  member:null, memberReady:false, members:[], births:[], birthQ:"", posts:[], postSel:null, comments:[], myWeekKey:"", profiles:{}, profByName:{}, profDraft:null, teams:{}, tweeks:{}, ldSun:null, teamSel:null, histTeam:"all", ledger:[], lgYM:null, lgType:"all", lgQ:"", lgNew:"out", sumYear:null, requests:[], reqTab:"inbox", reqCat:"bug",
  dept: store.get("runners-dept") || "social",
  db:null, fbReady:false, authReady:false, canEdit:false, mode:"loading", user:null, installEvt:null,
  sermons:{}, weeks:[], people:[], topics:null, all:[], got:{p:false,w:false,s:false,m:false,b:false,r:false,l:false,t:false,o:false,e:false,a:false,v:false}, soldiers:[], events:[], expenses:[], expSel:null, expFiles:[], expDraft:null,
  schedYear:null, schedScrolled:false, peopleFilter:"all", peopleQ:"", scriptTab:"script",
  script:{date:null, honor:"형제님", prayer:"", book:"", ch:"", v1:"", v2:"", hymn:"", mukdo:"", offering:""}
};

/* ---------- 유틸 ---------- */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad = n => String(n).padStart(2,"0");
const iso = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const TODAY = iso(new Date());
const parse = s => { const [y,m,d] = s.split("-").map(Number); return new Date(y, m-1, d); };
const fmtShort = s => { const d=parse(s); return `${d.getMonth()+1}.${pad(d.getDate())}`; };
const fmtFull = s => { if(!s) return "기록 없음"; const d=parse(s); return `${d.getFullYear()}.${pad(d.getMonth()+1)}.${pad(d.getDate())}`; };
const fmtKo = s => { const d=parse(s); return `${d.getMonth()+1}월 ${d.getDate()}일`; };
const addDays = (s,n) => { const d=parse(s); d.setDate(d.getDate()+n); return iso(d); };
const dday = s => Math.round((parse(s)-parse(TODAY))/864e5);
const isOwnerUser = () => S.isOwner;
// 권한: 관리자 = 모든 부서·모든 권한 / 운영자 = 맡은 부서에서 관리자와 같은 권한 / 멤버 = 맡은 부서 보기만
const ALL_DEPTS = ["social","care","finance","leaders"];
const LEGACY_DEPTS = ["social","care"];   // 부서를 정하기 전에 승인된 예전 멤버 (총무부는 따로 열어 줘야 보여요)
const ROLE_NAME = { admin:"관리자", operator:"운영자", member:"멤버" };
const deptsOf = m => !m ? [] : (m.owner || m.role==="admin") ? [...ALL_DEPTS] : Array.isArray(m.depts) ? m.depts.filter(d=>ALL_DEPTS.includes(d)) : [...LEGACY_DEPTS];
// 부서별 권한: 관리자는 전부. 그 외에는 부서마다 없음·보기·운영 (모두 러너스는 기본으로 봐요)
const editOf = m => !m ? [] : (m.owner || m.role==="admin") ? [...ALL_DEPTS] : m.role==="operator" ? deptsOf(m) : [];
const viewOf = m => !m ? [] : (Array.isArray(m.view) ? m.view.filter(d=>ALL_DEPTS.includes(d)) : []);
const levelOf = (m, d) => editOf(m).includes(d) ? "edit" : viewOf(m).includes(d) ? "view" : "none";
const isPlainMember = () => S.approved && !S.isAdmin && !editOf(S.member).length && !viewOf(S.member).length;
// 홈의 "이번 주 출석"은 리더만: 팀 명단에 리더로 적힌 사람과 리더단 권한을 받은 사람 (관리자라도 리더가 아니면 숨겨요)
const isLeader = () => sees("leaders") && ((!S.isAdmin && levelOf(S.member,"leaders")!=="none") || (!!myName() && TEAMS.some(t=>S.teams[t.id]?.leader===myName())));
const sees = d => d==="home" ? S.approved : (S.isAdmin || (S.approved && levelOf(S.member, d)!=="none"));
const can = d => S.isAdmin || (S.approved && editOf(S.member).includes(d));
// 알림 목록은 내 부서에 맞는 것만: 사회자 알림은 사회부(보기·운영), 생일은 챙김부, 결의서 도착은 총무부 운영
const alertVisible = a => a.admin ? S.isAdmin : a.edit ? can(a.dept) : a.dept==="care" ? sees("care") : a.mc ? sees("social") : S.approved;
const myName = () => (S.member?.name || S.user?.displayName || "").trim();
const firstName = n => { n=(n||"").trim(); return /^[가-힣]{3}$/.test(n) ? n.slice(1) : n; };

const ICON = {
  chev:'<path d="m9 6 6 6-6 6"/>', down:'<path d="m6 9 6 6 6-6"/>', plus:'<path d="M12 5v14M5 12h14"/>',
  up:'<path d="m6 15 6-6 6 6"/>',
  shield:'<path d="M12 3.5 5 6v5.5c0 4.3 3 7.7 7 9 4-1.3 7-4.7 7-9V6z"/><path d="m9 12 2 2 4-4"/>',
  receipt:'<path d="M6 3.5h12a1 1 0 0 1 1 1V21l-2.5-1.6L14 21l-2-1.6L10 21l-2.5-1.6L5 21V4.5a1 1 0 0 1 1-1z"/><path d="M8.5 8h7M8.5 11.5h7M8.5 15h4"/>',
  home:'<path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  print:'<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>',
  image:'<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="m4 18 5-5 4 4 2.5-2.5L20 19"/>', x:'<path d="M18 6 6 18M6 6l12 12"/>',
  copy:'<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  doc:'<path d="M6 3h8.5L19 7.5V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5M8.5 13h7M8.5 17h5"/>',
  mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
  pray:'<path d="M12 4.5c-1.2 1.5-2 3.4-2 5.4V14l-3.6 3.6a1.5 1.5 0 0 0 0 2.1l.2.2c.6.6 1.5.6 2.1 0L12 16.6l3.3 3.3c.6.6 1.5.6 2.1 0l.2-.2a1.5 1.5 0 0 0 0-2.1L14 14V9.9c0-2-.8-3.9-2-5.4z"/>',
  book:'<path d="M3.5 5.5c2.5-1.2 5.5-1.2 8.5.8 3-2 6-2 8.5-.8V19c-2.5-1.2-5.5-1.2-8.5.8-3-2-6-2-8.5-.8z"/><path d="M12 6.3v13.5"/>',
  music:'<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  logout:'<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"/>',
  phone:'<rect x="6.5" y="2.5" width="11" height="19" rx="3"/><path d="M11 18.5h2"/>',
  users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.6 6.5-5.6s5.7 2 6.5 5.6M15.5 4.6a3.5 3.5 0 0 1 0 6.8M21.5 20c-.5-2.5-1.8-4.1-3.6-4.9"/>',
  check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  cake:'<path d="M4 20.5h16M5 20.5v-7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7"/><path d="M5 15.5c1.2 1 2.4 1 3.5 0s2.3-1 3.5 0 2.3 1 3.5 0 2.3-1 3.5 0M12 11.5v-3M12 5.6c.8-.6 1-1.5 0-2.6-1 1.1-.8 2 0 2.6z"/>',
  menu:'<path d="M4 6.5h16M4 12h16M4 17.5h16"/>',
  wallet:'<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18a1 1 0 0 1 1 1v2"/><rect x="4" y="7.5" width="16" height="12" rx="2.5"/><path d="M16 13.5h.01"/>',
  dl:'<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14"/>',
  grid:'<rect x="3.5" y="4.5" width="17" height="16" rx="2.5"/><path d="M3.5 9.5h17M8 3v3M16 3v3M8 13.5h.01M12 13.5h.01M16 13.5h.01M8 17h.01M12 17h.01"/>',
  download:'<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M4.5 15v3.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V15"/>',
  share:'<path d="M12 15V3.5M8 7.5l4-4 4 4"/><path d="M7 10.5H6a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5h-1"/>',
  plusSq:'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>',
  dots:'<circle cx="5.5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18.5" cy="12" r="1.6"/>',
  list:'<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  ext:'<path d="M8 16 16 8M9.5 8H16v6.5"/>',
  bell:'<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  heart:'<path d="M12 20s-7.5-4.6-7.5-10A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7.5 3c0 5.4-7.5 10-7.5 10z"/>',
  upload:'<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M4.5 15v3.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V15"/>',
  moon:'<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>'
};
const icon = (n, cls="") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
const SPARK = (x,y,s,o=1) => `<svg class="spark" style="left:${x};top:${y};width:${s}px;height:${s}px;opacity:${o}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0c.9 6.4 5.6 11.1 12 12-6.4.9-11.1 5.6-12 12-.9-6.4-5.6-11.1-12-12C6.4 11.1 11.1 6.4 12 0z"/></svg>`;
const GOOGLE = `<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;
const SHEEP = { heart:["img/sheep-heart.webp",537,479], wave:["img/sheep-wave.webp",455,215], pray:["img/sheep-pray.webp",242,343] };
const sheep = (k, cls="mascot") => `<img class="${cls}" src="${SHEEP[k][0]}" alt="" width="${SHEEP[k][1]}" height="${SHEEP[k][2]}" decoding="async">`;
const hue = name => { let h=0; for(const c of name||"") h=(h*31+c.charCodeAt(0))%360; return h; };
// 프로필: 사진·러너스 양·이모지·글자(색) 중 각자 고른 모양으로 이름 동그라미를 그려요
const PROFILE_HUES = [210, 250, 290, 330, 10, 35, 95, 160];
const PROFILE_EMOJI = ["🐑","🌱","🌸","🍀","☀️","🌙","⭐","🎵","📖","🙏","🔥","💙","🧡","☕","🐣","🌈"];
const profileOf = name => { const n=(name||"").trim(); return n ? S.profByName[n] : null; };
// 꾸민 프로필(사진·이모지·러너스 양)만 보여요. 이름 한 글자 기본 박스는 숨기고, 내 프로필·내 버튼(force)에서만 써요
function av(name, cls="", force=false){
  const p = profileOf(name); const h = Number.isFinite(p?.hue) ? p.hue : hue(name);
  if(p?.kind==="photo" && p.photo && (imgData(p.photo) || /^https:\/\/[a-z0-9.-]+\.googleusercontent\.com\//.test(p.photo))) return `<span class="av img ${cls}" aria-hidden="true"><img src="${esc(p.photo)}" alt=""></span>`;
  if(p?.kind==="sheep" && SHEEP[p.sheep]) return `<span class="av img sheep ${cls}" style="--h:${h}" aria-hidden="true"><img src="${SHEEP[p.sheep][0]}" alt=""></span>`;
  if(p?.kind==="emoji" && p.emoji) return `<span class="av emo ${cls}" style="--h:${h}" aria-hidden="true">${esc(p.emoji)}</span>`;
  if(!force && !/\b(lg|big)\b/.test(cls)) return "";
  return `<span class="av ${cls}" style="--h:${h}" aria-hidden="true">${esc((firstName(name)||"?")[0])}</span>`;
}

let toastT;
function toast(msg){
  clearTimeout(toastT);
  document.querySelectorAll(".toast").forEach(t=>t.remove());
  const t=document.createElement("div"); t.className="toast enter"; t.setAttribute("role","status"); t.textContent=msg;
  document.body.append(t); requestAnimationFrame(()=>requestAnimationFrame(()=>t.classList.remove("enter")));
  toastT=setTimeout(()=>{ t.classList.add("leave"); setTimeout(()=>t.remove(),180); },2600);
}
async function copy(text){
  try{ await navigator.clipboard.writeText(text); toast("복사했어요"); }
  catch{ const ta=document.createElement("textarea"); ta.value=text; document.body.append(ta); ta.select();
    try{ document.execCommand("copy"); toast("복사했어요"); }catch{ toast("복사가 막혀 있어요. 길게 눌러 직접 복사해 주세요"); } ta.remove(); }
}

/* ---------- 화면 모드 ---------- */
const isDark = () => document.documentElement.dataset.theme==="dark";
function setTheme(dark){
  if(dark) document.documentElement.dataset.theme="dark"; else delete document.documentElement.dataset.theme;
  try{ localStorage.setItem("runners-theme", dark?"dark":"light"); }catch{}
  document.getElementById("theme-color").content = dark ? "#0E131C" : "#FFFFFF";
  syncThemeButtons();
}
function syncThemeButtons(){
  document.querySelectorAll(".theme-toggle").forEach(b=>{
    b.querySelector(".sun")?.classList.toggle("off", isDark());
    b.querySelector(".moon")?.classList.toggle("off", !isDark());
    b.setAttribute("aria-label", isDark() ? "밝은 모드로 바꾸기" : "다크 모드로 바꾸기");
  });
}
const themeBtn = (cls="") => `<button class="icon-btn theme-toggle ${cls}" type="button" data-act="theme" aria-label="${isDark()?"밝은 모드로 바꾸기":"다크 모드로 바꾸기"}"><span class="swap" aria-hidden="true">${icon("sun", isDark()?"sun off":"sun")}${icon("moon", isDark()?"moon":"moon off")}</span></button>`;

/* ---------- 데이터 ---------- */
const blankWeek = date => ({date, event:"", mc:"", prayer:"", book:"", ch:"", v1:"", v2:"", hymn:"", title:"", lecture:"", mukdo:"", offering:""});
const LAST_GEN = `${+TODAY.slice(0,4)+2}-12-31`;
function mergedWeeks(){
  const map = new Map();
  for(const [date,sm] of Object.entries(S.sermons)) map.set(date, {...blankWeek(date), ...sm});
  for(const w of S.weeks){
    const o = {...(map.get(w.date)||blankWeek(w.date)), event:w.event||"", mc:w.mc||"", prayer:w.prayer||"", hymn:w.hymn||"", stored:true};
    if(w.mukdo) o.mukdo=w.mukdo; if(w.offering) o.offering=w.offering;
    map.set(w.date, o);
  }
  return [...map.values()];
}
function allWeeks(){
  const map = new Map(S.all.map(w=>[w.date,w]));
  const first = S.all.length ? S.all.reduce((m,w)=>w.date<m?w.date:m, S.all[0].date) : TODAY;
  const x = parse(first); x.setDate(x.getDate()+((7-x.getDay())%7)); let d = iso(x);
  while(d <= LAST_GEN){ if(!map.has(d)) map.set(d, blankWeek(d)); d = addDays(d,7); }
  return [...map.values()];
}
const sortedWeeks = () => allWeeks().sort((a,b)=>a.date.localeCompare(b.date));
const weekAt = date => allWeeks().find(w=>w.date===date) || blankWeek(date);
const isService = w => !w.event;
const nextService = () => sortedWeeks().find(w => w.date >= TODAY && isService(w));
function stats(people=S.people, weeks=S.weeks){
  const m = {};
  for (const p of people) m[p.name] = {last:p.last||"", next:""};
  for (const w of weeks){
    if(!w.prayer || !m[w.prayer]) continue;
    const s = m[w.prayer];
    if (w.date <= TODAY){ if (w.date > s.last) s.last = w.date; }
    else if (!s.next || w.date < s.next) s.next = w.date;
  }
  return m;
}
const status = p => p.excluded ? "excluded" : p.hold ? "hold" : "ok";
const statusChip = p => ({excluded:`<span class="chip bad">제외</span>`, hold:`<span class="chip warn">보류</span>`, ok:`<span class="chip ok">가능</span>`})[status(p)];
function candidates(people=S.people, weeks=S.weeks){
  const st = stats(people, weeks);
  return people.filter(p => status(p)==="ok" && !st[p.name].next)
    .map(p => ({p, last: st[p.name].last}))
    .sort((a,b)=>{
      const pa=(a.p.pinned&&a.p.priority)||9, pb=(b.p.pinned&&b.p.priority)||9; if(pa!==pb) return pa-pb;   // 직접 고정한 순위만 우선
      if(!a.last && b.last) return -1; if(a.last && !b.last) return 1;
      return a.last.localeCompare(b.last) || a.p.name.localeCompare(b.p.name,"ko");
    });
}
const openSlot = () => sortedWeeks().find(w => w.date >= TODAY && isService(w) && !w.prayer);
function mcPool(){ const s=new Set(); S.weeks.forEach(w=>w.mc&&s.add(w.mc)); return [...s]; }   // 사회자 이름은 일정 기록에서만 가져와요
function verseText(w){ if(!w||!w.book) return ""; let t=`${w.book}`; if(w.ch) t+=` ${w.ch}장`; if(w.v1) t+=` ${w.v1}절`; if(w.v2) t+=` – ${w.v2}절`; return t; }

/* ---------- 저장 ---------- */
async function write(fn, okMsg){
  if(!S.db){ toast("아직 연결 중이에요"); return false; }
  try{ await fn(); if(okMsg) toast(okMsg); try{ navigator.vibrate?.(8); }catch{} return true; }
  catch(e){ toast(e?.code==="permission-denied" ? "이 부서를 수정할 권한이 없어요" : "저장하지 못했어요. 잠시 후 다시 시도해 주세요"); return false; }
}
function opsOf(w, patch={}){
  const o = {date:w.date, event:w.event||"", mc:w.mc||"", prayer:w.prayer||"", hymn:w.hymn||""};
  const fsw = S.weeks.find(x=>x.date===w.date);
  if(fsw?.mukdo) o.mukdo=fsw.mukdo; if(fsw?.offering) o.offering=fsw.offering;
  return {...o, ...patch};
}
// 대표기도 1~3순위 정하기
//  · 기본: 가능한 사람 중 대표기도를 가장 오래 안 한 사람(기록 없는 사람 먼저)이 위로 — 매번 다시 계산
//  · 관리자가 직접 고정한 순위(pinned)는 그 자리 유지
//  · 순위에 있던 사람이 배정되면 순위를 기억(heldRank)했다가, 배정이 취소되면 그 자리로 복귀(고정)
//  · 'X'로 순위에서 뺀 사람(rankSkip)은 다음에 배정될 때까지 자동 순위에서 제외
function planPriorities(people, weeks, pinId=null, pinRank=null){
  const st = stats(people, weeks);
  const free = p => status(p)==="ok" && !st[p.name].next;
  const elig = p => free(p) && !p.rankSkip;
  const back = p => (p.heldRank||0)>0 && p.heldFor && p.heldFor>=TODAY && elig(p) && p.id!==pinId;
  const slots = [null,null,null], fixed = new Set();
  const put = (p, r) => {   // r번째 자리에 넣고, 원래 있던 고정 순위는 다음 빈자리로
    let cur = p, at = Math.min(Math.max(r,1),3)-1;
    while(cur && at<3){ const prev = slots[at]; slots[at] = cur; fixed.add(cur.id); cur = prev; at++; }
  };
  people.filter(p => p.pinned && (p.priority||0)>0 && elig(p) && p.id!==pinId && !back(p))
    .sort((a,b)=>a.priority-b.priority).slice(0,3).forEach((p,i) => { slots[i]=p; fixed.add(p.id); });   // 고정 순위는 순서를 지키며 위로 당김
  people.filter(back).sort((a,b)=>a.heldRank-b.heldRank).forEach(p => put(p, p.heldRank));
  const pin = pinId ? people.find(p=>p.id===pinId) : null;
  if(pin && pinRank>0 && free(pin)) put(pin, pinRank);
  const taken = new Set(slots.filter(Boolean).map(p=>p.id));
  const natural = people.filter(p => elig(p) && !taken.has(p.id) && !(pinId===p.id && !(pinRank>0)))
    .map(p => ({p, last: st[p.name].last}))
    .sort((a,b)=> (!a.last && b.last) ? -1 : (a.last && !b.last) ? 1 : a.last.localeCompare(b.last) || a.p.name.localeCompare(b.p.name,"ko"));
  for(let i=0, k=0; i<3; i++) if(!slots[i] && k<natural.length) slots[i] = natural[k++].p;
  const want = new Map(slots.map((p,i)=>p&&[p.id,i+1]).filter(Boolean));
  const out = [];
  for(const p of people){
    const patch = {}; const now = p.priority||0, next = want.get(p.id)||0;
    const pinned = next>0 && fixed.has(p.id);
    if(now!==next) patch.priority = next;
    if(!!p.pinned !== pinned) patch.pinned = pinned;
    if(now>0 && status(p)==="ok" && st[p.name].next){ patch.heldRank = now; patch.heldFor = st[p.name].next; }   // 순위에 있다가 배정됨 → 몇 순위였는지 기억
    else if((p.heldRank||0)>0 && (free(p) || !p.heldFor || p.heldFor<TODAY)){ patch.heldRank = 0; patch.heldFor = ""; }   // 돌아왔거나 이미 기도함
    if(p.rankSkip && (st[p.name].next || (pinId===p.id && pinRank>0))) patch.rankSkip = false;   // 배정되거나 다시 순위를 주면 제외 해제
    if(Object.keys(patch).length) out.push({id:p.id, ...patch});
  }
  return out;
}
async function applyPriorities(people, weeks, pinId, pinRank){
  for(const {id, ...patch} of planPriorities(people, weeks, pinId, pinRank)){ try{ await S.db.doc("people/"+id).update(patch); }catch{} }
}
async function assign(name, date){
  const body = opsOf(weekAt(date), {prayer:name});
  if(await write(()=>S.db.doc("weeks/"+date).set(body), `${fmtKo(date)} 대표기도: ${name}`))
    await applyPriorities(S.people, [...S.weeks.filter(w=>w.date!==date), body]);
}
async function clearRank(id){
  if(await write(()=>S.db.doc("people/"+id).update({priority:0, pinned:false, rankSkip:true}),"순위에서 뺐어요. 다음에 배정되면 다시 순위에 들어와요"))
    await applyPriorities(S.people.map(p=>p.id===id?{...p,priority:0,pinned:false,rankSkip:true}:p), S.weeks);
}
async function moveRank(id, dir){
  const p=S.people.find(x=>x.id===id); if(!p||!S.canEdit) return;
  const to=Math.max(1,Math.min(3,(p.priority||0)+dir)); if(to===p.priority) return;
  await applyPriorities(S.people, S.weeks, id, to);
}

/* ---------- 화면 조각 ---------- */
const head = (title, sub="", right="", eyebrow="") => `<div class="page-head"><div>${eyebrow?`<p class="eyebrow">${eyebrow}</p>`:""}<h1>${title}</h1>${sub?`<p class="sub">${sub}</p>`:""}</div>${right}</div>`;
const section = (title, body, link="") => `<section class="section"><div class="section-h"><h2>${title}</h2>${link}</div>${body}</section>`;
const empty = (title, text, k="wave", action="") => `<div class="empty">${sheep(k)}<strong>${title}</strong>${action}</div>`;
const datebox = d => `<span class="datebox"><span class="m">${parse(d).getMonth()+1}월</span><span class="d">${parse(d).getDate()}</span></span>`;
const person = (role, name) => name ? `<span class="person"><span><span class="role">${role}</span> ${esc(name)}</span></span>` : `<span class="person none">${role} 미정</span>`;

function weekRow(w, nx, opts={}){
  const past = w.date < TODAY, next = nx && w.date===nx.date;
  const verse = w.book ? `${esc(verseText(w))}${w.title?` · ${esc(w.title)}`:""}` : "";
  const body = w.event
    ? `<span class="t">${esc(w.event)}</span><span class="s">${verse || "러너스 예배 없음"}</span>`
    : `<span class="people">${person("사회",w.mc)}${person("기도",w.prayer)}</span>${verse?`<span class="s">${verse}</span>`:""}`;
  const act = S.canEdit ? `data-act="editWeek" data-date="${w.date}"` : (w.event ? "" : `data-act="openScript" data-date="${w.date}"`);
  const tag = act ? "button" : "div";
  const label = `${fmtKo(w.date)} ${w.event?esc(w.event):`사회 ${esc(w.mc)||"미정"}, 대표기도 ${esc(w.prayer)||"미정"}`}`;
  return `<${tag} ${tag==="button"?'type="button"':""} class="row ${past?"past":""} ${next?"is-next":""} ${w.event?"event":""}" ${act} ${opts.id?`id="${opts.id}"`:""} aria-label="${label}">
    ${datebox(w.date)}<span class="main">${body}</span>${act?icon("chev","chev"):""}</${tag}>`;
}

/* ---------- 로그인 ---------- */
// 아이디는 "아이디@id.anam1-runners.web.app" 꼴로 저장해요 (functions/login.js와 같게)
const ID_DOMAIN = "id.anam1-runners.web.app", ID_RE = /^[a-z0-9_]{4,20}$/;
const idMail = id => id.trim().toLowerCase()+"@"+ID_DOMAIN;
const loginIdOf = mail => (mail||"").endsWith("@"+ID_DOMAIN) ? mail.split("@")[0] : "";
const mailText = mail => loginIdOf(mail) ? `아이디 ${loginIdOf(mail)}` : (mail||"");
const hasPw = () => !!S.user?.providerData?.some(p=>p.providerId==="password");
const AUTH_ERR = { "auth/invalid-credential":"아이디나 비밀번호가 맞지 않아요", "auth/wrong-password":"아이디나 비밀번호가 맞지 않아요", "auth/user-not-found":"아이디나 비밀번호가 맞지 않아요", "auth/invalid-login-credentials":"아이디나 비밀번호가 맞지 않아요",
  "auth/email-already-in-use":"이미 쓰는 아이디예요", "auth/weak-password":"비밀번호를 8자 이상으로 적어 주세요", "auth/password-does-not-meet-requirements":"비밀번호를 더 길고 복잡하게 적어 주세요", "auth/too-many-requests":"여러 번 틀려서 잠시 막혔어요. 조금 뒤에 다시 해 주세요", "auth/operation-not-allowed":"아이디 로그인은 아직 준비 중이에요", "auth/network-request-failed":"인터넷 연결을 확인해 주세요", "auth/user-disabled":"사용이 중지된 계정이에요" };
const authErr = e => AUTH_ERR[e?.code] || (String(e?.code||"").startsWith("functions/") && e.code!=="functions/internal" && /[가-힣]/.test(e.message||"") ? e.message : "잠시 후 다시 시도해 주세요");
async function callFn(name, data){ const m = await import(SDK+"firebase-functions.js"); return (await m.httpsCallable(m.getFunctions(FB.app, "asia-northeast3"), name)(data)).data; }
const pwField = (id, label, ac) => `<label class="field"><span>${label}</span><input id="${id}" type="password" maxlength="100" autocomplete="${ac}"></label>`;
const idField = id => `<label class="field"><span>아이디</span><input id="${id}" maxlength="20" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="영문 소문자·숫자 4자 이상"></label>`;
function signupSheet(){
  openSheet("가입하기", `<form class="fields" data-enter="doSignup" onsubmit="return false">
    <label class="field"><span>이름 (일정에 적히는 이름과 똑같이)</span><input id="su-name" maxlength="20" autocomplete="name" spellcheck="false"></label>
    ${idField("su-id")}${pwField("su-pw","비밀번호 (8자 이상)","new-password")}${pwField("su-pw2","비밀번호 확인","new-password")}</form>`,
    `<button class="btn pri block" type="button" data-act="doSignup">가입 신청</button>`);
}
function loginSheet(){
  if(hasPw()) openSheet("비밀번호 바꾸기", `<form class="fields" data-enter="doChangePw" onsubmit="return false">
      <div class="field"><span>아이디</span><span class="readout">${esc(loginIdOf(S.user.email))}</span></div><input type="text" autocomplete="username" value="${esc(loginIdOf(S.user.email))}" hidden>
      ${pwField("cp-old","지금 비밀번호","current-password")}${pwField("su-pw","새 비밀번호 (8자 이상)","new-password")}${pwField("su-pw2","새 비밀번호 확인","new-password")}</form>`,
      `<button class="btn pri block" type="button" data-act="doChangePw">바꾸기</button>`);
  else openSheet("아이디 만들기", `<form class="fields" data-enter="doLinkId" onsubmit="return false">${idField("su-id")}${pwField("su-pw","비밀번호 (8자 이상)","new-password")}${pwField("su-pw2","비밀번호 확인","new-password")}</form>`,
      `<button class="btn pri block" type="button" data-act="doLinkId">만들기</button>`);
}
// 적은 값 확인: 문제가 있으면 그 칸으로 옮겨 주고 null
function readCred(needId){
  const bad = (id,msg)=>{ toast(msg); document.getElementById(id)?.focus(); return null; };
  const id = needId ? val("su-id").trim().toLowerCase() : "", pw = document.getElementById("su-pw")?.value||"";
  if(needId && !ID_RE.test(id)) return bad("su-id","아이디는 영문 소문자와 숫자로 4~20자예요");
  if(pw.length<8) return bad("su-pw","비밀번호를 8자 이상으로 적어 주세요");
  if(pw!==document.getElementById("su-pw2")?.value) return bad("su-pw2","비밀번호가 서로 달라요");
  return {id, pw};
}
async function idAction(a, t){
  if(!FB){ toast("아직 연결 중이에요"); return; }
  const A = FB.a; let run;
  if(a==="idLogin"){ const id=val("li-id").trim().toLowerCase(), pw=document.getElementById("li-pw")?.value||"";
    if(!id || !pw){ toast(id?"비밀번호를 적어 주세요":"아이디를 적어 주세요"); document.getElementById(id?"li-pw":"li-id")?.focus(); return; }
    if(!ID_RE.test(id)){ toast(AUTH_ERR["auth/invalid-credential"]); return; }
    run = ()=>A.signInWithEmailAndPassword(FB.auth, idMail(id), pw); }
  if(a==="doSignup"){ const name=val("su-name").replace(/\s+/g,""); if(!name){ toast("이름을 적어 주세요"); document.getElementById("su-name")?.focus(); return; }
    const c=readCred(true); if(!c) return; S.signupName=name;
    run = async()=>{ await A.createUserWithEmailAndPassword(FB.auth, idMail(c.id), c.pw); closeSheetQuiet(); }; }
  if(a==="doLinkId"){ const c=readCred(true); if(!c) return;
    run = async()=>{ await callFn("linkLogin", {id:c.id, password:c.pw});
      // 비밀번호가 생기면 예전 로그인 표가 만료돼서, 같은 계정으로 바로 다시 로그인해요
      const r = await A.signInWithEmailAndPassword(FB.auth, idMail(c.id), c.pw); S.user = r.user; closeSheet(); render(); toast("아이디를 만들었어요"); }; }
  if(a==="doChangePw"){ const old=document.getElementById("cp-old")?.value||""; if(!old){ toast("지금 비밀번호를 적어 주세요"); document.getElementById("cp-old")?.focus(); return; }
    const c=readCred(false); if(!c) return;
    run = async()=>{ const u=FB.auth.currentUser; await A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, old)); await A.updatePassword(u, c.pw); closeSheet(); toast("비밀번호를 바꿨어요"); }; }
  if(a==="resetPw"){ if(t.dataset.confirm!=="1"){ t.dataset.confirm="1"; t.textContent="지금 비밀번호는 못 쓰게 돼요. 한 번 더"; setTimeout(()=>{ if(document.contains(t) && !t.disabled){ t.dataset.confirm=""; t.textContent="임시 비밀번호 만들기"; } }, 4000); return; }
    run = async()=>{ const r = await callFn("resetPassword", {target:t.dataset.id}); const box=document.getElementById("m-temp"); if(!box) return;
      box.innerHTML = `<span class="readout">아이디 <b>${esc(r.id)}</b><br>임시 비밀번호 <b class="tnum">${esc(r.password)}</b></span><button class="btn" type="button" data-act="copyTemp">${icon("copy")}복사</button>`; box.dataset.copy = `러너스 아이디: ${r.id}\n임시 비밀번호: ${r.password}\n로그인한 뒤 더보기에서 비밀번호를 바꿔 주세요.`; }; }
  if(!run) return;
  const btn = t?.matches?.("button") ? t : document.querySelector(`[data-act="${a}"]`); if(btn){ if(btn.disabled) return; btn.disabled=true; }
  try{ await run(); }catch(e){ toast(a==="doChangePw" && ["auth/invalid-credential","auth/wrong-password","auth/invalid-login-credentials"].includes(e?.code) ? "지금 비밀번호가 맞지 않아요" : authErr(e)); }
  if(btn) btn.disabled=false;
}
function vLogin(){
  const ready = S.fbReady;
  return `<section class="login" aria-labelledby="login-title">
    ${SPARK("12%","16%",22)}${SPARK("82%","11%",30)}${SPARK("88%","38%",14,.8)}${SPARK("8%","52%",16,.8)}${SPARK("78%","70%",20)}
    ${themeBtn("theme-fab")}
    <span class="pillbadge">안암 1부 UBF</span>
    <h1 id="login-title" translate="no">러너스</h1>
    <p class="tag">진실됨으로 하나님께 나아가자<br>주일 예배 준비를 한곳에서</p>
    ${sheep("heart")}
    <form class="idform" data-enter="idLogin" onsubmit="return false">
      <input id="li-id" aria-label="아이디" placeholder="아이디" maxlength="20" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false">
      <input id="li-pw" type="password" aria-label="비밀번호" placeholder="비밀번호" maxlength="100" autocomplete="current-password">
      <button class="btn pri block" type="button" data-act="idLogin" ${ready?"":"disabled"}>${ready?"로그인":"연결하는 중…"}</button>
    </form>
    <p class="or"><span>또는</span></p>
    <button class="gbtn" type="button" data-act="login" ${ready?"":"disabled"}>${GOOGLE}Google로 로그인</button>
    <button class="link-btn signup" type="button" data-act="signup" ${ready?"":"disabled"}>아이디로 가입하기</button>
    <a class="gate-privacy" href="privacy.html" target="_blank" rel="noopener">개인정보 처리 안내</a>
  </section>`;
}

/* ---------- 승인 대기 ---------- */
function vPending(){
  const m = S.member||{}; const rejected = m.status==="rejected";
  return `<section class="login" aria-labelledby="pend-title">
    ${SPARK("12%","16%",22)}${SPARK("82%","11%",30)}${SPARK("8%","52%",16,.8)}${SPARK("78%","70%",20)}
    ${themeBtn("theme-fab")}
    <span class="pillbadge">${rejected?"가입 안내":"가입 신청 완료"}</span>
    <h1 id="pend-title" class="pend-h">${rejected?"승인되지 않았어요":"승인을 기다리고 있어요"}</h1>
    <p class="tag">${rejected?"러너스 관리자에게 문의해 주세요.":"관리자가 승인하면 이 화면이 바로 열려요.<br>앱을 닫아도 괜찮아요."}</p>
    ${sheep(rejected?"pray":"wave")}
    ${rejected?"":`<div class="pend-card">
      <label class="field"><span>러너스에서 쓰는 이름 (일정에 적히는 이름과 똑같이)</span>
        <input id="pend-name" name="name" autocomplete="name" spellcheck="false" maxlength="20" value="${esc(m.name||"")}"></label>
      <button class="btn pri block" type="button" data-act="savePendName">이름 저장</button>
      <span class="hint">${esc(mailText(S.user?.email))}</span>
    </div>`}
    <button class="btn" type="button" data-act="logout">${icon("logout")}다른 계정으로 로그인</button>
  </section>`;
}

/* ---------- 멤버 관리 ---------- */
const pendingCount = () => S.members.filter(m=>m.status==="pending").length;
const roleChip = m => m.owner ? `<span class="chip acc plain">최고 관리자</span>` : m.role==="admin" ? `<span class="chip acc plain">관리자</span>` : editOf(m).length ? `<span class="chip ok plain">운영자</span>` : `<span class="chip mute plain">멤버</span>`;
function accessText(edit, view){
  const n = ds => ds.map(d=>DEPTS[d].name.replace(/부$|단$/,m=>m)).join("·");
  const parts = []; if(edit.length) parts.push(`${n(edit)} 운영`); if(view.length) parts.push(`${n(view)} 보기`);
  return parts.length ? `러너스 + ${parts.join(" · ")}` : "러너스만";
}
const deptLine = m => (m.owner||m.role==="admin") ? "모든 부서" : accessText(editOf(m), viewOf(m));
function vMembers(){
  if(!S.got.m) return skeleton();
  const by = st => S.members.filter(m=>m.status===st).sort((a,b)=>(a.name||"").localeCompare(b.name||"","ko"));
  const pend = by("pending"), ok = by("approved"), rej = by("rejected");
  const row = (m, acts) => `<div class="row">${av(m.name||m.email)}<span class="main"><span class="t">${esc(m.name||"(이름 없음)")} ${roleChip(m)}</span><span class="s">${esc(mailText(m.email))}</span></span>${acts}</div>`;
  return `${head("멤버 관리", `멤버 ${ok.length}명${pend.length?` · 승인 대기 ${pend.length}명`:""}`)}
    ${pend.length?section("승인 대기", `<div class="card list">${pend.map(m=>row(m, `<span class="acts">
        <button class="btn sm danger" type="button" data-act="rejectMember" data-id="${m.id}">거절</button>
        <button class="btn sm pri" type="button" data-act="editMember" data-id="${m.id}">${icon("check")}권한 정하고 승인</button></span>`)).join("")}</div>`):""}
    ${section("멤버", `<div class="card list">${ok.map(m=>`<button type="button" class="row" data-act="editMember" data-id="${m.id}" aria-label="${esc(m.name)} 편집">${av(m.name||m.email)}<span class="main"><span class="t">${esc(m.name||"(이름 없음)")} ${roleChip(m)}</span><span class="s">${deptLine(m)} · ${esc(mailText(m.email))}</span></span>${icon("chev","chev")}</button>`).join("")||`<p class="note" style="padding:16px">아직 승인한 멤버가 없어요</p>`}</div>`)}
    ${rej.length?section("거절함", `<div class="card list">${rej.map(m=>row(m, `<span class="acts">
        <button class="btn sm" type="button" data-act="deleteMember" data-id="${m.id}">기록 지우기</button>
        <button class="btn sm" type="button" data-act="editMember" data-id="${m.id}">승인</button></span>`)).join("")}</div>`):""}`;
}
function memberSheet(id){
  const m = S.members.find(x=>x.id===id); if(!m) return; const owner = !!m.owner; const approving = m.status!=="approved";
  const admin = m.role==="admin";
  const LV = [["none","없음"],["view","보기"],["edit","운영"]];
  openSheet(approving ? `${esc(m.name||m.email)} 승인` : esc(m.name||m.email), `<div class="fields">
    <label class="field"><span>이름 (일정에 적힌 이름과 똑같이)</span><input id="m-name" name="name" maxlength="20" autocomplete="off" spellcheck="false" value="${esc(m.name||"")}"></label>
    <div class="field"><span class="lab" id="lab-role">권한</span>${owner?`<span class="readout">최고 관리자 (바꿀 수 없어요)</span>`:`
      <div class="seg" role="radiogroup" aria-labelledby="lab-role">
        <button type="button" role="radio" data-act="mAdmin" data-v="0" aria-pressed="${!admin}" aria-checked="${!admin}">일반</button>
        <button type="button" role="radio" data-act="mAdmin" data-v="1" aria-pressed="${admin}" aria-checked="${admin}">관리자</button></div>`}</div>
    ${owner?"":`<div class="field" id="m-depts-wrap" ${admin?"hidden":""}><span class="lab">부서별 권한</span>
      <div class="lv-list">${ALL_DEPTS.map(d=>{ const lv = approving && !m.view && m.role!=="operator" ? "none" : levelOf(m, d); return `
        <div class="lv-row" data-dept="${d}"><span class="set-ic" style="--c:${DEPTS[d].color}">${icon(DEPTS[d].icon)}</span><b>${DEPTS[d].name}</b>
          <div class="seg mini" role="radiogroup" aria-label="${DEPTS[d].name} 권한">${LV.map(([v,l])=>`<button type="button" role="radio" data-act="mLevel" data-d="${d}" data-v="${v}" aria-pressed="${lv===v}" aria-checked="${lv===v}">${l}</button>`).join("")}</div></div>`; }).join("")}</div>
      <p class="lv-sum" id="m-sum"></p></div>`}
    <div class="field"><span>${loginIdOf(m.email)?"아이디":"이메일"}</span><span class="readout">${esc(loginIdOf(m.email)||m.email)}</span></div>
    ${owner || (admin && !S.isOwner) ? "" : `<div class="field"><span>비밀번호를 잊었을 때</span><div id="m-temp"><button class="btn" type="button" data-act="resetPw" data-id="${m.id}">임시 비밀번호 만들기</button></div></div>`}</div>`,
    owner ? `<button class="btn pri block" type="button" data-act="saveMember" data-id="${m.id}">저장</button>`
    : approving ? `<button class="btn danger" type="button" data-act="rejectMember" data-id="${m.id}">거절</button><button class="btn pri" type="button" data-act="saveMember" data-id="${m.id}" data-approve="1">${icon("check")}승인</button>`
    : `<button class="btn danger" type="button" data-act="rejectMember" data-id="${m.id}">내보내기</button><button class="btn pri" type="button" data-act="saveMember" data-id="${m.id}">저장</button>`);
  syncDeptPick();
}
function readAccess(){
  const admin = document.querySelector('[data-act="mAdmin"][aria-pressed="true"]')?.dataset.v==="1";
  const edit=[], view=[];
  document.querySelectorAll(".lv-row").forEach(r=>{ const v=r.querySelector('[aria-pressed="true"]')?.dataset.v; if(v==="edit") edit.push(r.dataset.dept); else if(v==="view") view.push(r.dataset.dept); });
  return {admin, edit, view};
}
function syncDeptPick(){
  const wrap = document.getElementById("m-depts-wrap"); if(!wrap) return;
  const a = readAccess(); wrap.hidden = a.admin;
  const sum = document.getElementById("m-sum"); if(sum) sum.textContent = accessText(a.edit, a.view);
}

/* ---------- 홈 ---------- */
function vDash(){
  const nx = nextService();
  const up = sortedWeeks().filter(w=>w.date>=TODAY).slice(0,5);
  const year = TODAY.slice(0,4);
  const mc = {}; S.weeks.filter(w=>w.date.startsWith(year)&&w.mc&&!w.event).forEach(w=>mc[w.mc]=(mc[w.mc]||0)+1);
  const mcArr = Object.entries(mc).sort((a,b)=>b[1]-a[1]); const mcMax = Math.max(1,...mcArr.map(x=>x[1]));
  const tile = (ic,k,v,full=false) => `<div class="tile ${full?"full":""}"><span class="ic">${icon(ic)}</span><div><div class="k">${k}</div><div class="v ${v?"":"none"}">${v||"아직 미정"}</div></div></div>`;
  const name = firstName(myName());
  const hero = nx ? `
    <section class="hero" aria-label="다가오는 예배">
      ${SPARK("52%","16px",20)}${SPARK("45%","74px",11)}${SPARK("10px","calc(100% - 110px)",14,.8)}
      <div class="hero-top">
        <div class="eyebrow">다가오는 예배</div>
        <div class="date">${fmtKo(nx.date)}</div>
        <div class="meta"><span>${dday(nx.date)===0?"오늘":`D-${dday(nx.date)}`}</span><span>${SVC_TIME}</span></div>
        ${sheep("heart","hero-sheep")}
      </div>
      <div class="tiles">
        ${tile("mic","사회", esc(nx.mc))}${tile("pray","대표기도", esc(nx.prayer))}
        ${tile("book","본문", nx.book?`${esc(verseText(nx))}${nx.title?`<small>${esc(nx.title)}</small>`:""}`:"", true)}
        ${tile("music","헌금찬송", nx.hymn?`찬송가 <span class="tnum">${esc(nx.hymn)}</span>장`:"", true)}
      </div>
      <div class="hero-actions">
        <a class="btn pri" href="#script" data-act="openScript" data-date="${nx.date}">${icon("doc")}사회 원고</a>
        ${S.canEdit?`<button class="btn" type="button" data-act="editWeek" data-date="${nx.date}">${icon("edit")}배정 수정</button>`:""}
      </div>
    </section>` : `<div class="card">${empty("앞으로 잡힌 예배가 없어요","모든 주일이 행사로 잡혀 있어요.","wave",`<a class="btn" href="#schedule">일정 보기</a>`)}</div>`;
  const upcoming = section("다가오는 주일", `<div class="card list">${up.map(w=>weekRow(w,nx)).join("")}</div>`, `<a class="link" href="#schedule">주일 배정표${icon("chev")}</a>`);
  const ranks = S.canEdit && S.got.p ? section("대표기도 순서", rankBoard(), `<a class="link" href="#people">대표기도 명단${icon("chev")}</a>`) : "";
  const bars = section(`${year} 사회 횟수 <small class="sec-note">올해 배정 포함</small>`, `<div class="card"><div class="bars">${mcArr.map(([n,c])=>`<div class="bar"><span class="who">${av(n,"sm")}${esc(n)}</span><div class="track" role="img" aria-label="${esc(n)} ${c}회"><div class="fill" style="width:${c/mcMax*100}%"></div></div><span class="n">${c}</span></div>`).join("")||`<p class="note">기록이 없어요</p>`}</div></div>`);
  const pendBanner = S.isAdmin && pendingCount() ? `<a class="notice-line" href="#members">${icon("users")}<span>가입 신청 <b>${pendingCount()}명</b></span>${icon("chev","chev")}</a>` : "";
  return `${head(nx?`${fmtKo(nx.date)} 예배 준비`:"예배 준비", "", "", name?`${esc(name)}님, 반가워요`:"반가워요")}${pendBanner}${hero}<div class="cols"><div>${upcoming}</div><div>${ranks}${bars}</div></div>`;
}

/* ---------- 일정 ---------- */
function vSchedule(){
  const nx=nextService(); const all=sortedWeeks();
  const years=[...new Set(all.map(w=>w.date.slice(0,4)))].sort();
  if(!S.schedYear || !years.includes(S.schedYear)) S.schedYear = years.includes(TODAY.slice(0,4)) ? TODAY.slice(0,4) : years[years.length-1];
  const y=S.schedYear; const ws=all.filter(w=>w.date.startsWith(y));
  const svc=ws.filter(isService); const filled=svc.filter(w=>w.mc&&w.prayer).length;
  const byMonth = {}; ws.forEach(w=>{ const m=+w.date.slice(5,7); (byMonth[m] ||= []).push(w); });
  const soon = all.filter(w=>isService(w) && w.date>=TODAY && w.date<=addDays(TODAY,28) && (!w.mc||!w.prayer));
  const gap = w => [!w.mc?"사회":"", !w.prayer?"대표기도":""].filter(Boolean).join("·");
  const soonLine = soon.length ? `<div class="soon-line warn">${icon("bell")}<span>다가오는 4주 <b>미정 ${soon.length}건</b></span></div>
    <div class="soon-list">${soon.map(w=>`<${S.canEdit?`button type="button" data-act="editWeek" data-date="${w.date}"`:"div"} class="soon-chip"><b class="tnum">${fmtKo(w.date)}</b><span>${gap(w)} 미정</span>${S.canEdit?icon("edit"):""}</${S.canEdit?"button":"div"}>`).join("")}</div>`
    : `<div class="soon-line ok">${icon("check")}<span>다가오는 4주 배정이 모두 끝났어요</span></div>`;
  return `${head("주일 배정표", `${y}년 예배 ${svc.length}번 중 ${filled}번 배정을 마쳤어요`)}${soonLine}
    <div class="year-bar"><div class="seg" role="group" aria-label="연도">${years.map(k=>`<button type="button" data-act="schedYear" data-v="${k}" aria-pressed="${y===k}">${k}년</button>`).join("")}</div></div>
    <div class="section" style="gap:0">${Object.entries(byMonth).map(([m,list])=>`
      <div class="month-h"><span>${m}월</span></div>
      <div class="card list">${list.map(w=>weekRow(w,nx,{id:nx&&w.date===nx.date?"next-row":""})).join("")}</div>`).join("")}</div>`;
}

/* ---------- 명단 ---------- */
function rankBoard(){
  const st=stats(); const slot=openSlot();
  const ranked=[1,2,3].map(r=>S.people.find(p=>p.priority===r && status(p)==="ok" && !st[p.name].next)||null);
  const gaps = ranked.some(x=>!x) && candidates().length>ranked.filter(Boolean).length;
  return `<div class="card list rank-list">${ranked.map((p,i)=>{ const r=i+1;
      if(!p) return `<div class="row"><span class="medal"><span class="av" style="--h:220;opacity:.5">?</span><b>${r}</b></span><span class="main"><span class="t" style="color:var(--muted)">비어 있음</span><span class="s">추천할 사람이 없어요</span></span>
        ${S.canEdit&&gaps&&i===ranked.findIndex(x=>!x)?`<button class="btn sm" type="button" data-act="rankFill">채우기</button>`:""}</div>`;
      const last=st[p.name].last;
      return `<div class="row"><span class="medal ${r===1?"first":""}">${av(p.name)}<b>${r}</b></span>
        <span class="main"><span class="t">${esc(p.name)}${p.pinned?` <span class="chip acc plain">고정</span>`:""}</span><span class="s">${last?`마지막 ${fmtFull(last)}`:"아직 기록 없음"}</span></span>
        ${S.canEdit?`<span class="acts">
          ${r===1&&slot?`<button class="btn sm pri" type="button" data-act="assign" data-name="${esc(p.name)}" data-date="${slot.date}">${fmtKo(slot.date)}에 배정하기</button>`:""}
          ${r>1?`<button class="btn icon sm" type="button" data-act="rankUp" data-id="${p.id}" aria-label="${esc(p.name)} 순위 올리기">${icon("up")}</button>`:""}
          <button class="btn icon sm" type="button" data-act="rankClear" data-id="${p.id}" aria-label="${esc(p.name)} 순위에서 빼기">${icon("x")}</button></span>`:""}
      </div>`;}).join("")}</div>`;
}
function vPeople(){
  const st=stats(); const f=S.peopleFilter; const q=S.peopleQ.trim();
  let ps=[...S.people].filter(p=>(f==="all"||status(p)===f)&&(!q||p.name.includes(q)));
  ps.sort((a,b)=>{ const sa={ok:0,hold:1,excluded:2}; return sa[status(a)]-sa[status(b)] || (st[a.name].last||"").localeCompare(st[b.name].last||"") || a.name.localeCompare(b.name,"ko"); });
  const cnt=k=>S.people.filter(p=>k==="all"||status(p)===k).length;
  return `${head("대표기도 명단", `가능 ${cnt("ok")} · 보류 ${cnt("hold")} · 제외 ${cnt("excluded")}`,
      `<button class="btn pri" type="button" data-act="editPerson">${icon("plus")}추가</button>`)}
    ${section("다음 순서", rankBoard())}
    <section class="section">
      <label class="sr-only" for="pq">이름 검색</label>
      <input id="pq" type="search" name="q" placeholder="이름으로 찾기…" autocomplete="off" autocapitalize="none" autocorrect="off" enterkeyhint="search" spellcheck="false" value="${esc(S.peopleQ)}">
      <div class="seg" role="group" aria-label="상태">${[["all","전체"],["ok","가능"],["hold","보류"],["excluded","제외"]].map(([k,l])=>`<button type="button" data-act="peopleFilter" data-v="${k}" aria-pressed="${f===k}">${l}</button>`).join("")}</div>
      <div class="card list">${ps.map(p=>{ const s=st[p.name]; return `
        <button type="button" class="row" data-act="editPerson" data-id="${p.id}" aria-label="${esc(p.name)} 편집">
          ${av(p.name)}
          <span class="main"><span class="t">${esc(p.name)} ${p.priority?`<span class="chip acc plain">${p.priority}순위</span>`:""}</span>
          <span class="s">${s.next?`${fmtShort(s.next)} 대표기도 예정`:s.last?`마지막 ${fmtFull(s.last)}`:"기록 없음"}${p.note?` · ${esc(p.note)}`:""}</span></span>
          ${statusChip(p)}${icon("chev","chev")}</button>`;}).join("") || empty("찾는 사람이 없어요","검색어나 상태 필터를 바꿔 보세요.","wave",`<button class="btn" type="button" data-act="resetPeople">필터 지우기</button>`)}</div>
    </section>`;
}

/* ---------- 원고 ---------- */
// 챙김부 생일 명단의 구분(목자·형제·자매)으로 대표기도자 호칭을 자동으로 맞춰요
const ROLE_HONOR = { "목자":"목자님", "형제":"형제님", "자매":"자매님" };
const roleOf = name => { const n=(name||"").replace(/\s/g,""); return n ? (S.births.find(b=>(b.name||"").replace(/\s/g,"")===n)?.role||"") : ""; };
const honorOf = name => ROLE_HONOR[roleOf(name)] || "";
function syncScript(date){
  const w = weekAt(date); const sc=S.script;
  Object.assign(sc, {date, prayer:w.prayer||"", book:w.book||"", ch:w.ch||"", v1:w.v1||"", v2:w.v2||"", hymn:w.hymn||"", mukdo:w.mukdo||"", offering:w.offering||""});
  const h = honorOf(sc.prayer); if(h) sc.honor = h;
}
function buildScript(){
  const sc=S.script; const ph = t => `[${t}]`;
  const verse = !sc.book ? ph("본문 미정")
    : !sc.v1 ? `${sc.book} ${sc.ch||ph("장")}장`
    : !sc.v2 ? `${sc.book} ${sc.ch||ph("장")}장 ${sc.v1}절`
    : `${sc.book} ${sc.ch||ph("장")}장 ${sc.v1}절부터 ${sc.v2}절까지`;
  return [
    {no:1,t:"묵도",cue:"14:00 정각 단상 · 하이예스 연습 중이면 양해 구하고 중지",p:`다함께 묵도하심으로 예배를 준비하시겠습니다. (묵도 반주)\n감사하신 하나님 아버지, 한주간 은혜 베풀어 주시고 이렇게 한자리에 예배 드리러 오게 하심에 감사합니다. ${sc.mukdo||ph("지난주 말씀 기반 기도")}\n이 시간 예배를 통해 하나님 홀로 영광 받으시길 기도합니다. 감사하며 예수님의 이름으로 기도하였습니다. (퇴장)`},
    {no:2,t:"하이예스",cue:"사회자 역할 없음",p:""},
    {no:3,t:"사도신경",cue:"경배곡 끝날 즈음 단상 대기 · 찬양 완전히 끝난 뒤 진행",p:"다함께 사도신경으로 신앙고백하시겠습니다. 시작"},
    {no:4,t:"대표기도",cue:"",p:`모두 자리에 앉으시겠습니다. 예배를 위해 ${sc.prayer||ph("대표기도자")} ${sc.honor}께서 대표기도해주시겠습니다.`},
    {no:5,t:"말씀봉독",cue:"",p:`오늘 본문 말씀을 읽겠습니다. 말씀은 ${verse}입니다. 저와 여러분이 한절씩 교독하겠습니다.`},
    {no:6,t:"메시지",cue:"",p:"이창무 목자님께서 말씀을 전해주시겠습니다."},
    {no:7,t:"헌금찬송",cue:"",p:`다함께 찬송가 ${sc.hymn||ph("OO")}장을 부르시겠습니다. 부르시는 가운데 준비하신 헌금을 드리겠습니다.`},
    {no:8,t:"헌금기도",cue:"",p:`드리신 헌금을 위해 잠시 기도하겠습니다. ${sc.offering||ph("오늘 말씀 참고 멘트")}\n이시간 지난 한주간 주신 은혜와 오늘 말씀에 감사하여 작은 예물을 드렸습니다. 이 예물을 기뻐 받아주시고 오병이어로 축사하셔서 성서한국과 세계선교 역사에 귀하게 사용되기를 기도합니다. 감사하며 예수님의 이름으로 기도하였습니다.`},
    {no:9,t:"광고",cue:"",p:"이창무 목자님께서 광고와 기도제목을 나눠주시겠습니다."},
  ];
}
const scriptText = (full=true) => buildScript().filter(s=>full||s.p).map(s=>`${s.no}. ${s.t}${full&&s.cue?` (${s.cue})`:""}${s.p?"\n"+(full?s.p:s.p.replace(/\s*\([^)]{1,20}\)/g,"")):""}`).join("\n\n");
const hl = t => esc(t).replace(/\[([^\]]+)\]/g,'<mark>$1</mark>').replace(/\(([^)]{1,20})\)/g,'<span class="dir">$1</span>').replace(/\n/g,"<br>");
const stepsHtml = () => buildScript().map(s=>`<div class="step ${s.p?"":"quiet"}"><span class="dot">${s.no}</span><div><h3>${s.t}</h3>${s.cue?`<span class="cue">${esc(s.cue)}</span>`:""}${s.p?`<p>${hl(s.p)}</p>`:""}</div></div>`).join("");
function vScript(){
  const nx = nextService();
  const services = sortedWeeks().filter(w=>isService(w) && w.date>=addDays(TODAY,-84) && w.date<=addDays(TODAY,182));
  if(!S.script.date){ if(nx) syncScript(nx.date); else if(services.length) syncScript(services[services.length-1].date); }
  const sc=S.script; const cw = sc.date?weekAt(sc.date):null;
  const prev = sc.date?sortedWeeks().filter(w=>w.date<sc.date && w.book).pop():null;
  const ppl = S.people.filter(p=>!p.excluded).map(p=>p.name).sort((a,b)=>a.localeCompare(b,"ko"));
  const blanks = (scriptText().match(/\[[^\]]+\]/g)||[]).length; const miss = scriptMissing();
  const tab = S.scriptTab;
  const missBar = miss.length ? `<div class="miss-bar"><span>남은 칸</span>${miss.map(([l,id])=>`<button type="button" class="miss-chip" data-act="scriptGo" data-id="${id}">${l}${icon("chev")}</button>`).join("")}</div>`
    : `<div class="miss-bar done">${icon("check")}<span>모든 칸이 채워졌어요</span></div>`;
  return `${head("사회 원고", cw?.title?`${esc(verseText(cw))} · ${esc(cw.title)}`:"", sheep("pray"))}
    <label class="sr-only" for="s-date">주일 선택</label>
    <div class="select-wrap"><select id="s-date" name="date">${services.map(w=>`<option value="${w.date}" ${w.date===sc.date?"selected":""}>${fmtFull(w.date)}${w.date===nx?.date?" · 다음 예배":""}</option>`).join("")}</select>${icon("down")}</div>
    <div class="seg" role="tablist" aria-label="원고 보기 방식">
      <button type="button" role="tab" data-act="scriptTab" data-v="script" aria-selected="${tab==="script"}">원고 보기</button>
      <button type="button" role="tab" data-act="scriptTab" data-v="input" aria-selected="${tab==="input"}">내용 고치기</button>
    </div>
    ${missBar}
    ${tab==="script"?`
    <div class="card">
      <div class="copybar"><span class="s">${blanks?`노란 칸 <b>${blanks}곳</b> · 위 '남은 칸'을 누르면 바로 적을 수 있어요`:"복사해서 카톡에 붙여 넣으세요"}</span>
        <span class="copy2"><button class="btn sm pri" type="button" data-act="copyScript">${icon("copy")}진행 지시 포함 복사</button><button class="btn sm" type="button" data-act="copyScript" data-v="read">낭독문만 복사</button></span></div>
      <div class="timeline">${stepsHtml()}</div>
    </div>`:`
    <div class="card fields">
      <div class="field-row">
        <label class="field"><span>대표기도자</span><input id="s-prayer" name="prayer" list="dl-people" autocomplete="off" value="${esc(sc.prayer)}"></label>
        <label class="field"><span>호칭</span><select id="s-honor" name="honor">${["형제님","자매님","목자님"].map(h=>`<option ${sc.honor===h?"selected":""}>${h}</option>`).join("")}</select></label>
      </div>
      <div class="field"><span class="lab" id="lab-verse">본문 · 책 / 장 / 시작절 / 끝절</span><div class="verse" role="group" aria-labelledby="lab-verse">
        <input id="s-book" name="book" aria-label="책" placeholder="로마서" autocomplete="off" value="${esc(sc.book)}">
        <input id="s-ch" name="ch" aria-label="장" inputmode="numeric" placeholder="장" autocomplete="off" value="${esc(sc.ch)}">
        <input id="s-v1" name="v1" aria-label="시작 절" inputmode="numeric" placeholder="절" autocomplete="off" value="${esc(sc.v1)}">
        <input id="s-v2" name="v2" aria-label="끝 절" placeholder="절" autocomplete="off" value="${esc(sc.v2)}"></div></div>
      <div class="field-row">
        <label class="field"><span>헌금찬송 (장)</span><input id="s-hymn" name="hymn" inputmode="numeric" autocomplete="off" value="${esc(sc.hymn)}"></label>
        <div class="field"><span>지난주 본문</span><span class="readout">${prev?`${fmtShort(prev.date)} · ${esc(verseText(prev))}`:"기록 없음"}</span></div>
      </div>
      <label class="field"><span>묵도 · 지난주 말씀 기반 기도</span><textarea id="s-mukdo" name="mukdo" rows="6" placeholder="지난주 말씀을 떠올리며 감사와 간구를 적어 주세요">${esc(sc.mukdo)}</textarea></label>
      <label class="field"><span>헌금기도 · 오늘 말씀 참고 멘트</span><textarea id="s-offering" name="offering" rows="3" placeholder="오늘 말씀을 통해 …">${esc(sc.offering)}</textarea></label>
      ${S.canEdit?`<div class="field"><button class="btn block pri" type="button" data-act="saveLines">묵도·헌금기도 저장</button></div>`:""}
    </div>
    <datalist id="dl-people">${ppl.map(n=>`<option value="${esc(n)}">`).join("")}</datalist>`}`;
}

/* ---------- 더보기 ---------- */
function vMore(){
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const u = S.user;
  const setRow = (c, ic, t, s, right="", act="") => `<${act?"button":"div"} ${act?`type="button" ${act}`:""} class="row"><span class="set-ic" style="--c:${c}">${icon(ic)}</span><span class="main"><span class="t">${t}</span>${s?`<span class="s" style="white-space:normal">${s}</span>`:""}</span>${right}</${act?"button":"div"}>`;
  const noDept = !ALL_DEPTS.some(sees);
  return `${head("더보기")}
    <button type="button" class="card profile-card" data-act="editProfile" aria-label="내 프로필 꾸미기"><div class="profile">${av(myName()||u?.email||"?","lg")}<div class="main"><div class="t">${esc(myName()||"러너스 멤버")}</div><div class="s">${esc(S.profiles[S.user?.uid]?.bio || mailText(u?.email))}</div></div>${isOwnerUser()?`<span class="chip acc">최고 관리자</span>`:`<span class="chip ${S.isAdmin||editOf(S.member).length?"acc":"mute"}">${S.isAdmin?"관리자":editOf(S.member).length?"운영자":"멤버"}</span>`}${icon("chev","chev")}</div></button>
    ${section("설정", `<div class="card list">
      ${setRow("#5B6CF0","moon","화면 모드","",`<div class="seg mini" role="group" aria-label="화면 모드"><button type="button" data-act="themeSet" data-v="light" aria-pressed="${!isDark()}">밝게</button><button type="button" data-act="themeSet" data-v="dark" aria-pressed="${isDark()}">어둡게</button></div>`)}
      ${standalone?"":setRow("#2F9E6B","phone","휴대폰에 앱 설치", "",
        `<button class="btn icon install-btn" type="button" data-act="install" aria-label="앱 설치">${icon("download")}</button>`)}
      ${setRow("#F0A020","bell","알림", S.push.token?(S.push.prefs.all?`${ALERTS.filter(a=>S.push.prefs[a.k].on && alertVisible(a)).length}개 켜짐`:"전체 꺼짐"):"", S.push.token?(S.push.prefs.all?`<span class="chip ok">켜짐</span>`:`<span class="chip mute">꺼짐</span>`):icon("chev","chev"),'data-act="notify"')}
      ${S.isOwner?"":setRow("#24509A","shield",hasPw()?"비밀번호 바꾸기":"아이디 만들기", hasPw()?`아이디 ${esc(loginIdOf(u.email))}`:"", icon("chev","chev"),'data-act="loginSet"')}
      ${S.isAdmin?setRow("#7A5CE0","users","멤버 관리", pendingCount()?`승인 대기 <b>${pendingCount()}명</b>`:"", pendingCount()?`<span class="chip warn plain">${pendingCount()}</span>`:icon("chev","chev"),'data-act="goMembers"'):""}
      ${setRow("#14A3A0","edit","수정 요청", S.isAdmin ? (openReqCount()?`새로 온 요청 <b>${openReqCount()}건</b>`:"") : "",
        S.isAdmin && openReqCount() ? `<span class="chip warn plain">${openReqCount()}</span>` : icon("chev","chev"), 'data-act="goRequests"')}
      ${sees("social")?setRow("#E0663E","heart","기도제목","",icon("chev","chev"),'data-act="topics"'):""}
      ${S.isAdmin?setRow("#2F78D0","upload","데이터 가져오기","",icon("chev","chev"),'data-act="importSheet"'):""}
    </div>`)}
    <div class="card list">${setRow("#64748B","shield","개인정보 처리 안내","",icon("chev","chev"),'data-act="privacy"')}</div>
    <div class="card list">${setRow("#C23A3F","logout",`<span style="color:var(--bad)">로그아웃</span>`,"","",'data-act="logout"')}</div>
    ${S.isOwner?"":`<p class="leave-link"><button type="button" class="link-btn" data-act="leave">러너스 탈퇴하기</button></p>`}
    <p class="ver">러너스 버전 ${APP_VERSION}</p>`;
}

/* ---------- 시트 ---------- */
let sheetOpen = false, sheetReturn = null;
function openSheet(title, body, foot=""){
  sheetReturn = document.activeElement;
  const root=document.getElementById("sheet-root");
  root.className=""; root.innerHTML = `<div class="scrim" data-act="closeSheet"></div>
    <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title"><div class="drag-zone"><div class="grab" aria-hidden="true"></div>
      <div class="sheet-h"><h2 id="sheet-title">${title}</h2><button class="btn icon sm" type="button" data-act="closeSheet" aria-label="닫기">${icon("x")}</button></div></div>
      <div class="sheet-b">${body}</div>${foot?`<div class="sheet-f">${foot}</div>`:""}</div>`;
  sheetOpen = true; document.body.style.overflow="hidden";
  growAll(root);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{ root.className="open"; root.querySelector(".sheet-b input:not([disabled]):not([type=file]), .sheet-b select")?.focus({preventScroll:true}); }));
  bindSheetDrag(root.querySelector(".sheet"), root.querySelector(".drag-zone"));
}
function closeSheetQuiet(){ const root=document.getElementById("sheet-root"); sheetOpen=false; root.innerHTML=""; root.className=""; document.body.style.overflow=""; }
function closeSheet(){
  const root=document.getElementById("sheet-root"); if(!sheetOpen) return;
  sheetOpen=false; root.className="open closing"; document.body.style.overflow="";
  setTimeout(()=>{ if(!sheetOpen){ root.innerHTML=""; root.className=""; } }, 260);
  if(sheetReturn && document.contains(sheetReturn)) sheetReturn.focus({preventScroll:true});
}
/* 손가락을 따라 1:1로 내려가고, 위로는 고무줄처럼 버티고, 놓을 때 거리·속도로 닫힘 결정 */
function bindSheetDrag(sheet, zone){
  if(!matchMedia("(max-width:720px)").matches) return;
  let y0=0, dy=0, hist=[], id=null;
  const rubber = (o,d) => (o*d*0.55)/(d+0.55*Math.abs(o));
  zone.addEventListener("pointerdown", e=>{
    if(e.target.closest("button")) return;
    id=e.pointerId; zone.setPointerCapture(id); y0=e.clientY; dy=0; hist=[{y:e.clientY,t:e.timeStamp}];
    sheet.classList.add("dragging");
  });
  zone.addEventListener("pointermove", e=>{
    if(e.pointerId!==id) return;
    dy = e.clientY - y0; hist.push({y:e.clientY,t:e.timeStamp}); if(hist.length>5) hist.shift();
    sheet.style.translate = `0 ${dy>0 ? dy : -rubber(-dy, sheet.offsetHeight)}px`;
  });
  const end = e=>{
    if(e.pointerId!==id) return; id=null;
    const a=hist[0], b=hist[hist.length-1]; const v = (b.y-a.y)/Math.max(1,b.t-a.t);
    sheet.classList.remove("dragging"); sheet.style.translate="";
    if(dy > sheet.offsetHeight*0.3 || (v > 0.5 && dy > 24)) closeSheet();
  };
  zone.addEventListener("pointerup", end); zone.addEventListener("pointercancel", end);
}
function weekSheet(date){
  const w = weekAt(date); const isStored = S.weeks.some(x=>x.date===date);
  const kind = w.event ? (EVENTS.includes(w.event)?w.event:"__other") : "";
  const ppl = S.people.filter(p=>!p.excluded).map(p=>p.name).sort((a,b)=>a.localeCompare(b,"ko"));
  openSheet(`${fmtKo(date)} 배정`, `
    <div class="fields">
      <label class="field"><span>구분</span><select id="w-kind" name="kind"><option value="">러너스 예배</option>${EVENTS.map(e=>`<option ${kind===e?"selected":""}>${e}</option>`).join("")}<option value="__other" ${kind==="__other"?"selected":""}>기타 행사</option></select></label>
      <label class="field" id="w-other-wrap" ${kind==="__other"?"":"hidden"}><span>행사 이름</span><input id="w-other" name="other" autocomplete="off" value="${kind==="__other"?esc(w.event):""}"></label>
      <div id="w-roles" ${w.event?"hidden":""}>
        <div class="field-row">
          <label class="field"><span>사회</span><input id="w-mc" name="mc" list="dl-mc" autocomplete="off" value="${esc(w.mc)}"></label>
          <label class="field"><span>대표기도</span><input id="w-prayer" name="prayer" list="dl-pp" autocomplete="off" value="${esc(w.prayer)}"></label>
        </div>
        <label class="field"><span>헌금찬송 (장)</span><input id="w-hymn" name="hymn" inputmode="numeric" autocomplete="off" value="${esc(w.hymn)}"></label>
        <div class="field"><span>본문</span><span class="readout">${w.book?`${esc(verseText(w))}${w.title?` · ${esc(w.title)}`:""}`:"게시판에 올라오면 자동으로 들어와요"}</span></div>
      </div>
    </div>
    <datalist id="dl-mc">${mcPool().map(n=>`<option value="${esc(n)}">`).join("")}</datalist>
    <datalist id="dl-pp">${ppl.map(n=>`<option value="${esc(n)}">`).join("")}</datalist>`,
    `${isStored?`<button class="btn danger" type="button" data-act="delWeek" data-date="${date}">지우기</button>`:""}<button class="btn pri" type="button" data-act="saveWeek" data-date="${date}">저장</button>`);
}
function personSheet(id){
  const p = S.people.find(x=>x.id===id) || {name:"",last:"",note:"",hold:false,excluded:false,priority:0};
  const s = status(p);
  openSheet(id?esc(p.name):"사람 추가", `
    <div class="fields">
      <div class="field-row">
        <label class="field"><span>이름</span><input id="p-name" name="name" autocomplete="off" spellcheck="false" value="${esc(p.name)}"></label>
        <label class="field"><span>추천 순위</span><select id="p-pri" name="priority">${[0,1,2,3].map(n=>`<option value="${n}" ${+p.priority===n?"selected":""}>${n?n+"순위"+(p.pinned&&+p.priority===n?" (고정)":""):"자동"}</option>`).join("")}</select></label>
      </div>
      <div class="field"><span class="lab" id="lab-st">상태</span><div class="radios" role="radiogroup" aria-labelledby="lab-st">${[["ok","가능"],["hold","보류"],["excluded","제외"]].map(([k,l])=>`<label><input type="radio" name="p-st" value="${k}" ${s===k?"checked":""}>${l}</label>`).join("")}</div></div>
      <label class="field"><span>메모 · 사유</span><input id="p-note" name="note" placeholder="군대, 사회 담당 등" autocomplete="off" value="${esc(p.note)}"></label>
      <label class="field"><span>시트 기록상 마지막 대표기도</span><input id="p-last" name="last" type="date" value="${p.last||""}"></label>
    </div>`,
    `${id?`<button class="btn danger" type="button" data-act="delPerson" data-id="${id}">삭제</button>`:""}<button class="btn pri" type="button" data-act="savePerson" data-id="${id||""}">저장</button>`);
}
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform==="MacIntel" && navigator.maxTouchPoints>1);
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone===true;
function pushSupportNote(){
  if(!vapidKey) return "알림 기능을 준비하는 중이에요. 운영자가 설정을 마치면 켤 수 있어요.";
  if(isIOS() && !isStandalone()) return "아이폰은 홈 화면에 추가한 러너스 앱에서만 알림을 켤 수 있어요. Safari 아래 공유 버튼 → '홈 화면에 추가' 후 그 앱으로 열어 주세요.";
  if(!("Notification" in window) || !("PushManager" in window) || !("serviceWorker" in navigator)) return "이 브라우저는 알림을 지원하지 않아요. 휴대폰 Chrome이나 홈 화면에 추가한 앱에서 열어 주세요.";
  if(Notification.permission==="denied") return "이 기기에서 러너스 알림이 차단돼 있어요. 휴대폰 설정 → 알림에서 러너스(또는 브라우저)를 허용해 주세요.";
  return "";
}
// 알림 화면: 큰 묶음 5개 (스위치 하나로 켜고 끄기, 세부 항목은 '자세히'에서)
const ALERT_GROUPS = [
  { id:"notice", t:"공지", d:"게시판에 공지가 올라오면", icon:"bell", c:"#F0A020", keys:["notice"] },
  { id:"turn", t:"내 차례 · 주일 준비", d:"사회·대표기도 차례와 준비", icon:"mic", c:"#2F78D0", keys:["prayDay","mcDay","prayer","hymn","script","fallback"] },
  { id:"birth", t:"생일", d:"챙김부 생일 알림", icon:"cake", c:"#E0663E", keys:["bdToday","bdWeek"] },
  { id:"inbox", t:"들어온 요청", d:"가입·수정 요청·지출결의서", icon:"edit", c:"#14A3A0", keys:["join","request","expense","expResult"] },
  { id:"change", t:"부서 변경", d:"다른 운영자가 고친 내용", icon:"users", c:"#7A5CE0", keys:["chg_social","chg_care","chg_finance","chg_leaders"] },
];
function syncAlertGroup(box){
  if(!box) return; const prefs=[...box.querySelectorAll("[data-pref]")]; const onN=prefs.filter(x=>x.checked).length;
  const sw=box.querySelector("[data-group-switch]"); if(sw) sw.checked = onN>0;
  const b=box.querySelector(".ag-sum b"); if(b) b.textContent = onN;
}
function notifySheet(){
  const note = pushSupportNote(); const on = !!S.push.token; const pf = S.push.prefs;
  const list = ALERTS.filter(alertVisible);
  openSheet("알림", `<div class="fields">
      ${note?`<p class="hint" role="alert" style="color:var(--warn);margin:0 18px">${note}</p>`:""}
      <div class="card list toggles">
        <label class="row toggle master"><span class="set-ic" style="--c:#F0A020">${icon("bell")}</span><span class="main"><span class="t">전체 알림</span></span>
          <input type="checkbox" role="switch" class="switch" id="pref-all" ${pf.all?"checked":""}></label>
      </div>
      <div class="alert-groups ${pf.all?"":"dim"}" id="alert-list">${ALERT_GROUPS.map(g=>{ const items=list.filter(a=>g.keys.includes(a.k)); if(!items.length) return "";
        const onN = items.filter(a=>pf[a.k].on).length; const single = items.length===1;
        return `<div class="card ag" data-group="${g.id}">
          <div class="row toggle ag-head"><span class="set-ic" style="--c:${g.c}">${icon(g.icon)}</span>
            <span class="main"><span class="t">${g.t}</span><span class="s ag-sum">${single ? esc(g.d) : `<b>${onN}</b>/${items.length}개 켜짐`}</span></span>
            ${single && items[0].instant ? "" : `<button type="button" class="ag-more" data-act="agMore" aria-expanded="false" aria-label="${g.t} 자세히">${single?"시각":"자세히"}${icon("down")}</button>`}
            <input type="checkbox" role="switch" class="switch" data-group-switch="${g.id}" aria-label="${g.t} 알림" ${onN?"checked":""}></div>
          <div class="ag-body" hidden>${items.map(a=>{ const v=pf[a.k]; return `
            <div class="alert" data-alert="${a.k}">
              ${single?`<input type="checkbox" data-pref="${a.k}" ${v.on?"checked":""} hidden>`:`<label class="row toggle"><span class="main"><span class="t">${a.t}</span><span class="s">${esc(a.d)}</span></span>
                <input type="checkbox" role="switch" class="switch" data-pref="${a.k}" ${v.on?"checked":""}></label>`}
              ${a.instant?"":`<div class="alert-cfg" ${v.on?"":"hidden"}>
                <div class="days" role="group" aria-label="${a.t} 요일">${DAY_ORDER.map(d=>`<button type="button" class="day ${d===0?"sun":""}" data-act="day" data-day="${d}" aria-pressed="${v.days.includes(d)}">${DAYS[d]}</button>`).join("")}</div>
                <div class="select-wrap hour"><select data-hour aria-label="${a.t} 시각">${HOURS.map(h=>`<option value="${h}" ${h===v.hour?"selected":""}>${fmtHour(h)}</option>`).join("")}</select>${icon("down")}</div>
              </div>`}
            </div>`; }).join("")}</div></div>`; }).join("")}</div>
    </div>`,
    on ? `<button class="btn pri block" type="button" data-act="pushSave">저장</button>`
       : `<button class="btn pri block" type="button" data-act="pushOn" ${note?"disabled":""}>알림 켜기</button>`);
}
function readPrefs(){
  const p = { all: document.getElementById("pref-all")?.checked ?? S.push.prefs.all };
  for(const a of ALERTS){ const el = document.querySelector(`[data-alert="${a.k}"]`);
    p[a.k] = !el ? S.push.prefs[a.k] : a.instant ? { on: el.querySelector("[data-pref]").checked, days: a.days, hour: a.hour }
      : { on: el.querySelector("[data-pref]").checked, days: [...el.querySelectorAll('.day[aria-pressed="true"]')].map(b=>+b.dataset.day), hour: +el.querySelector("[data-hour]").value }; }
  return normPrefs(p);
}
async function pushToken(){
  const m = await import(SDK+"firebase-messaging.js");
  if(!(await m.isSupported())) throw new Error("unsupported");
  const reg = await navigator.serviceWorker.ready;
  return { m, messaging: m.getMessaging(FB.app), token: await m.getToken(m.getMessaging(FB.app), { vapidKey, serviceWorkerRegistration: reg }) };
}
async function saveToken(token, prefs){
  const { doc, setDoc, serverTimestamp } = FB.m;
  await setDoc(doc(FB.fs,"pushTokens",token), { token, name: myName(), email:S.user?.email||"", uid:S.user.uid, admin:!!S.isAdmin, prefs, updatedAt: serverTimestamp(), ua: navigator.userAgent.slice(0,120) });
}
function keepPush(token, prefs){ S.push = { token, prefs }; store.set("runners-push-token", token||null); store.set("runners-push-prefs", JSON.stringify(prefs)); }
async function pushOn(prefs){
  if(!FB || !S.user) return false;
  if(await Notification.requestPermission()!=="granted"){ toast("알림 권한을 허용해야 받을 수 있어요"); return false; }
  const { token } = await pushToken();
  await saveToken(token, prefs); keepPush(token, prefs);
  toast("알림을 켰어요"); return true;
}
async function pushOff(){
  const old = S.push.token;
  try{ const { m, messaging } = await pushToken(); await m.deleteToken(messaging); }catch{}
  try{ await FB.m.deleteDoc(FB.m.doc(FB.fs,"pushTokens",old)); }catch{}
  keepPush("", S.push.prefs); toast("알림을 껐어요");
}
// 로그인할 때마다 토큰을 새로 확인해 저장 (토큰은 가끔 바뀌고, 이름·권한이 바뀌었을 수도 있어서)
async function refreshPush(){
  if(!S.push.token || !vapidKey || !("Notification" in window) || Notification.permission!=="granted") return;
  try{ const { token } = await pushToken(); await saveToken(token, S.push.prefs);
    if(token!==S.push.token){ try{ await FB.m.deleteDoc(FB.m.doc(FB.fs,"pushTokens",S.push.token)); }catch{} keepPush(token, S.push.prefs); }
  }catch{}
}
function installGuide(){
  const ios = isIOS(); const inApp = /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\//i.test(navigator.userAgent);
  const step = (ic, t, d) => `<li class="ig-step"><span class="set-ic" style="--c:#2F9E6B">${icon(ic)}</span><div><b>${t}</b>${d?`<small>${d}</small>`:""}</div></li>`;
  const body = inApp ? `<ol class="ig">${step("share","먼저 기본 브라우저로 열어 주세요","카톡·인스타 같은 앱 안의 브라우저에서는 설치가 안 돼요. 오른쪽 위(또는 아래) 메뉴 → '다른 브라우저로 열기'를 눌러 주세요.")}${step("download", ios?"Safari에서 다시 이 버튼":"Chrome에서 다시 이 버튼", "열린 화면에서 더보기 → 앱 설치 버튼을 다시 눌러 주세요.")}</ol>`
    : ios ? `      <ol class="ig">${step("share","아래쪽 가운데 공유 버튼을 눌러요","네모에서 화살표가 위로 나온 모양이에요")}${step("plusSq","'홈 화면에 추가'를 눌러요","목록을 조금 내리면 있어요")}${step("check","오른쪽 위 '추가'를 누르면 끝","바탕화면의 러너스 양 아이콘으로 열어 주세요")}</ol>`
    : `<ol class="ig">${step("menu","Chrome 오른쪽 위 ⋮ 메뉴를 눌러요","")}${step("download","'앱 설치' 또는 '홈 화면에 추가'를 눌러요","")}${step("check","'설치'를 누르면 바탕화면에 생겨요","")}</ol>`;
  openSheet("휴대폰에 앱 설치", body, `<button class="btn pri block" type="button" data-act="closeSheet">알겠어요</button>`);
}
function indexProfiles(){ S.profByName = Object.fromEntries(Object.values(S.profiles).filter(p=>p?.name).map(p=>[p.name.trim(), p])); }
function profileSheet(){
  const cur = S.profiles[S.user.uid] || {}; const d = S.profDraft = S.profDraft || { kind: cur.kind||"initial", hue: Number.isFinite(cur.hue)?cur.hue:hue(myName()), emoji: cur.emoji||"🐑", sheep: cur.sheep||"heart", photo: cur.photo||"", bio: cur.bio||"" };
  const name = myName();
  const prev = () => { const keep = S.profByName[name]; S.profByName[name] = {...d}; const h = av(name, "big"); S.profByName[name] = keep; return h; };
  const kinds = [["initial","글자"],["emoji","이모지"],["sheep","러너스 양"],["photo","사진"]];
  openSheet("내 프로필", `<div class="fields prof">
    <div class="prof-preview" id="prof-preview">${prev()}<div class="prof-who"><b>${esc(name)}</b><span>${esc(d.bio||"")}</span></div></div>
    <div class="seg" role="group" aria-label="프로필 모양">${kinds.map(([k,l])=>`<button type="button" data-act="profKind" data-v="${k}" aria-pressed="${d.kind===k}">${l}</button>`).join("")}</div>
    ${d.kind==="emoji"?`<div class="prof-grid emo">${PROFILE_EMOJI.map(e=>`<button type="button" data-act="profEmoji" data-v="${e}" aria-pressed="${d.emoji===e}" aria-label="${e}">${e}</button>`).join("")}</div>`:""}
    ${d.kind==="sheep"?`<div class="prof-grid sheep">${Object.keys(SHEEP).map(k=>`<button type="button" data-act="profSheep" data-v="${k}" aria-pressed="${d.sheep===k}" aria-label="러너스 양 ${k}"><img src="${SHEEP[k][0]}" alt=""></button>`).join("")}</div>`:""}
    ${d.kind==="photo"?`<div class="prof-photo"><label class="btn block"><input type="file" id="prof-file" accept="image/*" hidden>${icon("upload")}${d.photo?"다른 사진 고르기":"사진 고르기"}</label>
      ${S.user?.photoURL?`<button class="btn block" type="button" data-act="profGoogle">${GOOGLE}Google 프로필 사진 쓰기</button>`:""}</div>`:""}
    ${d.kind!=="photo"?`<div class="field"><span class="lab">배경색</span><div class="prof-hues">${PROFILE_HUES.map(h=>`<button type="button" data-act="profHue" data-v="${h}" style="--h:${h}" aria-pressed="${d.hue===h}" aria-label="색 ${h}"></button>`).join("")}</div></div>`:""}
    <label class="field"><span>한 줄 소개</span><input id="prof-bio" maxlength="40" autocomplete="off" placeholder="예: 하리보팀 · 커피 좋아해요" value="${esc(d.bio)}"></label>
  </div>`, `<button class="btn pri block" type="button" data-act="saveProfile">저장</button>`);
}
function refreshProfilePreview(){ const el=document.getElementById("prof-preview"); if(!el||!S.profDraft) return; const name=myName(); const keep=S.profByName[name]; S.profByName[name]={...S.profDraft}; el.querySelector(".av").outerHTML = av(name,"big"); S.profByName[name]=keep; const bio=el.querySelector(".prof-who span"); if(bio) bio.textContent = S.profDraft.bio||""; }
// 사진은 작게(정사각형 128px) 줄여서 저장해요
function shrinkImage(file, size=128){
  return new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => { const c=document.createElement("canvas"); c.width=c.height=size; const x=c.getContext("2d");
      const m=Math.min(img.width,img.height); x.drawImage(img,(img.width-m)/2,(img.height-m)/2,m,m,0,0,size,size); URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg",0.82)); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("img")); }; img.src = url;
  });
}
/* ---------- 개인정보 안내 · 탈퇴 ---------- */
const PRIVACY = [
  ["모으는 정보", "구글 로그인 이메일·이름, 앱에서 쓰는 이름, 프로필(사진·한 줄 소개), 게시글·댓글, 기도제목, 팀 출석 기록, 생일(챙김부 명단), 지출결의서(서명·영수증 사진 포함), 알림을 보내기 위한 기기 정보"],
  ["쓰는 곳", "러너스 모임 운영(주일 예배 준비, 생일 챙기기, 회계, 팀 돌봄)과 알림 보내기에만 써요. 광고나 외부 판매·제공은 하지 않아요."],
  ["보관 장소", "Google Firebase(서울 지역) 서버에 저장돼요. 화면 코드는 GitHub에 있지만, 개인정보는 들어 있지 않아요."],
  ["볼 수 있는 사람", "관리자가 승인한 멤버만 볼 수 있어요. 부서마다 권한이 달라서, 예를 들어 장부는 총무부, 생일 명단은 챙김부, 팀 기도제목은 그 팀과 리더단만 봐요."],
  ["보관 기간", "탈퇴하기 전까지 보관해요. 탈퇴하면 계정과 내가 남긴 기록(프로필, 글·댓글, 수정 요청, 승인 전 지출결의서, 팀 기도제목, 알림 기기)을 바로 지워요."],
  ["남는 기록", "승인된 지출결의서와 장부 기록은 모임의 회계 자료라서 남아요. 챙김부 생일 명단과 리더단 출석 기록은 담당 부서가 관리하니, 지우고 싶으면 수정 요청으로 알려 주세요."],
  ["문의", "더보기 → 수정 요청으로 언제든 알려 주세요."],
];
function privacySheet(){
  openSheet("개인정보 처리 안내", `<div class="privacy">${PRIVACY.map(([h,t])=>`<section><h3>${h}</h3><p>${t}</p></section>`).join("")}
    <p class="privacy-foot">이 안내는 <a href="privacy.html" target="_blank" rel="noopener">웹 페이지</a>로도 볼 수 있어요.</p></div>`);
}
function leaveSheet(){
  openSheet("러너스 탈퇴", `<div class="fields leave">
    <p class="leave-lead">탈퇴하면 계정과 아래 기록이 바로 지워지고, 되돌릴 수 없어요.</p>
    <ul class="leave-list"><li>프로필, 내가 쓴 글·댓글, 수정 요청</li><li>승인 전 지출결의서, 팀 기도제목</li><li>알림 받는 기기 정보</li></ul>
    <p class="leave-keep">승인된 지출결의서·장부 기록과 부서가 관리하는 명단(생일·출석)은 남아요.</p>
    <label class="field"><span>확인을 위해 <b>탈퇴</b>라고 적어 주세요</span><input id="leave-ok" autocomplete="off" maxlength="4"></label></div>`,
    `<button class="btn danger block" type="button" data-act="doLeave">탈퇴하기</button>`);
}
function topicsSheet(){
  if(S.canEdit) openSheet("기도제목", `<div class="fields"><label class="field"><span class="sr-only">기도제목</span><textarea id="t-topics" name="topics" rows="16">${esc(S.topics||DEFAULT_TOPICS)}</textarea></label></div>`,
    `<button class="btn" type="button" data-act="copyTopics">${icon("copy")}복사</button><button class="btn pri" type="button" data-act="saveTopics">저장</button>`);
  else openSheet("기도제목", `<div class="plain-text">${esc(S.topics||DEFAULT_TOPICS)}</div>`, `<button class="btn pri" type="button" data-act="copyTopics">${icon("copy")}복사</button>`);
}
function importSheet(){
  openSheet("데이터 가져오기", `<div class="fields"><label class="field"><span>json 파일 고르기</span><input id="imp-file" type="file" accept=".json,application/json"></label></div>`);
}
const val = id => document.getElementById(id)?.value.trim() ?? "";

/* ---------- 부서 · 탭 · 메뉴 ---------- */
const TAB_ICON = {
  get portal(){ return this.dash; }, get eapp(){ return this.expenses; }, get cal(){ return this.schedule; }, get notice(){ return this.board; },
  army:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path class="fillable" d="M12 3.5 5 6v5.5c0 4.3 3 7.7 7 9 4-1.3 7-4.7 7-9V6z"/><path d="m12 8.2 1.2 2.4 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z"/></svg>',
  get expReview(){ return this.expenses; },
  expenses:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path class="fillable" d="M6 3.5h12a1 1 0 0 1 1 1V21l-2.5-1.6L14 21l-2-1.6L10 21l-2.5-1.6L5 21V4.5a1 1 0 0 1 1-1z"/><path d="M8.5 8h7M8.5 11.5h7M8.5 15h4"/></svg>',
  dash:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path class="fillable" d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/></svg>',
  schedule:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect class="fillable" x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  people:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle class="fillable" cx="9" cy="8" r="3.5"/><path class="fillable" d="M2.5 20c.8-3.6 3.4-5.6 6.5-5.6s5.7 2 6.5 5.6z"/><path d="M15.5 4.6a3.5 3.5 0 0 1 0 6.8M21.5 20c-.5-2.5-1.8-4.1-3.6-4.9"/></svg>',
  script:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path class="fillable" d="M6 3h8.5L19 7.5V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M14 3v5h5M8.5 13h7M8.5 17h5"/></svg>',
  more:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle class="fillable" cx="12" cy="12" r="8.5"/><path d="M8.5 12h.01M12 12h.01M15.5 12h.01"/></svg>',
  birth:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path class="fillable" d="M5 20.5v-7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7z"/><path d="M4 20.5h16M5 15.5c1.2 1 2.4 1 3.5 0s2.3-1 3.5 0 2.3 1 3.5 0 2.3-1 3.5 0M12 11.5v-3M12 5.6c.8-.6 1-1.5 0-2.6-1 1.1-.8 2 0 2.6z"/></svg>',
  ledger:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect class="fillable" x="3.5" y="4" width="17" height="16.5" rx="2.5"/><path d="M3.5 9h17M3.5 14h17M9.5 4v16.5"/></svg>',
  ledgerSum:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect class="fillable" x="4" y="12" width="4" height="8" rx="1"/><rect class="fillable" x="10" y="7" width="4" height="13" rx="1"/><rect class="fillable" x="16" y="3.5" width="4" height="16.5" rx="1"/></svg>',
  lead:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle class="fillable" cx="12" cy="7.5" r="3.2"/><circle class="fillable" cx="5.5" cy="10" r="2.4"/><circle class="fillable" cx="18.5" cy="10" r="2.4"/><path d="M6.5 20c.6-3.4 2.7-5.3 5.5-5.3s4.9 1.9 5.5 5.3M1.8 18.5c.4-2.1 1.6-3.3 3.4-3.5M22.2 18.5c-.4-2.1-1.6-3.3-3.4-3.5"/></svg>',
  leadHist:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect class="fillable" x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="m8 9 1.5 1.5L12 8M8 15l1.5 1.5L12 14M14.5 9.5H17M14.5 15.5H17"/></svg>',
  mhome:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path class="fillable" d="M12 20s-7.5-4.6-7.5-10A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7.5 3c0 5.4-7.5 10-7.5 10z"/></svg>',
  board:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path class="fillable" d="M5 4h14a1.5 1.5 0 0 1 1.5 1.5v10A1.5 1.5 0 0 1 19 17H10l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5v-10A1.5 1.5 0 0 1 5 4z"/><path d="M8 9h8M8 12.5h5"/></svg>',
  myteam:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle class="fillable" cx="12" cy="7.5" r="3.2"/><circle class="fillable" cx="5.5" cy="10" r="2.4"/><circle class="fillable" cx="18.5" cy="10" r="2.4"/><path d="M6.5 20c.6-3.4 2.7-5.3 5.5-5.3s4.9 1.9 5.5 5.3M1.8 18.5c.4-2.1 1.6-3.3 3.4-3.5M22.2 18.5c-.4-2.1-1.6-3.3-3.4-3.5"/></svg>',
  births:'<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect class="fillable" x="3.5" y="4.5" width="17" height="16" rx="2.5"/><path d="M3.5 9.5h17M8 3v3M16 3v3M8 13.5h.01M12 13.5h.01M16 13.5h.01M8 17h.01M12 17h.01"/></svg>',
};
const MENU_DEPTS = ["home","social","care","finance","leaders"];
const DEPTS = {
  home:   { name:"러너스", desc:"게시판·생일·우리 팀·지출결의서", icon:"heart", color:"#E85D8A", home:"mhome",
            tabs:[["mhome","홈"],["board","게시판"],["myteam","우리 팀"],["expenses","지출결의"],["more","더보기"]] },
  social: { name:"사회부", desc:"예배 사회·대표기도·원고", icon:"mic", color:"#2F78D0", home:"dash",
            tabs:[["dash","사회부 홈"],["schedule","배정표"],["people","기도 명단",true],["script","원고"],["more","더보기"]] },
  care:   { name:"챙김부", desc:"생일·군입대 챙기기", icon:"cake", color:"#E0663E", home:"birth",
            tabs:[["birth","생일"],["births","전체"],["army","군입대"],["more","더보기"]] },
  finance:{ name:"총무부", desc:"장부·지출결의서 검토", icon:"wallet", color:"#1F9D6B", home:"ledger",
            tabs:[["ledger","장부"],["expReview","결의서"],["ledgerSum","요약"],["more","더보기"]] },
  leaders:{ name:"리더단", desc:"팀별 출석·기도제목", icon:"users", color:"#7A5CE0", home:"lead",
            tabs:[["lead","이번 주"],["leadHist","출석부"],["more","더보기"]] },
};
const ROUTE_DEPT = { mhome:"home", board:"home", post:"home", myteam:"home", expenses:"home", expense:"home", expReview:"finance", expCheck:"finance", dash:"social", schedule:"social", people:"social", script:"social", birth:"care", births:"care", army:"care", ledger:"finance", ledgerSum:"finance", lead:"leaders", team:"leaders", leadHist:"leaders" };
function setDept(d){ if(S.dept===d) return; S.dept=d; store.set("runners-dept", d); }
const GLOBAL_TABS = [["portal","홈"],["eapp","결재"],["cal","일정"],["notice","커뮤니티"],["more","더보기"]];
const isDeptRoute = r => { const d = ROUTE_DEPT[r]; return !!d && d!=="home"; };
function globalCur(r){ const sec = sectionOf(r); return r==="portal" ? "portal" : sec==="eapp" ? "eapp" : sec==="sched" ? "cal" : sec==="comm" ? "notice" : "more"; }
function renderTabs(r){
  const nav=document.getElementById("tabs");
  if(!isDeptRoute(r)){
    const key = "global|" + (S.isAdmin?1:0);
    if(nav.dataset.key!==key){ nav.innerHTML = GLOBAL_TABS.map(([k,l])=>`<a href="#${k}"><span class="tab-ic">${TAB_ICON[k]||""}</span><span>${l}</span></a>`).join(""); nav.dataset.key = key; }
    const cur = globalCur(r);
    nav.querySelectorAll("a").forEach(a=>{ a.getAttribute("href")==="#"+cur ? a.setAttribute("aria-current","page") : a.removeAttribute("aria-current"); });
    const dl=document.getElementById("dept"); if(dl) dl.textContent = r==="portal" ? "" : ({eapp:"전자결재", sched:"일정관리", comm:"커뮤니티", my:"더보기"})[sectionOf(r)] || "";
    if(dl) dl.hidden = r==="portal";
    return;
  }
  { const dl=document.getElementById("dept"); if(dl) dl.hidden = false; } const cur = (r==="members"||r==="requests") ? "more" : r==="team" ? "lead" : r==="post" ? "board" : r==="expense" ? "expenses" : r==="expCheck" ? "expReview" : r;
  const pend = S.dept==="finance" ? S.expenses.filter(e=>expStatus(e)==="submitted").length : 0;
  const key = S.dept+"|"+S.canEdit+"|"+S.isAdmin+"|"+pend;
  if(nav.dataset.key!==key){
    nav.innerHTML = DEPTS[S.dept].tabs.filter(t=>!t[2]||S.canEdit).map(([k,l])=>`<a href="#${k}"><span class="tab-ic">${TAB_ICON[k]}${k==="expReview"&&pend?`<i class="tab-badge" aria-label="검토 대기 ${pend}건">${pend>99?"99+":pend}</i>`:""}</span><span>${l}</span></a>`).join("");
    nav.dataset.key = key;
  }
  nav.querySelectorAll("a").forEach(a=>{ a.getAttribute("href")==="#"+cur ? a.setAttribute("aria-current","page") : a.removeAttribute("aria-current"); });
  const dl=document.getElementById("dept"); if(dl) dl.textContent = DEPTS[S.dept].name;
}
let drawerOpen=false, drawerReturn=null;
// 메뉴의 부서 순서 (이 기기에 저장)
function deptOrder(){ let saved=[]; try{ saved = JSON.parse(store.get("runners-dept-order")||"[]"); }catch{} saved = Array.isArray(saved) ? saved.filter(d=>MENU_DEPTS.includes(d)) : [];
  return [...saved, ...MENU_DEPTS.filter(d=>!saved.includes(d))]; }
// 꾹 누르면(0.4초) 들려서 위아래로만 끌어 순서를 바꿔요
function bindDeptSort(list){
  if(!list) return;
  let timer=null, drag=null, sy=0, justDragged=false;
  const items = () => [...list.querySelectorAll(".dept-item")];
  const start = (it, pid) => {
    const all = items(); const gap = 4;
    drag = { it, all, idx: all.indexOf(it), to: all.indexOf(it), h: it.offsetHeight + gap, pid };
    try{ it.setPointerCapture(pid); }catch{}
    it.classList.add("lifting"); list.classList.add("sorting"); try{ navigator.vibrate?.(12); }catch{}
  };
  list.addEventListener("pointerdown", e => {
    const it = e.target.closest(".dept-item"); if(!it || (e.pointerType==="mouse" && e.button!==0)) return;
    sy = e.clientY; clearTimeout(timer); const pid = e.pointerId;
    timer = setTimeout(() => start(it, pid), 400);
  });
  list.addEventListener("pointermove", e => {
    if(!drag){ if(Math.abs(e.clientY - sy) > 8) clearTimeout(timer); return; }
    const dy = e.clientY - sy; const {it, all, idx, h} = drag;
    const min = -idx*h, max = (all.length-1-idx)*h; const y = Math.max(min-12, Math.min(max+12, dy));
    it.style.transform = `translateY(${y}px) scale(1.03)`;
    const to = Math.max(0, Math.min(all.length-1, Math.round(idx + y/h))); drag.to = to;
    all.forEach((el, i) => { if(el===it) return; const shift = (to>idx && i>idx && i<=to) ? -h : (to<idx && i<idx && i>=to) ? h : 0; el.style.transform = shift ? `translateY(${shift}px)` : ""; });
  });
  const end = () => {
    clearTimeout(timer); if(!drag) return;
    const {it, all, idx, to} = drag; drag = null; justDragged = true; setTimeout(()=>justDragged=false, 350);
    const order = all.map(el=>el.dataset.dept); order.splice(to, 0, order.splice(idx, 1)[0]);
    all.forEach(el => { el.style.transition="none"; el.style.transform=""; });
    order.forEach(d => list.append(list.querySelector(`[data-dept="${d}"]`)));
    requestAnimationFrame(()=>all.forEach(el=>el.style.transition=""));
    it.classList.remove("lifting"); list.classList.remove("sorting");
    if(to!==idx){ const full = [...order, ...deptOrder().filter(d=>!order.includes(d))]; store.set("runners-dept-order", JSON.stringify(full)); toast("메뉴 순서를 바꿨어요"); }
  };
  list.addEventListener("pointerup", end); list.addEventListener("pointercancel", end);
  list.addEventListener("touchmove", e => { if(drag) e.preventDefault(); }, {passive:false});
  list.addEventListener("contextmenu", e => e.preventDefault());
  list.addEventListener("dragstart", e => e.preventDefault());   // 링크를 끌어 옮기는 브라우저 기본 동작 끄기
  items().forEach(el => el.setAttribute("draggable", "false"));
  list.addEventListener("click", e => { if(justDragged){ e.preventDefault(); e.stopPropagation(); } }, true);
}
function openDrawer(){
  drawerReturn=document.activeElement; const root=document.getElementById("drawer-root");
  const item = (k) => { const d=DEPTS[k]; const on=S.dept===k;
    return `<a class="dept-item ${on?"on":""}" href="#${d.home}" data-act="goDept" data-dept="${k}" ${on?'aria-current="true"':""}>
      <span class="set-ic" style="--c:${d.color}">${icon(d.icon)}</span><span class="main"><span class="t">${d.name}</span></span>${on?icon("check","ck"):""}</a>`; };
  const link = (h, ic, c, l, act='data-act="closeDrawer"') => { const on = location.hash==="#"+h || (h==="portal" && !location.hash);
    return `<a class="dept-item ${on?"on":""}" href="#${h}" ${act}><span class="set-ic" style="--c:${c}">${icon(ic)}</span><span class="main"><span class="t">${l}</span></span>${on?icon("check","ck"):""}</a>`; };
  const depts = deptOrder().filter(d=>d!=="home" && sees(d));
  root.innerHTML = `<div class="scrim" data-act="closeDrawer"></div>
    <nav class="drawer" id="drawer" aria-label="메뉴">
      <div class="drawer-h"><span class="brand-sm"><img src="icons/icon-192.png" alt="" width="28" height="28">러너스<a class="ubf-link" href="http://anamubf.org/" target="_blank" rel="noopener" aria-label="안암UBF 홈페이지 (새 창)"><span>안암UBF</span>${icon("ext")}</a></span>
        <button class="btn icon sm" type="button" data-act="closeDrawer" aria-label="메뉴 닫기">${icon("x")}</button></div>
      ${link("portal","home","#22438E","홈")}
      <p class="drawer-label">전자결재</p>${link("eapp","receipt","#E85D8A","지출결의")}
      <p class="drawer-label">일정관리</p>${link("cal","grid","#2F78D0","안암일정")}
      ${depts.length?`<p class="drawer-label">부서관리</p><div class="dept-list">${depts.map(item).join("")}</div>`:""}
      <p class="drawer-label">커뮤니티</p>${link("notice","doc","#F0A020","공지사항")}${S.isAdmin?link("reqboard","edit","#14A3A0","요청게시판"):""}
      <div class="drawer-sep"></div>
      ${link("myteam","users","#7A5CE0","우리 팀")}
      <a class="dept-item" href="#more" data-act="closeDrawer"><span class="set-ic" style="--c:#6A7A95">${icon("bell")}</span><span class="main"><span class="t">더보기 · 설정</span></span></a>
      <div class="drawer-foot">${av(myName()||S.user?.email||"?","sm",true)}<span>${esc(myName()||"")}</span></div>
    </nav>`;
  const dl = root.querySelector(".dept-list"); if(dl) bindDeptSort(dl);
  drawerOpen=true; document.body.style.overflow="hidden";
  document.querySelector(".menu-btn")?.setAttribute("aria-expanded","true");
  requestAnimationFrame(()=>requestAnimationFrame(()=>{ root.className="open"; root.querySelector(".dept-item.on, .dept-item")?.focus({preventScroll:true}); }));
}
function closeDrawer(){
  if(!drawerOpen) return; drawerOpen=false; const root=document.getElementById("drawer-root");
  root.className="open closing"; document.body.style.overflow="";
  document.querySelector(".menu-btn")?.setAttribute("aria-expanded","false");
  setTimeout(()=>{ if(!drawerOpen){ root.innerHTML=""; root.className=""; } }, 260);
  if(drawerReturn && document.contains(drawerReturn)) drawerReturn.focus({preventScroll:true});
}

/* ---------- 챙김부: 생일 ---------- */
const HONOR = { "목자":"목자님", "형제":"형제님", "자매":"자매님" };
const honor = b => `${b.name} ${HONOR[b.role]||"님"}`.replace(/ 님$/,"님");
function nextBday(b){
  const t=parse(TODAY); let y=t.getFullYear();
  const mk = y => { const last=new Date(y, b.month, 0).getDate(); return new Date(y, b.month-1, Math.min(b.day,last)); };
  let d=mk(y); if(d<t) d=mk(y+1);
  return d;
}
function births(){
  return S.births.filter(b=>b.month&&b.day&&b.name).map(b=>{ const n=nextBday(b); return {...b, next:n, dd:Math.round((n-parse(TODAY))/864e5)}; });
}
const ddChip = dd => dd===0 ? `<span class="chip warm plain">오늘</span>` : dd<=7 ? `<span class="chip acc plain tnum">D-${dd}</span>` : dd<=30 ? `<span class="chip mute plain tnum">D-${dd}</span>` : "";
const roleChip2 = r => r ? `<span class="chip plain role-${r==="목자"?"mok":r==="형제"?"bro":"sis"}">${esc(r)}</span>` : "";
const bdBox = b => `<span class="datebox"><span class="m">${b.month}월</span><span class="d">${b.day}</span></span>`;
function birthRow(b, opts={}){
  const tag = can("care") ? "button" : "div";
  return `<${tag} ${tag==="button"?`type="button" data-act="editBirth" data-id="${b.id}"`:""} class="row bday ${b.dd===0?"is-today":""} ${opts.past?"past":""}" data-bkey="${b.month}-${b.day}" aria-label="${b.month}월 ${b.day}일 ${esc(honor(b))}">
    ${bdBox(b)}<span class="main"><span class="t">${esc(b.name)} ${roleChip2(b.role)}</span>${opts.sub?`<span class="s">${opts.sub}</span>`:""}</span>${opts.chip??ddChip(b.dd)}${tag==="button"?icon("chev","chev"):""}</${tag}>`;
}
function monthText(m){
  const list = births().filter(b=>b.month===m).sort((a,b)=>a.day-b.day||a.name.localeCompare(b.name,"ko"));
  return `🎂 ${m}월 러너스 생일 (${list.length}명)\n` + list.map(b=>`${pad(b.month)}.${pad(b.day)} ${honor(b)}`).join("\n");
}
function vBirth(){
  const all = births(); const m = parse(TODAY).getMonth()+1; const nm = m%12+1;
  if(!all.length) return `${head("러너스 생일","","", "챙김부")}<div class="card">${empty("아직 생일 정보가 없어요", can("care")?(S.isAdmin?"더보기 → 데이터 가져오기에서 생일 파일을 올리거나, ":"")+"전체 탭에서 한 명씩 추가해 주세요.":"관리자가 생일 정보를 올리면 여기에 보여요.","wave", can("care")?`<a class="btn pri" href="#births">전체 탭으로</a>`:"")}</div>`;
  const today = all.filter(b=>b.dd===0);
  const soon = all.filter(b=>b.dd>0 && b.dd<=14).sort((a,b)=>a.dd-b.dd||a.name.localeCompare(b.name,"ko"));
  const nextDd = Math.min(...all.map(b=>b.dd).filter(d=>d>0));
  const nextGroup = all.filter(b=>b.dd===nextDd);
  const heroNames = list => `<div class="bd-names">${list.map(b=>`<span class="bd-name">${av(b.name,"sm")}${esc(b.name)}<small>${esc(HONOR[b.role]?b.role:"")}</small></span>`).join("")}</div>`;
  const hero = today.length ? `
    <section class="hero care" aria-label="오늘 생일">
      ${SPARK("50%","18px",22)}${SPARK("40%","80px",12)}${SPARK("14px","calc(100% - 70px)",14,.8)}
      <div class="hero-top"><div class="eyebrow">오늘은</div><div class="date">생일이에요!</div>
        <div class="meta"><span>${fmtKo(TODAY)}</span><span>${today.length}명</span></div>${sheep("heart","hero-sheep")}</div>
      ${heroNames(today)}
      <div class="hero-actions"><button class="btn pri" type="button" data-act="copyToday">${icon("copy")}축하 메시지 복사</button></div>
    </section>` : `
    <section class="hero care" aria-label="다음 생일">
      ${SPARK("50%","18px",20)}${SPARK("42%","78px",11)}
      <div class="hero-top"><div class="eyebrow">다음 생일</div><div class="date">${nextGroup[0].month}월 ${nextGroup[0].day}일</div>
        <div class="meta"><span>D-${nextDd}</span><span>${["일","월","화","수","목","금","토"][nextGroup[0].next.getDay()]}요일</span></div>${sheep("heart","hero-sheep")}</div>
      ${heroNames(nextGroup)}
    </section>`;
  // 달력 (이전·다음 달로 넘길 수 있고, 아래 명단도 같은 달로 바뀌어요)
  if(!S.calYM){ const t=parse(TODAY); S.calYM={y:t.getFullYear(), m:t.getMonth()+1}; }
  const {y, m:cm} = S.calYM;
  const monthList = all.filter(b=>b.month===cm).sort((a,b)=>(a.dd>300)-(b.dd>300)||a.day-b.day||a.name.localeCompare(b.name,"ko"));
  const copyBtn = `<span class="copy2"><button class="link" type="button" data-act="copyMonth" data-m="${cm}">${icon("copy")}${cm}월 전체 복사</button><button class="link" type="button" data-act="copyWeekBd">${icon("copy")}앞으로 7일 복사</button></span>`;
  return `${head("러너스 생일", `생일 명단 등록 ${all.length}명`, "", "챙김부")}${hero}
    ${birthCal(y, cm, monthList)}
    ${section(`${cm}월 생일 <span class="cnt">${monthList.length}</span>`, `<div class="card list">${monthList.map(b=>birthRow(b,{past:b.dd>300, chip:b.dd>300?`<span class="chip mute plain">지남</span>`:undefined})).join("")||`<p class="note" style="padding:16px">${cm}월은 생일이 없어요</p>`}</div>`, copyBtn)}`;
}
function birthCal(y, m, list){
  const first = new Date(y, m-1, 1).getDay(); const days = new Date(y, m, 0).getDate();
  const t = parse(TODAY); const isThis = t.getFullYear()===y && t.getMonth()+1===m;
  const byDay = {}; list.forEach(b=>{ const d=Math.min(b.day, days); (byDay[d] ||= []).push(b); });
  const cells = [];
  for(let i=0;i<first;i++) cells.push(`<div class="cal-c empty"></div>`);
  for(let d=1; d<=days; d++){
    const bs = byDay[d]||[]; const dow=(first+d-1)%7; const today = isThis && d===t.getDate();
    const names = bs.slice(0,2).map(b=>`<span class="cal-n">${esc(b.name)}</span>`).join("") + (bs.length>2?`<span class="cal-more">+${bs.length-2}</span>`:"");
    const inner = `<span class="cal-d">${d}</span>${names}`;
    cells.push(bs.length
      ? `<button type="button" class="cal-c has ${today?"today":""} ${dow===0?"sun":dow===6?"sat":""}" data-act="calDay" data-key="${m}-${bs[0].day}" aria-label="${m}월 ${d}일 생일: ${bs.map(b=>esc(b.name)).join(", ")}">${inner}</button>`
      : `<div class="cal-c ${today?"today":""} ${dow===0?"sun":dow===6?"sat":""}">${inner}</div>`);
  }
  return `<section class="card cal" aria-label="${y}년 ${m}월 생일 달력">
    <div class="cal-h">
      <button class="btn icon sm" type="button" data-act="calMove" data-v="-1" aria-label="이전 달">${icon("chev","flip")}</button>
      <div class="cal-title"><h2><span class="tnum">${y}</span>년 <span class="tnum">${m}</span>월</h2>${isThis?"":`<button class="link cal-today" type="button" data-act="calToday">이번 달로 돌아가기</button>`}</div>
      <button class="btn icon sm" type="button" data-act="calMove" data-v="1" aria-label="다음 달">${icon("chev")}</button>
    </div>
    <div class="cal-w" aria-hidden="true">${["일","월","화","수","목","금","토"].map((w,i)=>`<span class="${i===0?"sun":i===6?"sat":""}">${w}</span>`).join("")}</div>
    <div class="cal-g">${cells.join("")}</div>
  </section>`;
}
function vBirths(){
  const q = S.birthQ.trim(); const all = births();
  const cm = parse(TODAY).getMonth()+1;
  const list = all.filter(b=>!q || b.name.includes(q));
  const months = Array.from({length:12},(_,i)=>i+1);
  return `${head("전체 생일", `${all.length}명 · 목자 ${all.filter(b=>b.role==="목자").length} · 형제 ${all.filter(b=>b.role==="형제").length} · 자매 ${all.filter(b=>b.role==="자매").length}`,
      can("care")?`<button class="btn pri" type="button" data-act="editBirth">${icon("plus")}추가</button>`:"")}
    <div class="year-bar month-bar">
      <label class="sr-only" for="bq">이름 검색</label>
      <input id="bq" type="search" placeholder="이름으로 찾기…" autocomplete="off" autocapitalize="none" autocorrect="off" enterkeyhint="search" spellcheck="false" value="${esc(S.birthQ)}">
      ${q?"":`<div class="seg mini months" role="group" aria-label="월로 이동">${months.map(mm=>`<button type="button" data-act="jumpMonth" data-m="${mm}" aria-pressed="${mm===cm}">${mm}월</button>`).join("")}</div>`}
    </div>
    <div class="section" style="gap:0">${months.map(mm=>{ const ms=list.filter(b=>b.month===mm).sort((a,b)=>a.day-b.day||a.name.localeCompare(b.name,"ko"));
      if(!ms.length && q) return "";
      return `<div class="month-h" id="m-${mm}"><span>${mm}월 · ${ms.length}명</span></div>
        <div class="card list">${ms.map(b=>birthRow(b)).join("")||`<p class="note" style="padding:16px">생일이 없어요</p>`}</div>`; }).join("") || `<div class="card">${empty("찾는 사람이 없어요","이름을 다시 확인해 주세요.","wave",`<button class="btn" type="button" data-act="clearBirthQ">검색 지우기</button>`)}</div>`}</div>`;
}
function birthSheet(id){
  const b = S.births.find(x=>x.id===id) || {name:"",role:"형제",month:parse(TODAY).getMonth()+1,day:1};
  openSheet(id?esc(b.name):"생일 추가", `<div class="fields">
    <div class="field-row">
      <label class="field"><span>이름</span><input id="b-name" maxlength="20" autocomplete="off" spellcheck="false" value="${esc(b.name)}"></label>
      <label class="field"><span>구분</span><select id="b-role">${["목자","형제","자매",""].map(r=>`<option value="${r}" ${b.role===r?"selected":""}>${r||"없음"}</option>`).join("")}</select></label>
    </div>
    <div class="field-row">
      <label class="field"><span>월</span><select id="b-month">${Array.from({length:12},(_,i)=>i+1).map(m=>`<option value="${m}" ${+b.month===m?"selected":""}>${m}월</option>`).join("")}</select></label>
      <label class="field"><span>일</span><select id="b-day">${Array.from({length:31},(_,i)=>i+1).map(d=>`<option value="${d}" ${+b.day===d?"selected":""}>${d}일</option>`).join("")}</select></label>
    </div></div>`,
    `${id?`<button class="btn danger" type="button" data-act="delBirth" data-id="${id}">삭제</button>`:""}<button class="btn pri" type="button" data-act="saveBirth" data-id="${id||""}">저장</button>`);
}

/* ---------- 챙김부: 군입대 ---------- */
// 복무기간(2026년 기준). 전역일 = 입대일 + 복무 개월 − 1일
const BRANCH = { army:["육군",18], marine:["해병대",18], navy:["해군",20], air:["공군",21], social:["사회복무요원",21] };
const dayDiff = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
function dischargeOf(s){
  if(s.end) return s.end;
  const [y,m,d] = s.start.split("-").map(Number); const months = BRANCH[s.branch]?.[1] || 18;
  const e = new Date(y, m-1+months, d); e.setDate(e.getDate()-1); return iso(e);
}
function armyStat(s){
  const end = dischargeOf(s); const total = dayDiff(s.start, end) + 1;
  const served = Math.max(0, Math.min(total, dayDiff(s.start, TODAY) + 1)); const left = dayDiff(TODAY, end);
  return { end, total, served, left, pct: Math.max(0, Math.min(100, Math.round(served / total * 1000) / 10)), done: left < 0, before: TODAY < s.start };
}
const dotDate = d => `${d.slice(0,4)}.${+d.slice(5,7)}.${+d.slice(8,10)}`;
function armyCard(s){
  const st = armyStat(s); const edit = can("care"); const tag = edit ? "button" : "div";
  return `<${tag} ${edit?`type="button" data-act="editSoldier" data-id="${s.id}"`:""} class="card army ${st.done?"done":""}">
    <div class="army-top">${av(s.name)}<div class="army-who"><b>${esc(s.name)}</b><span class="chip mute plain">${esc(BRANCH[s.branch]?.[0]||"군 복무")}</span></div>
      <div class="army-dd">${st.done?`<span class="chip ok plain">전역</span>`:st.before?`<span class="chip warn plain">입대 D-${dayDiff(TODAY,s.start)}</span>`:`<b class="tnum">D-${st.left}</b><small>전역까지</small>`}</div></div>
    ${st.done||st.before?"":`<div class="army-bar" role="progressbar" aria-valuenow="${st.pct}" aria-valuemin="0" aria-valuemax="100" aria-label="복무 ${st.pct}%"><i style="width:${st.pct}%"></i></div>
    <div class="army-num tnum"><span>복무 <b>${st.served}</b>일째</span><span>남은 <b>${st.left}</b>일</span><span><b>${st.pct}</b>%</span></div>`}
    <div class="army-dates tnum"><span>입대 ${dotDate(s.start)}</span><span>${st.done?"전역":"전역 예정"} ${dotDate(st.end)}</span></div>
    ${s.note?`<p class="army-note">${esc(s.note)}</p>`:""}</${tag}>`;
}
function vArmy(){
  const list = [...S.soldiers].filter(s=>s.start).map(s=>({s, st:armyStat(s)}));
  const now = list.filter(x=>!x.st.done).sort((a,b)=>a.st.left-b.st.left), past = list.filter(x=>x.st.done).sort((a,b)=>b.st.end.localeCompare(a.st.end));
  const add = can("care") ? `<button class="btn pri" type="button" data-act="editSoldier">${icon("plus")}추가</button>` : "";
  return `${head("군입대", now.length?`복무 중 ${now.length}명`:"", add, "챙김부")}
    ${now.length ? `<div class="army-list">${now.map(x=>armyCard(x.s)).join("")}</div>` : `<div class="card">${empty("복무 중인 러너스가 없어요","","wave", add)}</div>`}
    ${past.length ? section("전역", `<div class="army-list">${past.map(x=>armyCard(x.s)).join("")}</div>`) : ""}`;
}
function soldierSheet(id){
  const s = id ? S.soldiers.find(x=>x.id===id) : null; const br = s?.branch || "army";
  openSheet(s?esc(s.name):"군입대 추가", `<div class="fields">
    <label class="field"><span>이름</span><input id="so-name" maxlength="20" autocomplete="off" value="${esc(s?.name||"")}"></label>
    <div class="field"><span class="lab" id="lab-br">복무</span><div class="seg wrap" role="radiogroup" aria-labelledby="lab-br">${Object.entries(BRANCH).map(([k,[n,m]])=>`<button type="button" role="radio" data-act="soBranch" data-v="${k}" aria-pressed="${br===k}" aria-checked="${br===k}">${n}<small>${m}개월</small></button>`).join("")}</div></div>
    <label class="field"><span>입대일</span><input type="date" id="so-start" value="${s?.start||""}"></label>
    <label class="row toggle so-own"><span class="main"><span class="t">전역일 직접 정하기</span><span class="s">조기 전역·연장일 때만</span></span>
      <input type="checkbox" role="switch" class="switch" id="so-own" ${s?.end?"checked":""}></label>
    <label class="field" id="so-end-wrap" ${s?.end?"":"hidden"}><span>전역일</span><input type="date" id="so-end" value="${s?.end||""}"></label>
    <p class="so-calc" id="so-calc"></p>
    <label class="field"><span>메모</span><input id="so-note" maxlength="100" autocomplete="off" placeholder="예: 부대·편지 주소" value="${esc(s?.note||"")}"></label>
  </div>`, `${s?`<button class="btn danger" type="button" data-act="delSoldier" data-id="${s.id}">삭제</button>`:""}<button class="btn pri ${s?"":"block"}" type="button" data-act="saveSoldier" data-id="${s?.id||""}">저장</button>`);
  syncSoldierCalc();
}
// 전역일은 '직접 정하기'를 켰을 때만 저장 (날짜 칸을 실수로 눌러 오늘 날짜가 들어가는 일 방지)
function soldierForm(){ return { name:val("so-name"), branch:document.querySelector('[data-act="soBranch"][aria-pressed="true"]')?.dataset.v||"army", start:val("so-start"), end:document.getElementById("so-own")?.checked ? val("so-end") : "", note:val("so-note") }; }
function syncSoldierCalc(){
  const el = document.getElementById("so-calc"); if(!el) return; const f = soldierForm();
  if(!f.start){ el.textContent=""; return; } const st = armyStat(f);
  el.textContent = `전역 ${f.end?"":"예정 "}${dotDate(st.end)} · 총 ${st.total}일` + (st.done ? " · 전역했어요" : st.before ? ` · 입대까지 ${dayDiff(TODAY,f.start)}일` : ` · 복무 ${st.served}일째, 남은 ${st.left}일`);
}

/* ---------- PC: 포털 (인트라넷처럼 한 화면에 모아 보기) ---------- */
const pmd = d => d ? `${pad(+d.slice(5,7))}.${pad(+d.slice(8,10))}` : "";
const WD = ["일","월","화","수","목","금","토"];
const weekOn = d => allWeeks().find(w=>w.date===d);   // 그날 일정이 있을 때만 (없으면 undefined)
const isNew = x => { const t=tsOf(x); return t && Date.now()-t < 864e5; };
function panel(title, body, more="", cls=""){ return `<section class="pnl ${cls}"><header class="pnl-h"><h2>${title}</h2>${more}</header><div class="pnl-b">${body}</div></section>`; }
const moreLink = (href, act="", label="더보기") => `<a class="pnl-more" href="${href}" ${act}>${label}${icon("chev")}</a>`;
function pNotice(){
  const ps = [...S.posts].sort((a,b)=>(b.pinned?1:0)-(a.pinned?1:0) || (tsOf(b)||0)-(tsOf(a)||0)).slice(0,8);
  return panel("공지사항", ps.length ? `<ul class="plist">${ps.map(p=>`<li><button type="button" data-act="openPost" data-id="${p.id}">
      ${p.pinned?`<span class="ptag">공지</span>`:`<span class="pdot"></span>`}<span class="pt">${esc(p.title||"")}</span>${p.commentCount?`<span class="pc">[${p.commentCount}]</span>`:""}${isNew(p)?`<span class="pnew">N</span>`:""}
      <span class="pd">${pmd(new Date(tsOf(p)||Date.now()+0).toISOString().slice(0,10))}</span></button></li>`).join("")}</ul>` : `<p class="pempty one">아직 공지가 없어요</p>`, moreLink(isDesk()?"#notice":"#board", "", "전체 보기"), ps.length?"":"slim");
}
// 이번 주일 내 역할 (사회·대표기도)과 사회 원고 노란 칸 수
// 화면이 다시 그려진 뒤 그 칸에 커서 두기
function focusLater(id, ms=180){ setTimeout(()=>{ const el=document.getElementById(id); if(!el) return; el.focus({preventScroll:true}); el.scrollIntoView({block:"center", behavior:"smooth"}); el.closest(".field")?.classList.add("hit"); setTimeout(()=>el.closest(".field")?.classList.remove("hit"),1600); }, ms); }
// 원고에서 비어 있는 칸: [이름, 입력칸 id]
function scriptMissing(sc=S.script){
  const out = [];
  if(!sc.mukdo) out.push(["묵도 기도","s-mukdo"]);
  if(!sc.prayer) out.push(["대표기도자","s-prayer"]);
  if(!sc.book) out.push(["본문","s-book"]); else if(!sc.ch) out.push(["본문 장","s-ch"]);
  if(!sc.hymn) out.push(["헌금찬송","s-hymn"]);
  if(!sc.offering) out.push(["헌금기도 멘트","s-offering"]);
  return out;
}
function scriptMissingFor(date){ const keep=S.script; S.script={...keep}; let m=[]; try{ syncScript(date); m=scriptMissing(); }catch{} S.script=keep; return m; }
const missLabel = m => m.map(x=>x[0].replace(" 멘트","").replace(" 기도","")).join("·") + " 미작성";
function myRoles(){
  const nx = nextService(); const me = myName(); if(!nx || !me) return null;
  const mc = nx.mc===me, pr = nx.prayer===me; if(!mc && !pr) return null;
  const miss = mc ? scriptMissingFor(nx.date) : [];
  return { nx, mc, pr, miss, blanks: miss.length };
}
function prepItems(){
  const r = myRoles(); if(!r) return []; const out = []; const when = `${pmd(r.nx.date)} (${WD[parse(r.nx.date).getDay()]})`;
  if(r.mc) out.push(sees("social")
    ? `<li><button type="button" data-act="openScript" data-mode="edit" data-date="${r.nx.date}"><span class="pt">사회 원고 · ${r.blanks?`<b class="warn-t">${missLabel(r.miss)}</b>`:"준비 끝"}</span><span class="pm">${when} 사회</span><span class="pd">${r.blanks?"이어 쓰기":"다시 보기"}</span></button></li>`
    : `<li><div class="pli"><span class="pt">이번 주일 사회 차례예요</span><span class="pm">${when}</span></div></li>`);
  if(r.pr) out.push(`<li><div class="pli"><span class="pt">대표기도 차례예요</span><span class="pm">${when}</span><span class="pd">${dday(r.nx.date)===0?"오늘":`D-${dday(r.nx.date)}`}</span></div></li>`);
  return out;
}
function pTodo(){
  const it = [];
  prepItems().forEach(x=>it.push(x.replace("<li><button", `<li><button`).replace(/<span class="pt">/, `<span class="ptag k-svc">주일 준비</span><span class="pt">`)));
  if(can("finance")) sortedExp().filter(e=>expStatus(e)==="submitted").forEach(e=>it.push(`<li><button type="button" data-act="pOpenExp" data-id="${e.id}"><span class="ptag k-exp">결재</span><span class="pt">${esc(e.title)}</span><span class="pm">${esc(e.name||"")}</span><span class="pd tnum">${won(e.amount)}원</span></button></li>`));
  if(S.isAdmin) S.members.filter(m=>m.status==="pending").forEach(m=>it.push(`<li><button type="button" data-act="editMember" data-id="${m.id}"><span class="ptag k-join">가입 신청</span><span class="pt">${esc(m.name||m.email)}</span><span class="pd">승인하기</span></button></li>`));
  if(S.isAdmin) S.requests.filter(r=>r.status!=="done").forEach(r=>it.push(`<li><button type="button" data-act="openReq" data-id="${r.id}"><span class="ptag k-req">수정 요청</span><span class="pt">${esc(String(r.text||"").split("\n")[0])}</span><span class="pm">${esc(r.name||"")}</span><span class="pd">${r.status==="doing"?"진행 중":"새 요청"}</span></button></li>`));
  sortedExp().filter(e=>expMine(e) && expStatus(e)!=="approved").forEach(e=>it.push(`<li><button type="button" data-act="openExp" data-id="${e.id}"><span class="ptag k-mine">내 결의서</span><span class="pt">${esc(e.title)}</span><span class="pm">${expStatus(e)==="rejected"?"반려 · 고쳐서 다시 내기":"검토 중"}</span><span class="pd tnum">${won(e.amount)}원</span></button></li>`));
  return panel(`나의 할 일 ${it.length?`<b class="tnum pcount">${it.length}</b>`:""}`, it.length ? `<ul class="plist todo">${it.slice(0,7).join("")}</ul>${it.length>7?`<p class="pmore-n">외 ${it.length-7}건</p>`:""}` : `<p class="pempty">처리할 일이 없어요</p>`, "", "todo");
}
// 오늘 생일자만. 여러 명이면 3초마다 위로 밀려 올라가며 한 명씩 (없으면 줄을 안 보여요)
function pStrip(){
  const bd = (sees("care")||S.births.length) ? births().filter(b=>b.dd===0).sort((a,b)=>a.name.localeCompare(b.name,"ko")) : [];
  if(!bd.length) return "";
  const n = bd.length; const cur = (S.tkIdx||0) % n;
  return `<div class="pstrip" role="status" aria-label="오늘 생일: ${esc(bd.map(honor).join(", "))}"><span class="pst-l">${icon("cake")}오늘 생일</span>${n>1?`<span class="pst-n tnum" aria-hidden="true">${n}명</span>`:""}
    <div class="ticker" aria-hidden="true">${bd.map((b,i)=>`<div class="tk-item ${i===cur?"on":""}"><b>${esc(b.name)}</b> ${esc((HONOR[b.role]||"님").replace(/^님$/,"님"))} 생일을 축하해요!</div>`).join("")}</div></div>`;
}
// 생일 줄 넘기기 (화면이 다시 그려져도 순서를 이어 가요)
setInterval(()=>{
  const tk = document.querySelector(".ticker"); if(!tk) return; const items = [...tk.children]; if(items.length < 2) return;
  const i = items.findIndex(x=>x.classList.contains("on")); const cur = items[i<0?0:i], next = items[((i<0?0:i)+1) % items.length];
  next.classList.add("snap"); next.classList.remove("out"); void next.offsetWidth; next.classList.remove("snap");
  cur.classList.remove("on"); cur.classList.add("out"); next.classList.add("on");
  S.tkIdx = items.indexOf(next);
}, 3000);
function dayItems(d){
  const out = []; const dt = parse(d); const m = dt.getMonth()+1, day = dt.getDate();
  const w = weekOn(d);
  if(w) out.push(w.event ? ["ev","예배", `통합예배${w.event!=="통합예배"?` · ${esc(w.event)}`:""}`] : ["svc","예배", `러너스예배 · 사회 ${esc(w.mc||"미정")} · 대표기도 ${esc(w.prayer||"미정")}${w.book?` · ${esc(verseText(w))}`:""}`]);
  eventsOn(d).forEach(ev=>out.push(["evt", (EV_CAT[ev.cat]||EV_CAT.etc)[0], `${ev.time?ev.time+" ":""}${esc(ev.title)}${ev.place?` · ${esc(ev.place)}`:""}`]));
  if(sees("care")||S.births.length) S.births.filter(b=>+b.month===m && +b.day===day).forEach(b=>out.push(["bd","생일", esc(honor(b))]));
  if(sees("care")) S.soldiers.forEach(x=>{ if(x.start===d) out.push(["army","입대", `${esc(x.name)} (${esc(BRANCH[x.branch]?.[0]||"")})`]); if(x.start && dischargeOf(x)===d) out.push(["army","전역", esc(x.name)]); });
  if(sees("finance")) S.ledger.filter(r=>r.date===d).forEach(r=>out.push(["lg", r.type==="in"?"수입":"지출", `${won(r.amount)}원 · ${esc(r.memo||r.cat||"")}`]));
  return out;
}
function pCalendar(){
  if(!S.pcYM){ const t=parse(TODAY); S.pcYM={y:t.getFullYear(), m:t.getMonth()+1}; }
  const {y,m} = S.pcYM; const sel = S.pcSel || TODAY;
  const first = new Date(y, m-1, 1), start = new Date(y, m-1, 1-first.getDay());
  const cells = Array.from({length:42},(_,i)=>{ const d=new Date(start); d.setDate(start.getDate()+i); return iso(d); });
  const dayLabel = d => { const it = dayItems(d); const dt = parse(d); return `${dt.getMonth()+1}월 ${dt.getDate()}일 ${WD[dt.getDay()]}요일${it.length?", "+it.map(x=>x[1]).join(", ")+` ${it.length}건`:""}${(()=>{ const w=weekOn(d); return w&&!w.event&&!w.prayer&&sees("social")?", 대표기도 미정":""; })()}`; };
  const missMark = d => { const w=weekOn(d); return w && !w.event && !w.prayer && sees("social") ? `<span class="miss-mk" aria-hidden="true">!</span>` : ""; };
  const dots = d => { const it = dayItems(d); const k = new Set(it.map(x=>x[0])); const w = weekOn(d); const svcMiss = w && !w.event && !w.prayer;
    return `${k.has("svc")?`<i class="dt ${svcMiss?"warn":"svc"}"></i>`:""}${k.has("ev")?`<i class="dt ev"></i>`:""}${k.has("evt")?`<i class="dt evt"></i>`:""}${k.has("bd")?`<i class="dt bd"></i>`:""}${k.has("army")?`<i class="dt army"></i>`:""}${k.has("lg")?`<i class="dt lg"></i>`:""}`; };
  const cal = `<div class="pcal">
    <div class="pcal-nav"><button class="btn icon sm" type="button" data-act="pcMonth" data-d="-1" aria-label="이전 달">${icon("chev","flip")}</button><b class="tnum">${y}년 ${m}월</b>
      <button class="btn icon sm" type="button" data-act="pcMonth" data-d="1" aria-label="다음 달">${icon("chev")}</button><button class="btn sm" type="button" data-act="pcToday">오늘</button></div>
    <div class="pcal-g">${WD.map((w,i)=>`<span class="wd ${i===0?"sun":i===6?"sat":""}">${w}</span>`).join("")}
      ${cells.map(d=>{ const dt=parse(d); const out=dt.getMonth()+1!==m; return `<button type="button" class="pday ${out?"out":""} ${d===TODAY?"today":""} ${d===sel?"sel":""} ${dt.getDay()===0?"sun":dt.getDay()===6?"sat":""}" data-act="pcDay" data-d="${d}" aria-label="${dayLabel(d)}"><span>${dt.getDate()}</span>${missMark(d)}<span class="dts">${dots(d)}</span></button>`; }).join("")}</div>
    <div class="pcal-legend"><span><i class="dt svc"></i>러너스예배</span><span><i class="dt ev"></i>통합예배</span><span><i class="dt evt"></i>일정</span><span><i class="dt warn"></i>기도 미정</span>${sees("care")||S.births.length?`<span><i class="dt bd"></i>생일</span>`:""}${sees("care")?`<span><i class="dt army"></i>군복무</span>`:""}${sees("finance")?`<span><i class="dt lg"></i>장부</span>`:""}</div></div>`;
  const it = dayItems(sel); const sd = parse(sel);
  const list = `<div class="pday-list"><h3><b class="tnum">${sel.slice(0,4)}.${pad(sd.getMonth()+1)}.${pad(sd.getDate())}</b> (${WD[sd.getDay()]}) </h3>
    ${it.length ? `<ul>${it.map(([k,l,v])=>`<li><span class="ptag k-${k}">${l}</span><span>${v}</span></li>`).join("")}</ul>` : `<p class="pempty">등록된 일정이 없어요</p>`}</div>`;
  return panel("달력", `<div class="pcal-wrap">${cal}${list}</div>`, `<a class="pnl-more" href="#cal">전체 달력${icon("chev")}</a>`, "cal");
}
function pStatus(){
  const tabs = [];
  if(sees("care")||S.births.length){ const bs = births().filter(b=>b.dd<=14).sort((a,b)=>a.dd-b.dd).slice(0,8);
    tabs.push(["bd","다가오는 생일", bs.length?`<ul class="plist">${bs.map(b=>`<li><div><span class="pt">${esc(honor(b))}</span><span class="pd tnum">${b.month}/${b.day}</span>${ddChip(b.dd)}</div></li>`).join("")}</ul>`:`<p class="pempty">2주 안에 생일이 없어요</p>`]); }
  if(sees("care")){ const xs = S.soldiers.filter(x=>x.start).map(x=>({x, st:armyStat(x)})).filter(o=>!o.st.done).sort((a,b)=>a.st.left-b.st.left);
    tabs.push(["army","군복무", xs.length?`<ul class="plist">${xs.map(({x,st})=>`<li><div><span class="pt">${esc(x.name)} <small>${esc(BRANCH[x.branch]?.[0]||"")}</small></span><span class="pbar"><i style="width:${st.pct}%"></i></span><span class="pd tnum">${st.before?`입대 D-${dayDiff(TODAY,x.start)}`:`D-${st.left}`}</span></div></li>`).join("")}</ul>`:`<p class="pempty">복무 중인 사람이 없어요</p>`]); }
  if(sees("finance")){ const all = ledgerRows(); const key = TODAY.slice(0,7); const mo = all.filter(r=>r.date.startsWith(key));
    const bal = all.length ? all[all.length-1].bal : 0;
    tabs.push(["lg","이번 달 장부", `<div class="plg"><div><span>수입</span><b class="in tnum">+${won(sumOf(mo,"in"))}</b></div><div><span>지출</span><b class="out tnum">−${won(sumOf(mo,"out"))}</b></div><div><span>잔액</span><b class="tnum">${won(bal)}</b></div></div>
      <ul class="plist">${mo.slice(-5).reverse().map(r=>`<li><div><span class="pd tnum">${pmd(r.date)}</span><span class="pt">${esc(r.memo||r.cat||"")}</span><span class="pd tnum ${r.type}">${r.type==="in"?"+":"−"}${won(r.amount)}</span></div></li>`).join("")}</ul>`]); }
  if(isLeader()){ const sun = sundayOn(TODAY);
    const rows = TEAMS.map(t=>{ const ms=teamMembers(t.id); const w=S.tweeks?.[sun+"_"+t.id]; const on = ms.filter(n=>["o","on"].includes(w?.att?.[n])).length; return {t, ms, on}; }).filter(x=>x.ms.length);
    tabs.push(["att","이번 주 출석", `<ul class="plist">${rows.map(({t,ms,on})=>`<li><div><span class="pt" style="--tc:${t.c}"><span class="team-dot"></span> ${t.name}</span><span class="pbar"><i style="width:${Math.round(on/ms.length*100)}%;background:${t.c}"></i></span><span class="pd tnum">${on}/${ms.length}</span></div></li>`).join("")}</ul>`]); }
  if(!tabs.length) return "";
  const cur = tabs.find(t=>t[0]===S.psTab) || tabs[0];
  return panel("현황", `<div class="ptabs" role="tablist">${tabs.map(t=>`<button type="button" role="tab" data-act="psTab" data-v="${t[0]}" aria-selected="${t===cur}">${t[1]}</button>`).join("")}</div>${cur[2]}`, "", "status");
}
function vPortal(){
  const name = firstName(myName());
  return `<div class="portal">
    <div class="portal-hi"><b>${esc(name||"러너스")}님</b>, 안녕하세요 <span>${TODAY.slice(0,4)}.${TODAY.slice(5,7)}.${TODAY.slice(8)} (${WD[parse(TODAY).getDay()]})</span></div>
    ${pStrip()}
    ${S.posts.length ? `<div class="pg two-a">${S.posts.some(p=>p.pinned && isNew(p)) ? pNotice()+pTodo() : pTodo()+pNotice()}</div>`
      : `${pTodo()}<a class="pnote-line" href="${isDesk()?"#notice":"#board"}"><b>공지사항</b><span>아직 공지가 없어요</span>${icon("chev")}</a>`}
    <div class="pg two">${pCalendar()}${pStatus()}</div>
  </div>`;
}
// PC 메뉴: 전자결재 · 일정관리 · 부서관리 · 커뮤니티 (왼쪽엔 세부 메뉴)
const DEPT_MENU = [["leaders","리더단"],["social","사회부"],["care","챙김부"],["finance","총무부"]];
function deskSections(){
  const depts = DEPT_MENU.filter(([d])=>sees(d)).sort((a,b)=>can(b[0])-can(a[0])).map(([d,l])=>[DEPTS[d].home, l, d]);
  return [
    { id:"eapp", t:"전자결재", items:[["eapp","지출결의"]] },
    { id:"sched", t:"일정관리", items:[["cal","안암일정"]] },
    ...(depts.length ? [{ id:"dept", t:"부서관리", items:depts }] : []),
    { id:"comm", t:"커뮤니티", items:[["notice","공지사항"], ...(S.isAdmin?[["reqboard","요청게시판"]]:[])] },
  ];
}
const MY_SECTION = () => ({ id:"my", t:"마이페이지", items:[["more","설정"],["myteam","우리 팀"], ...(S.isAdmin?[["members","멤버 관리"]]:[["requests","내 수정 요청"]])] });
function sectionOf(r){
  if(["more","members","myteam","mhome"].includes(r) || (r==="requests" && !S.isAdmin)) return "my";
  if(["eapp","expense","expCheck","expenses","expReview","expForm"].includes(r)) return "eapp";
  if(r==="cal") return "sched";
  if(["notice","post","board","reqboard","requests"].includes(r)) return "comm";
  const d = ROUTE_DEPT[r]; if(d && d!=="home") return "dept";
  return null;
}
function pageTitle(r){ if(["more","members","myteam","mhome"].includes(r)) return ({more:"설정",members:"멤버 관리",myteam:"우리 팀",mhome:"우리 팀"})[r]; if(r==="expForm") return S.expFormId ? "지출결의서 고치기" : "지출결의서 작성"; return ({ eapp:"지출결의", expense:"지출결의서", expCheck:"지출결의서", expenses:"지출결의", expReview:"결재하기", cal:"안암일정", notice:"공지사항", post:"공지사항", board:"공지사항", reqboard:"요청게시판", requests:S.isAdmin?"요청게시판":"내 수정 요청" })[r] || ""; }
// 맨 위 줄 (PC): 이번 주일 · 할 일 · 이름
function todoCount(){
  const r = myRoles(); let n = r ? ((r.mc && (r.blanks || !sees("social")))?1:0) + (r.pr?1:0) : 0;
  n += sortedExp().filter(e=>expMine(e) && expStatus(e)!=="approved").length;
  if(can("finance")) n += S.expenses.filter(e=>expStatus(e)==="submitted").length;
  if(S.isAdmin) n += S.members.filter(m=>m.status==="pending").length + S.requests.filter(r=>r.status!=="done").length;
  return n;
}
function renderTopInfo(r){
  const el = document.getElementById("topmid"); if(!el) return;
  const nx = nextService(); const n = todoCount();
  let svc = "";
  if(nx){ const dd = dday(nx.date);
    svc = `<a class="tm-svc" href="${sees("social")?"#schedule":"#cal"}"><span class="tm-k">이번 주일</span><b class="tnum">${pmd(nx.date)} (${WD[parse(nx.date).getDay()]})</b>
      <span class="tm-sep"></span><span class="tm-k">사회</span><b>${esc(nx.mc||"미정")}</b><span class="tm-k">대표기도</span><b>${esc(nx.prayer||"미정")}</b>
      <span class="tm-dd tnum ${dd<=3?"warn":""}">${dd===0?"오늘":`D-${dd}`}</span></a>`; }
  const html = `<span class="tm-gap"></span>${svc}<span class="tm-gap"></span>
    <a class="tm-todo" href="#portal" data-act="goTodo" aria-label="나의 할 일 ${n}건" title="나의 할 일">${icon("list")}${n?`<i class="tnum">${n>99?"99+":n}</i>`:""}</a>
    <a class="tm-me" href="#more"><b>${esc(myName()||"")}</b>님</a><button class="tm-out" type="button" data-act="logout" aria-label="로그아웃" title="로그아웃">${icon("logout")}</button>`;
  if(el.dataset.html !== html){ el.innerHTML = html; el.dataset.html = html; }
}
function renderDeskMenu(r){
  const nav = document.getElementById("deskmenu"); if(!nav) return;
  const secs = deskSections(); const cur = r==="portal" ? "portal" : sectionOf(r);
  const key = secs.map(x=>x.id+x.items.length).join() + "|" + cur;
  if(nav.dataset.key === key) return; nav.dataset.key = key;
  const mx = Math.max(...secs.map(x=>x.items.length)); nav.style.setProperty("--mm-h", (mx*36+28)+"px");
  if(!nav.dataset.bound){ nav.dataset.bound = 1; nav.addEventListener("click", e=>{ if(e.target.closest(".dm-drop a, li > a")) nav.classList.add("mm-off"); }); nav.addEventListener("mouseleave", ()=>nav.classList.remove("mm-off")); }
  nav.innerHTML = `<div class="wrap"><ul>${secs.map(x=>`<li class="${cur===x.id?"on":""}"><a href="#${x.items[0][0]}" ${x.items[0][2]?`data-act="deskDept" data-d="${x.items[0][2]}"`:""}>${x.t}</a>
      <div class="dm-drop">${x.items.map(([h,l,d])=>`<a href="#${h}" ${d?`data-act="deskDept" data-d="${d}"`:""}><span>${l}</span></a>`).join("")}</div></li>`).join("")}</ul></div>`;
}
// PC: 왼쪽 세부 메뉴 + 제목·위치 표시로 감싸기
function deskLayout(r, html){
  const sid = sectionOf(r); const sec = sid==="my" ? MY_SECTION() : deskSections().find(x=>x.id===sid); if(!sec) return html;
  const curDept = ROUTE_DEPT[r];
  const side = sec.items.map(([h,l,d])=>{
    const on = d ? curDept===d : (sectionOf(r)===sid && (h===r || pageTitle(r)===l || (h==="myteam" && r==="mhome")));
    const sub = d && on ? `<div class="dside-sub">${DEPTS[d].tabs.filter(t=>t[0]!=="more" && (!t[2]||can(d))).map(([k,lb])=>`<a href="#${k}" class="${k===r||(r==="team"&&k==="lead")?"on":""}">${lb}</a>`).join("")}</div>` : "";
    return `<a href="#${h}" class="${on?"on":""}" ${d?`data-act="deskDept" data-d="${d}"`:""}>${l}</a>${sub}`; }).join("");
  const title = sid==="dept" ? (DEPT_MENU.find(x=>x[0]===curDept)?.[1]||"") : pageTitle(r);
  // 화면 안에 자기 제목이 있는 곳은 위치 표시만
  const showHead = sid!=="dept" && sid!=="my" && !["requests","expReview","expense","expCheck"].includes(r);
  return `<div class="dlayout"><aside class="dside"><div class="dside-h">${sec.t}</div><nav>${side}</nav></aside>
    <div class="dmain"><div class="dhead ${showHead?"":"slim"}">${showHead?`<h1>${title}</h1>`:""}<div class="crumb"><a href="#portal" aria-label="홈으로">홈</a><i>/</i>${sec.t}<i>/</i><b>${title}</b></div></div>${html}</div></div>`;
}

/* ---------- PC: 전자결재 · 지출결의 문서함 ---------- */
const EAPP_PER = 15;
function eappRows(){
  const f = S.eF || (S.eF = { box: can("finance") ? "todo" : "mine", st:"all", year: TODAY.slice(0,4), q:"" });
  let xs = sortedExp();
  // 문서번호: 해마다 낸 순서대로
  const byYear = {}; [...S.expenses].sort((a,b)=>(tsOf(a)||0)-(tsOf(b)||0)).forEach(e=>{ const y=(e.date||TODAY).slice(0,4); byYear[y]=(byYear[y]||0)+1; e._no=`지출결의${y}-${String(byYear[y]).padStart(4,"0")}`; });
  if(f.box==="mine") xs = xs.filter(expMine); else if(f.box==="todo") xs = xs.filter(e=>expStatus(e)==="submitted");
  if(f.st!=="all") xs = xs.filter(e=>expStatus(e)===f.st);
  if(f.year) xs = xs.filter(e=>(e.date||"").startsWith(f.year));
  if(f.q) xs = xs.filter(e=>(e.title+" "+(e.place||"")+" "+(e.name||"")).toLowerCase().includes(f.q.toLowerCase()));
  return xs;
}
const ST_TXT = { submitted:"검토 중", approved:"승인", rejected:"반려" };
function vEapp(){ if(!isDesk()) return vEappM();
  const f = S.eF || (eappRows(), S.eF); const xs = eappRows(); const fin = can("finance");
  const pages = Math.max(1, Math.ceil(xs.length/EAPP_PER)); const pg = Math.min(S.ePage||1, pages); const slice = xs.slice((pg-1)*EAPP_PER, pg*EAPP_PER);
  const years = [...new Set([TODAY.slice(0,4), ...S.expenses.map(e=>(e.date||"").slice(0,4)).filter(Boolean)])].sort().reverse();
  const opt = (v,l,cur) => `<option value="${v}" ${v===cur?"selected":""}>${l}</option>`;
  const boxes = [["mine","내 문서"], ...(fin?[["todo","결재할 문서"],["all","전체 문서"]]:[])];
  return `<div class="dtool"><button type="button" data-act="newExp">${icon("receipt")}<span>지출결의서 작성</span></button>
      ${fin?`<a href="#expReview" data-act="deskDept" data-d="finance">${icon("check")}<span>결재하기 <small class="tnum">${S.expenses.filter(e=>expStatus(e)==="submitted").length?`(${S.expenses.filter(e=>expStatus(e)==="submitted").length})`:"· 대기 0"}</small></span></a>`:""}</div>
    <div class="dsec-h"><h2>지출결의서 목록</h2><div class="dbtns"><button class="btn sm" type="button" data-act="eReset">${icon("upload","rot")}검색 조건 지우기</button><button class="btn sm ok" type="button" data-act="eCsv">${icon("download")}현재 목록 받기</button></div></div>
    <div class="dfilter">
      <label><span>문서함</span><div class="select-wrap"><select data-ef="box">${boxes.map(([v,l])=>opt(v,l,f.box)).join("")}</select>${icon("down")}</div></label>
      <label><span>결재상태</span><div class="select-wrap"><select data-ef="st">${opt("all","전체",f.st)}${opt("submitted","검토 중",f.st)}${opt("approved","승인",f.st)}${opt("rejected","반려",f.st)}</select>${icon("down")}</div></label>
      <label><span>연도</span><div class="select-wrap"><select data-ef="year">${opt("","전체",f.year)}${years.map(y=>opt(y,y,f.year)).join("")}</select>${icon("down")}</div></label>
      <label class="wide"><span>검색</span><input id="ef-q" class="keep-val" placeholder="제목·지출처·작성자" value="${esc(f.q)}" autocomplete="off"></label>
    </div>
    <div class="dtable-wrap"><table class="dtable"><thead><tr><th>순번</th><th>문서분류</th><th>문서번호</th><th class="l">제목</th><th>작성자</th><th class="r">금액</th><th>결재상태</th><th>결재자</th><th>지출일</th><th>등록일</th></tr></thead>
      <tbody>${slice.map((e,i)=>`<tr data-act="${fin&&!expMine(e)?"pOpenExp":"openExp"}" data-id="${e.id}" tabindex="0"><td class="tnum">${xs.length-((pg-1)*EAPP_PER+i)}</td><td>지출결의서</td><td class="tnum">${e._no||""}</td>
        <td class="l"><span class="dt-t">${esc(e.title)}</span>${e.files?`<span class="dt-clip">${icon("image")}${e.files}</span>`:""}</td><td>${esc(e.name||"")}</td><td class="r tnum">${won(e.amount)}</td>
        <td><span class="dst st-${expStatus(e)}">${ST_TXT[expStatus(e)]}</span></td><td>${esc(e.reviewedBy||e.checkedBy||"")}</td><td class="tnum">${e.date||""}</td><td class="tnum">${tsOf(e)?iso(new Date(tsOf(e))):""}</td></tr>`).join("")
        || `<tr><td colspan="10" class="dt-empty">${f.box==="todo"?`결재할 문서가 없어요 · 새로 들어오면 알림으로 알려 드려요 <button class="btn sm" type="button" data-act="eBox" data-v="mine">내 문서 보기</button>`:"해당하는 문서가 없어요"}</td></tr>`}</tbody></table></div>
    ${pager(pg, pages, "ePage")}`;
}
function pager(pg, pages, key){
  if(pages<=1) return "";
  const nums = []; const a = Math.max(1, pg-4), b = Math.min(pages, a+9);
  for(let i=a;i<=b;i++) nums.push(i);
  return `<div class="dpager"><button type="button" data-act="pgGo" data-k="${key}" data-p="1" aria-label="처음">«</button><button type="button" data-act="pgGo" data-k="${key}" data-p="${Math.max(1,pg-1)}" aria-label="이전">‹</button>
    ${nums.map(n=>`<button type="button" data-act="pgGo" data-k="${key}" data-p="${n}" class="${n===pg?"on":""}">${n}</button>`).join("")}
    <button type="button" data-act="pgGo" data-k="${key}" data-p="${Math.min(pages,pg+1)}" aria-label="다음">›</button><button type="button" data-act="pgGo" data-k="${key}" data-p="${pages}" aria-label="끝">»</button></div>`;
}
function downloadCsv(name, rows){
  const csv = "﻿" + rows.map(r=>r.map(v=>`"${String(v??"").replace(/"/g,'""')}"`).join(",")).join("\r\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], {type:"text/csv;charset=utf-8"})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/* ---------- PC: 일정관리 · 안암일정 (큰 달력) ---------- */
// 등록 일정: 운영자(어느 부서든)와 관리자가 등록, 승인된 멤버 모두 봐요
const EV_CAT = { meet:["모임","var(--c-evt)"], event:["행사","var(--c-evt)"], edu:["교육","var(--c-evt)"], etc:["기타","var(--c-evt)"] };
const canAddEvent = () => S.isAdmin || editOf(S.member).length > 0;
const canEditEvent = ev => S.isAdmin || ev.by === S.user?.uid;
const eventsOn = d => S.events.filter(ev=>ev.date && d >= ev.date && d <= (ev.end || ev.date)).sort((a,b)=>(a.time||"99").localeCompare(b.time||"99"));
// 주일: 러너스예배 / 통합예배 두 가지로만
const SVC_TIME = "오후 2시";
const svcKind = w => w.event ? "통합예배" : "러너스예배";
function calEntries(d){
  const out = []; const dt = parse(d); const m = dt.getMonth()+1, day = dt.getDate(); const F = S.calF || "all";
  const w = weekOn(d);
  const me = myName(); const mine = w && !w.event && me && (w.mc===me || w.prayer===me);
  if(w && (F==="all"||F==="svc"||(F==="my"&&mine))) out.push(w.event ? {k:"ev", tag:"예배", t:`통합예배${w.event && w.event!=="통합예배" ? ` · ${esc(w.event)}` : ""}`, act:can("social")?`data-act="editWeek" data-date="${d}"`:""}
    : {k:"svc", tag:"예배", t:`러너스예배<small>사회 ${esc(w.mc||"미정")} · 기도 ${esc(w.prayer||"미정")}</small>`, miss:sees("social") && !w.prayer, act:can("social")?`data-act="editWeek" data-date="${d}"`:sees("social")?`data-act="openScript" data-date="${d}"`:""});
  if(F==="all"||F==="evt") eventsOn(d).forEach(ev=>{ const [cl,cc]=EV_CAT[ev.cat]||EV_CAT.etc; out.push({k:"evt", tag:cl, color:cc, t:`${ev.time?`<b class="tnum">${ev.time}</b> `:""}${esc(ev.title)}`, act:`data-act="viewEvent" data-id="${ev.id}"`}); });
  if(F==="all"||F==="bd") S.births.filter(b=>+b.month===m && +b.day===day).forEach(b=>out.push({k:"bd", tag:"생일", t:esc(honor(b)), act:can("care")&&b.id?`data-act="editBirth" data-id="${b.id}"`:""}));
  if(sees("care") && (F==="all"||F==="army")) S.soldiers.forEach(x=>{ if(!x.start) return; if(x.start===d) out.push({k:"army", tag:"입대", t:esc(x.name), act:can("care")?`data-act="editSoldier" data-id="${x.id}"`:""}); if(dischargeOf(x)===d) out.push({k:"army", tag:"전역", t:esc(x.name), act:can("care")?`data-act="editSoldier" data-id="${x.id}"`:""}); });
  return out;
}
function eventSheet(id, date){
  const ev = id ? S.events.find(x=>x.id===id) : null; const cat = ev?.cat || "meet";
  openSheet(ev?"일정 고치기":"일정 등록", `<div class="fields">
    <label class="field"><span>제목</span><input id="ev-title" maxlength="60" autocomplete="off" placeholder="예: 리더 모임, 가을 MT" value="${esc(ev?.title||"")}"></label>
    <div class="field"><span class="lab" id="lab-evc">분류</span><div class="seg" role="radiogroup" aria-labelledby="lab-evc">${Object.entries(EV_CAT).map(([k,[l]])=>`<button type="button" role="radio" data-act="evCat" data-v="${k}" aria-pressed="${cat===k}" aria-checked="${cat===k}">${l}</button>`).join("")}</div></div>
    <div class="ev-two"><label class="field"><span>날짜</span><input type="date" id="ev-date" value="${ev?.date||date||TODAY}"></label>
      <label class="field"><span>시간 (선택)</span><input type="time" id="ev-time" value="${ev?.time||""}"></label></div>
    <label class="field"><span>끝나는 날 (여러 날일 때만)</span><input type="date" id="ev-end" value="${ev?.end||""}"></label>
    <label class="field"><span>장소 (선택)</span><input id="ev-place" maxlength="60" autocomplete="off" value="${esc(ev?.place||"")}"></label>
    <label class="field"><span>메모 (선택)</span><textarea id="ev-memo" rows="3" maxlength="300">${esc(ev?.memo||"")}</textarea></label>
  </div>`, `${ev?`<button class="btn danger" type="button" data-act="delEvent" data-id="${ev.id}">삭제</button>`:""}<button class="btn pri ${ev?"":"block"}" type="button" data-act="saveEvent" data-id="${ev?.id||""}">${ev?"저장":"등록"}</button>`);
}
function eventView(id){
  const ev = S.events.find(x=>x.id===id); if(!ev) return; const [cl,cc]=EV_CAT[ev.cat]||EV_CAT.etc;
  const when = `${dotDate(ev.date)}${ev.end&&ev.end!==ev.date?` ~ ${dotDate(ev.end)}`:""}${ev.time?` ${ev.time}`:""}`;
  openSheet(esc(ev.title), `<div class="fields ev-view">
    <div class="field"><span>분류</span><span class="readout"><span class="ptag" style="background:color-mix(in srgb,${cc} 14%,transparent);color:${cc}">${cl}</span></span></div>
    <div class="field"><span>언제</span><span class="readout tnum">${when}</span></div>
    ${ev.place?`<div class="field"><span>장소</span><span class="readout">${esc(ev.place)}</span></div>`:""}
    ${ev.memo?`<div class="field"><span>메모</span><span class="readout" style="white-space:pre-wrap">${esc(ev.memo)}</span></div>`:""}
    <div class="field"><span>등록</span><span class="readout">${esc(ev.byName||"")}</span></div></div>`,
    canEditEvent(ev) ? `<button class="btn pri block" type="button" data-act="editEvent" data-id="${ev.id}">${icon("edit")}고치기</button>` : "");
}
function vCal(){ if(!isDesk()) return vCalM();
  if(!S.calYM){ const t=parse(TODAY); S.calYM={y:t.getFullYear(), m:t.getMonth()+1}; }
  const {y,m} = S.calYM; const F = S.calF || "all";
  const first = new Date(y, m-1, 1), start = new Date(y, m-1, 1-first.getDay());
  const weeksN = Math.ceil((first.getDay() + new Date(y, m, 0).getDate())/7);
  const cells = Array.from({length:weeksN*7},(_,i)=>{ const d=new Date(start); d.setDate(start.getDate()+i); return iso(d); });
  const filters = [["all","전체"],["my","내 담당"],["svc","예배"],["evt","일정"],["bd","생일"], ...(sees("care")?[["army","군복무"]]:[])];
  return `<div class="dsec-h cal-top"><div class="cal-f">${filters.map(([k,l])=>`<button type="button" class="${F===k?"on":""}" data-act="calF" data-v="${k}">${l}</button>`).join("")}</div>
      <div class="cal-nav"><button class="btn icon sm" type="button" data-act="calMonth" data-d="-1" aria-label="이전 달">${icon("chev","flip")}</button><b class="tnum">${y}년 ${m}월</b><button class="btn icon sm" type="button" data-act="calMonth" data-d="1" aria-label="다음 달">${icon("chev")}</button></div>
      <div class="dbtns"><button class="btn sm" type="button" data-act="calToday">오늘</button>${canAddEvent()?`<button class="btn sm pri" type="button" data-act="newEvent">${icon("plus")}일정 등록</button>`:""}</div></div>
    <div class="bigcal"><div class="bc-h">${WD.map((w,i)=>`<span class="${i===0?"sun":i===6?"sat":""}">${w}</span>`).join("")}</div>
      <div class="bc-g">${cells.map(d=>{ const dt=parse(d); const out=dt.getMonth()+1!==m; const es=calEntries(d);
        return `<div class="bc-c ${out?"out":""} ${d===TODAY?"today":""} ${dt.getDay()===0?"sun":dt.getDay()===6?"sat":""}" ${canAddEvent()?`data-act="newEvent" data-date="${d}" title="이 날 일정 등록"`:""}><span class="bc-d tnum">${dt.getDate()}</span>
          <div class="bc-es">${es.map(e=>`<${e.act?"button type=\"button\"":"div"} class="bc-e k-${e.k} ${e.miss?"miss":""}" ${e.act}><span class="ptag k-${e.k}" ${e.color?`style="background:color-mix(in srgb,${e.color} 14%,transparent);color:${e.color}"`:""}>${e.tag}</span><span class="bc-t">${e.t}</span></${e.act?"button":"div"}>`).join("")}</div></div>`; }).join("")}</div></div>`;
}

/* ---------- 휴대폰: 지출결의 · 커뮤니티 · 안암일정 ---------- */
function vEappM(){
  const f = S.eF || (eappRows(), S.eF); const xs = eappRows(); const fin = can("finance");
  const boxes = [["mine","내 문서"], ...(fin?[["todo","결재할 문서"],["all","전체"]]:[])];
  const sts = [["all","전체"],["submitted","검토 중"],["approved","승인"],["rejected","반려"]];
  return `${head("지출결의", xs.length?`${xs.length}건 · ${won(xs.reduce((t,e)=>t+(+e.amount||0),0))}원`:"", `<button class="btn pri" type="button" data-act="newExp">${icon("edit")}작성</button>`, "전자결재")}
    ${boxes.length>1?`<div class="seg" role="group" aria-label="문서함">${boxes.map(([v,l])=>`<button type="button" data-act="eBox" data-v="${v}" aria-pressed="${f.box===v}">${l}</button>`).join("")}</div>`:""}
    <div class="chips-row">${sts.map(([v,l])=>`<button type="button" class="fchip ${f.st===v?"on":""}" data-act="eSt" data-v="${v}">${l}</button>`).join("")}</div>
    <div class="er-list">${xs.map(e=>`<div class="er-item">${expRow(e)}${fin && expStatus(e)==="submitted" && !expMine(e) ? `<div class="er-acts"><button class="btn sm danger" type="button" data-act="rejectExp" data-id="${e.id}">반려</button><button class="btn sm ok" type="button" data-act="approveExp" data-id="${e.id}">${icon("check")}승인</button></div>` : ""}</div>`).join("")
      || `<div class="card">${empty(f.box==="todo"?"결재할 문서가 없어요":"해당하는 결의서가 없어요", f.box==="todo"?"새로 들어오면 알림으로 알려 드려요":"","wave", f.box==="todo"?`<button class="btn" type="button" data-act="eBox" data-v="mine">내 문서 보기</button>`:`<button class="btn pri" type="button" data-act="newExp">작성하기</button>`)}</div>`}</div>`;
}
function vCommM(tab){
  const seg = !S.isAdmin ? "" : `<div class="seg" role="group" aria-label="커뮤니티"><a href="#notice" class="${tab==="notice"?"on":""}" aria-current="${tab==="notice"?"page":"false"}">공지사항</a><a href="#reqboard" class="${tab==="req"?"on":""}" aria-current="${tab==="req"?"page":"false"}">요청게시판</a></div>`;
  if(tab==="notice") return `${head("공지사항", `${S.posts.length}개의 글`, `<button class="btn pri" type="button" data-act="newPost">${icon("edit")}글쓰기</button>`, "커뮤니티")}${seg}
    <div class="card list">${sortedPosts().map(postRow).join("") || `<div style="padding:8px">${empty("첫 글을 남겨 주세요","","wave",`<button class="btn pri" type="button" data-act="newPost">글쓰기</button>`)}</div>`}</div>`;
  const xs = [...S.requests].filter(r=>S.isAdmin || r.uid===S.user?.uid).sort((a,b)=>(tsOf(b)||0)-(tsOf(a)||0));
  return `${head("요청게시판", xs.length?`${xs.length}건`:"", `<button class="btn pri" type="button" data-act="newReq">${icon("edit")}요청하기</button>`, "커뮤니티")}${seg}
    <div class="card list">${xs.map(r=>reqRow(r, S.isAdmin)).join("") || `<div style="padding:8px">${empty("아직 요청이 없어요","","wave",`<button class="btn pri" type="button" data-act="newReq">요청하기</button>`)}</div>`}</div>`;
}
function vCalM(){
  if(!S.calYM){ const t=parse(TODAY); S.calYM={y:t.getFullYear(), m:t.getMonth()+1}; }
  const {y,m} = S.calYM; const sel = S.calSel || TODAY; const F = S.calF || "all";
  const first = new Date(y, m-1, 1), start = new Date(y, m-1, 1-first.getDay());
  const weeksN = Math.ceil((first.getDay() + new Date(y, m, 0).getDate())/7);
  const cells = Array.from({length:weeksN*7},(_,i)=>{ const d=new Date(start); d.setDate(start.getDate()+i); return iso(d); });
  const filters = [["all","전체"],["my","내 담당"],["svc","예배"],["evt","일정"],["bd","생일"], ...(sees("care")?[["army","군복무"]]:[])];
  const it = calEntries(sel); const sd = parse(sel);
  return `${head("안암일정", "", canAddEvent()?`<button class="btn pri" type="button" data-act="newEvent" data-date="${sel}">${icon("plus")}일정 등록</button>`:"", "일정관리")}
    <div class="chips-row">${filters.map(([k,l])=>`<button type="button" class="fchip ${F===k?"on":""}" data-act="calF" data-v="${k}">${l}</button>`).join("")}</div>
    <div class="card mcal">
      <div class="pcal-nav"><button class="btn icon sm" type="button" data-act="calMonth" data-d="-1" aria-label="이전 달">${icon("chev","flip")}</button><b class="tnum">${y}년 ${m}월</b>
        <button class="btn icon sm" type="button" data-act="calMonth" data-d="1" aria-label="다음 달">${icon("chev")}</button><button class="btn sm" type="button" data-act="calToday">오늘</button></div>
      <div class="pcal-g">${WD.map((w,i)=>`<span class="wd ${i===0?"sun":i===6?"sat":""}">${w}</span>`).join("")}
        ${cells.map(d=>{ const dt=parse(d); const out=dt.getMonth()+1!==m; const ks=new Set(calEntries(d).map(e=>e.k));
          return `<button type="button" class="pday ${out?"out":""} ${d===TODAY?"today":""} ${d===sel?"sel":""} ${dt.getDay()===0?"sun":dt.getDay()===6?"sat":""}" data-act="calSel" data-d="${d}" aria-label="${dt.getMonth()+1}월 ${dt.getDate()}일"><span>${dt.getDate()}</span><span class="dts">${[...ks].map(k=>`<i class="dt ${k}"></i>`).join("")}</span></button>`; }).join("")}</div>
    </div>
    ${section(`${sd.getMonth()+1}월 ${sd.getDate()}일 (${WD[sd.getDay()]})`, `<div class="card list">${it.length ? it.map(e=>`<${e.act?"button type=\"button\"":"div"} class="row mcal-e" ${e.act}><span class="ptag k-${e.k}" ${e.color?`style="background:color-mix(in srgb,${e.color} 14%,transparent);color:${e.color}"`:""}>${e.tag}</span><span class="main"><span class="t">${e.t}</span></span>${e.act?icon("chev","chev"):""}</${e.act?"button":"div"}>`).join("") : `<p class="pempty">등록된 일정이 없어요</p>`}</div>`)}`;
}

/* ---------- PC: 커뮤니티 · 공지사항 / 요청게시판 (표) ---------- */
const BOARD_PER = 15;
function vNotice(){ if(!isDesk()) return vCommM("notice");
  const q = (S.nQ||"").toLowerCase(); const xs = sortedPosts().filter(p=>!q || ((p.title||"")+" "+(p.name||"")).toLowerCase().includes(q));
  const pages = Math.max(1, Math.ceil(xs.length/BOARD_PER)); const pg = Math.min(S.nPage||1, pages); const slice = xs.slice((pg-1)*BOARD_PER, pg*BOARD_PER);
  let n = xs.filter(p=>!p.pinned).length;
  return `<div class="dsec-h"><h2>공지사항 목록</h2><div class="dbtns"><button class="btn sm pri" type="button" data-act="newPost">${icon("edit")}글쓰기</button></div></div>
    <div class="dfilter"><label class="wide"><span>검색어</span><input id="n-q" class="keep-val" placeholder="제목·작성자" value="${esc(S.nQ||"")}" autocomplete="off"></label></div>
    <div class="dtable-wrap"><table class="dtable"><thead><tr><th style="width:80px">순번</th><th class="l">제목</th><th style="width:90px">댓글</th><th style="width:120px">작성자</th><th style="width:150px">등록일</th></tr></thead>
      <tbody>${slice.map(p=>{ const no = p.pinned ? `<span class="ptag">공지</span>` : n--; const t = tsOf(p);
        return `<tr data-act="openPost" data-id="${p.id}" tabindex="0" class="${p.pinned?"pinned":""}"><td class="tnum">${no}</td><td class="l"><span class="dt-t">${esc(p.title||"")}</span>${isNew(p)?`<span class="pnew">N</span>`:""}</td>
          <td class="tnum">${p.commentCount||0}</td><td>${esc(p.name||"")}</td><td class="tnum">${t?`${iso(new Date(t))} ${pad(new Date(t).getHours())}:${pad(new Date(t).getMinutes())}`:""}</td></tr>`; }).join("")
        || `<tr><td colspan="5" class="dt-empty">아직 글이 없어요 · 모임 소식이나 안내를 러너스 모두에게 알리는 곳이에요 <button class="btn sm pri" type="button" data-act="newPost">첫 글 쓰기</button></td></tr>`}</tbody></table></div>
    ${pager(pg, pages, "nPage")}`;
}
function vReqBoard(){ if(!isDesk()) return vCommM("req");
  const admin = S.isAdmin; const st = S.rbSt || "all";
  const xs = [...S.requests].filter(r=>admin || r.uid===S.user?.uid).filter(r=>st==="all" || (r.status||"open")===st).sort((a,b)=>(tsOf(b)||0)-(tsOf(a)||0));
  const pages = Math.max(1, Math.ceil(xs.length/BOARD_PER)); const pg = Math.min(S.rbPage||1, pages); const slice = xs.slice((pg-1)*BOARD_PER, pg*BOARD_PER);
  return `<div class="dsec-h"><h2>${admin?"요청 목록":"내가 보낸 요청"}</h2><div class="dbtns"><button class="btn sm pri" type="button" data-act="newReq">${icon("edit")}요청하기</button></div></div>
    <div class="dfilter"><label><span>처리상태</span><div class="select-wrap"><select data-rb="st"><option value="all">전체</option>${Object.entries(REQ_ST).map(([k,[l]])=>`<option value="${k}" ${st===k?"selected":""}>${l}</option>`).join("")}</select>${icon("down")}</div></label></div>
    <div class="dtable-wrap"><table class="dtable"><thead><tr><th style="width:70px">순번</th><th style="width:110px">분류</th><th class="l">내용</th><th style="width:170px">화면</th><th style="width:110px">작성자</th><th style="width:110px">처리상태</th><th style="width:120px">등록일</th></tr></thead>
      <tbody>${slice.map((r,i)=>{ const [cl,cc]=REQ_CAT[r.cat]||REQ_CAT.etc; const [sl,sc]=REQ_ST[r.status||"open"]||REQ_ST.open; const t=tsOf(r);
        return `<tr data-act="openReq" data-id="${r.id}" tabindex="0"><td class="tnum">${xs.length-((pg-1)*BOARD_PER+i)}</td><td><span class="ptag" style="background:color-mix(in srgb,${cc} 14%,transparent);color:${cc}">${cl}</span></td>
          <td class="l"><span class="dt-t">${esc(String(r.text||"").split("\n")[0])}</span>${r.reply?`<span class="dt-re">답변</span>`:""}</td><td>${esc(r.where||"")}</td><td>${esc(r.name||"")}</td><td><span class="chip ${sc} plain">${sl}</span></td><td class="tnum">${t?iso(new Date(t)):""}</td></tr>`; }).join("")
        || `<tr><td colspan="7" class="dt-empty">요청이 없어요</td></tr>`}</tbody></table></div>
    ${pager(pg, pages, "rbPage")}`;
}

function renderQuick(){
  const q = document.getElementById("quick"); if(!q) return;
  const items = [["newExp","receipt","결의서 쓰기"], ["qReq","edit","수정 요청"]];
  if(sees("social")) items.push(["qScript","doc","사회 원고"]);
  if(sees("finance")) items.push(["qLedger","wallet","장부"]);
  items.push(["notify","bell","알림 설정"]);
  const key = items.map(x=>x[0]).join(); if(q.dataset.key===key) return; q.dataset.key = key;
  q.innerHTML = `<b class="q-h">바로가기</b>${items.map(([a,i,l])=>`<button type="button" data-act="${a}" aria-label="${l}">${icon(i)}<span>${l}</span></button>`).join("")}<button type="button" class="q-top" data-act="qTop" aria-label="맨 위로">${icon("up")}</button>`;
}

/* ---------- 멤버 홈 (러너스) ---------- */
const myTeamId = () => myTeam()?.id || null;
function myTurns(){
  const me = myName(); if(!me) return [];
  return sortedWeeks().filter(w => w.date>=TODAY && dday(w.date)<=28 && !w.event && (w.mc===me || w.prayer===me))
    .map(w => ({date:w.date, what: w.mc===me && w.prayer===me ? "사회·대표기도" : w.mc===me ? "사회" : "대표기도"}));
}
function postRow(p){
  const d = tsOf(p); const fresh = d && Date.now()-d < 2*864e5;
  return `<button type="button" class="row post-row" data-act="openPost" data-id="${p.id}">
    ${av(p.name)}<span class="main"><span class="t">${p.pinned?`<span class="chip acc plain">공지</span> `:""}${esc(p.title)}${fresh?` <span class="new-dot" aria-label="새 글">N</span>`:""}</span>
    <span class="s">${esc(p.name||"")} · ${ago(d)}${p.commentCount?` · 댓글 ${p.commentCount}`:""}</span></span>${icon("chev","chev")}</button>`;
}
const sortedPosts = () => [...S.posts].sort((a,b)=> (b.pinned?1:0)-(a.pinned?1:0) || (tsOf(b)||new Date())-(tsOf(a)||new Date()));
function vMHome(){
  const name = firstName(myName()); const nx = nextService(); const turns = myTurns();
  const all = births(); const m = parse(TODAY).getMonth()+1;
  const weekEnd = addDays(sundayOn(TODAY), 6);
  const thisWeek = all.filter(b=>b.dd<=6 && iso(b.next)<=weekEnd).sort((a,b)=>a.dd-b.dd);
  const thisMonth = all.filter(b=>b.month===m).sort((a,b)=>a.day-b.day);
  const t = myTeam(); const wk = t ? tw(sundayOn(TODAY), t.id) : {}; const pr = wk.prayers||{};
  const tlines = t ? teamMembers(t.id).filter(x=>pr[x]?.trim()) : [];
  const worship = nx ? `<section class="card m-worship">
      <div class="mw-top"><span class="eyebrow">다가오는 예배</span><b>${fmtKo(nx.date)}</b><span class="chip acc plain">${dday(nx.date)===0?"오늘":`D-${dday(nx.date)}`}</span></div>
      ${nx.book?`<div class="mw-verse">${icon("book")}<span>${esc(verseText(nx))}${nx.title?` · ${esc(nx.title)}`:""}</span></div>`:""}
      <div class="mw-people">${person("사회",nx.mc)}${person("기도",nx.prayer)}</div></section>` : "";
  return `${head("러너스", "", "", name?`${esc(name)}님, 반가워요`:"반가워요")}
    ${turns.length?`<p class="notice-line">${icon("bell")}<span>${turns.map(x=>`<b>${+x.date.slice(5,7)}/${+x.date.slice(8)}</b> ${x.what}`).join(" · ")} 차례</span></p>`:""}
    ${worship}
    <div class="cols"><div>
      ${section("게시판", `<div class="card list">${sortedPosts().slice(0,4).map(postRow).join("") || `<p class="note" style="padding:16px">아직 글이 없어요</p>`}</div>`, `<a class="link" href="#board">전체${icon("chev")}</a>`)}
      ${section(t?`${t.name} 기도제목`:"우리 팀", t ? `<div class="card m-pray">${tlines.length ? tlines.map(x=>`<div class="mp-row"><div><b>${av(x,"sm")}${esc(x)}</b>${bullets(pr[x]).map(l=>`<span>${esc(l)}</span>`).join("")}</div></div>`).join("") : `<p class="note" style="padding:16px">이번 주 기도제목이 아직 없어요</p>`}</div>` : `<div class="card"><p class="note" style="padding:16px">아직 팀이 정해지지 않았어요</p></div>`, `<a class="link" href="#myteam">${t?"내 기도제목 적기":"우리 팀"}${icon("chev")}</a>`)}
    </div><div>
      ${section("생일자", `<div class="card list">
        ${thisWeek.length?`<div class="m-sub">이번 주</div>${thisWeek.map(b=>birthRowPlain(b)).join("")}`:""}
        <div class="m-sub">${m}월</div>${thisMonth.map(b=>birthRowPlain(b, true)).join("") || `<p class="note" style="padding:12px 16px">이번 달은 생일이 없어요</p>`}</div>`)}
    </div></div>`;
}
function birthRowPlain(b, month){
  return `<div class="row bday ${b.dd===0?"is-today":""} ${month&&b.dd>300?"past":""}">${bdBox(b)}<span class="main"><span class="t">${av(b.name,"sm")} ${esc(b.name)} ${roleChip2(b.role)}</span></span>${b.dd>300?`<span class="chip mute plain">지남</span>`:ddChip(b.dd)}</div>`;
}
function vBoard(){
  return `${head("게시판", `${S.posts.length}개의 글`, `<button class="btn pri" type="button" data-act="newPost">${icon("edit")}글쓰기</button>`)}
    <div class="card list">${sortedPosts().map(postRow).join("") || `<div style="padding:8px">${empty("첫 글을 남겨 주세요","","wave",`<button class="btn pri" type="button" data-act="newPost">글쓰기</button>`)}</div>`}</div>`;
}
function vPost(){
  const p = S.posts.find(x=>x.id===S.postSel);
  if(!p) return `${head("게시판")}<div class="card">${empty("지워졌거나 없는 글이에요","","pray",`<a class="btn" href="#board">게시판으로</a>`)}</div>`;
  const mine = p.uid===S.user?.uid; const d = tsOf(p);
  if(isDesk()) return vPostDesk(p, mine, d);
  return `<div class="page-head"><div><p class="eyebrow"><a href="${isDesk()?"#notice":"#board"}" class="back-link">${icon("chev","flip")}${isDesk()?"공지사항":"게시판"}</a></p><h1 class="post-title">${esc(p.title)}</h1></div></div>
    <article class="card post-card">
      <div class="post-meta">${av(p.name)}<div><b>${esc(p.name||"")}</b><span>${d?`${d.getMonth()+1}월 ${d.getDate()}일 ${pad(d.getHours())}:${pad(d.getMinutes())}`:"방금"}${p.updatedAt?" · 수정됨":""}</span></div>
        <div class="post-acts">${S.isAdmin?`<button class="btn sm" type="button" data-act="pinPost" data-id="${p.id}">${p.pinned?"공지 해제":"공지로"}</button>`:""}
        ${mine?`<button class="btn sm" type="button" data-act="editPost" data-id="${p.id}">고치기</button>`:""}
        ${mine||S.isAdmin?`<button class="btn sm danger" type="button" data-act="delPost" data-id="${p.id}">지우기</button>`:""}</div></div>
      <div class="post-body">${esc(p.body||"").replace(/\n/g,"<br>")}</div>
    </article>
    <section class="section"><div class="section-h"><h2>댓글 <span class="cnt">${S.comments.length}</span></h2></div>
      <div class="card list">${S.comments.map(c=>`<div class="row cmt">${av(c.name,"sm")}<span class="main"><span class="t">${esc(c.name||"")} <small>${ago(tsOf(c))}</small></span><span class="s cmt-text">${esc(c.text)}</span></span>
        ${c.uid===S.user?.uid||S.isAdmin?`<button class="btn icon sm" type="button" data-act="delCmt" data-id="${c.id}" aria-label="댓글 지우기">${icon("x")}</button>`:""}</div>`).join("")}
        <div class="cmt-add"><label class="sr-only" for="cmt-new">댓글</label><textarea id="cmt-new" class="keep-val" rows="1" maxlength="1000" placeholder="댓글 달기"></textarea><button class="btn sm pri" type="button" data-act="addCmt">등록</button></div></div>
    </section>`;
}
// PC: 게시판 글 보기 (표 모양)
function vPostDesk(p, mine, d){
  const when = d ? `${d.getFullYear()}.${pad(d.getMonth()+1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}` : "방금";
  const xs = sortedPosts(); const i = xs.findIndex(x=>x.id===p.id); const prev = xs[i-1], next = xs[i+1];
  const navRow = (k, x) => `<tr><th>${k}</th><td>${x?`<button type="button" data-act="openPost" data-id="${x.id}">${x.pinned?`<span class="ptag">공지</span>`:""}${esc(x.title||"")}</button>`:`<span class="none">${k}이 없어요</span>`}</td><td class="d tnum">${x&&tsOf(x)?(d=>`${d.getFullYear()}.${pad(d.getMonth()+1)}.${pad(d.getDate())}`)(new Date(tsOf(x))):""}</td></tr>`;
  return `<div class="bview">
    <h2 class="bv-title">${p.pinned?`<span class="ptag">공지</span>`:""}${esc(p.title)}</h2>
    <table class="bv-meta"><tr><th>작성자</th><td>${esc(p.name||"")}</td><th>등록일</th><td class="tnum">${when}${p.updatedAt?" <small>(수정됨)</small>":""}</td><th>댓글</th><td class="tnum">${S.comments.length}</td></tr></table>
    <div class="bv-body">${esc(p.body||"").replace(/\n/g,"<br>")}</div>
    ${S.comments.length?`<ul class="bv-cmts">${S.comments.map(c=>`<li><b>${esc(c.name||"")}</b><span class="t">${esc(c.text)}</span><small>${ago(tsOf(c))}</small>
      ${c.uid===S.user?.uid||S.isAdmin?`<button class="btn icon sm" type="button" data-act="delCmt" data-id="${c.id}" aria-label="댓글 지우기">${icon("x")}</button>`:""}</li>`).join("")}</ul>`:""}
    <div class="bv-cadd"><label for="cmt-new">댓글등록</label><textarea id="cmt-new" class="keep-val" rows="2" maxlength="1000" placeholder="댓글을 남겨 주세요"></textarea><button class="btn sm" type="button" data-act="addCmt">${icon("edit")}댓글저장</button></div>
    <div class="bv-foot"><div>${S.isAdmin?`<button class="btn sm" type="button" data-act="pinPost" data-id="${p.id}">${p.pinned?"공지 해제":"공지로"}</button>`:""}
      ${mine?`<button class="btn sm" type="button" data-act="editPost" data-id="${p.id}">${icon("edit")}고치기</button>`:""}
      ${mine||S.isAdmin?`<button class="btn sm danger" type="button" data-act="delPost" data-id="${p.id}">지우기</button>`:""}</div>
      <a class="btn sm" href="#notice">${icon("list")}목록</a></div>
    <table class="bv-nav">${navRow("이전글", prev)}${navRow("다음글", next)}</table>
  </div>`;
}
function postSheet(id){
  const p = id ? S.posts.find(x=>x.id===id) : null;
  openSheet(p?"글 고치기":"글쓰기", `<div class="fields">
    <label class="field"><span>제목</span><input id="po-title" maxlength="80" autocomplete="off" value="${esc(p?.title||"")}"></label>
    <label class="field"><span>내용</span><textarea id="po-body" rows="8" maxlength="5000">${esc(p?.body||"")}</textarea></label></div>`,
    `<button class="btn pri block" type="button" data-act="savePost" data-id="${id||""}">${p?"저장":"올리기"}</button>`);
}
function vMyTeam(){
  if(!S.ldSun) S.ldSun = sundayOn(TODAY);
  const t = myTeam();
  if(!t) return `${head("우리 팀")}<div class="card">${empty("아직 팀이 정해지지 않았어요","","wave")}</div>`;
  const d = S.ldSun; const w = tw(d, t.id); const pr = w.prayers||{}, att = w.att||{}; const me = myName();
  const leader = S.teams[t.id]?.leader||"", mentor = S.teams[t.id]?.mentor||"";
  const row = (m) => `<div class="tm-row ${m===me?"is-me":""}" style="--tc:${t.c}">
      <div class="tm-head">${av(m,"sm")}<b>${esc(m)}</b>${leader===m?`<span class="chip acc plain">리더</span>`:""}${mentor===m?`<span class="chip ok plain">멘토</span>`:""}${att[m]==="o"||att[m]==="on"?`<span class="att-mark">🌱</span>`:""}</div>
      ${m===me ? `<textarea class="tm-pray keep-val" id="my-pray" rows="2" maxlength="500" placeholder="이번 주 내 기도제목">${esc(pr[m]||"")}</textarea>`
        : (pr[m]?.trim() ? `<div class="mp-lines">${bullets(pr[m]).map(l=>`<span>${esc(l)}</span>`).join("")}</div>` : "")}
    </div>`;
  return `<div class="page-head"><div><h1 style="--tc:${t.c}" class="team-h"><span class="team-dot"></span>${t.name}</h1><p class="sub">팀원 ${teamMembers(t.id).length}명</p></div>
      <div class="head-acts"><button class="btn" type="button" data-act="copyTeamPrayers" data-id="${t.id}">${icon("copy")}기도제목 복사</button></div></div>
    ${ldWeekNav()}
    <section class="card tm-list">${teamMembers(t.id).map(row).join("")}</section>
    ${w.teamPrayer?.trim()?section("팀 전체 기도제목", `<div class="card m-pray"><div class="mp-lines">${bullets(w.teamPrayer).map(l=>`<span>${esc(l)}</span>`).join("")}</div></div>`):""}`;
}
// 멤버는 우리 팀의 그 주 기록 한 개만 따로 받아요 (다른 팀 기록은 못 봐요)
let myWeekUnsub = null;
function watchMyWeek(){
  if(sees("leaders") || !FB || !S.approved) return;
  const t = myTeam(); const d = S.ldSun || sundayOn(TODAY); const key = t ? twKey(d, t.id) : "";
  if(key === S.myWeekKey) return; S.myWeekKey = key; myWeekUnsub?.(); myWeekUnsub = null;
  if(!key) return;
  myWeekUnsub = FB.m.onSnapshot(FB.m.doc(FB.fs,"teamWeeks",key), s=>{ if(s.exists()) S.tweeks[key]=s.data(); else delete S.tweeks[key]; render(); }, ()=>{});
}
let myPrayTimer = null;
function saveMyPray(el){
  const t = myTeam(); if(!t) return; const d = S.ldSun || sundayOn(TODAY); clearTimeout(myPrayTimer);
  myPrayTimer = setTimeout(()=>{
    const key = twKey(d, t.id); const me = myName();
    S.tweeks[key] = {...(S.tweeks[key]||{}), prayers:{...((S.tweeks[key]||{}).prayers||{}), [me]:el.value}};
    S.db.doc("teamWeeks/"+key).merge({date:d, team:t.id, prayers:{[me]:el.value}, updatedBy:me, updatedAt: FB?FB.m.serverTimestamp():new Date()}).catch(()=>toast("저장하지 못했어요. 잠시 후 다시 시도해 주세요"));
  }, 700);
}
let postUnsub = null;
function watchComments(id){
  postUnsub?.(); postUnsub=null; S.comments=[]; if(!FB || !id) return;
  postUnsub = FB.m.onSnapshot(FB.m.collection(FB.fs,"posts",id,"comments"), s=>{ S.comments=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(tsOf(a)||new Date())-(tsOf(b)||new Date())); render(); }, ()=>{});
}

/* ---------- 러너스: 지출결의서 ---------- */
const EXP_MAX = 4;
// 상세내역 줄마다 적은 "…원" 금액을 더해서 신청 금액과 맞는지 알려 줘요
function detailSum(text, amount){
  const ns = String(text||"").split("\n").map(l=>l.match(/([\d,]+)\s*원/)).filter(Boolean).map(m=>+m[1].replace(/,/g,"")).filter(n=>n>0);
  if(!ns.length) return "";
  const sum = ns.reduce((a,b)=>a+b,0); const a = +amount||0;
  return `상세내역 합계 <b class="tnum">${won(sum)}원</b>${a ? (sum===a ? ` · <span class="ok-t">신청 금액과 같아요</span>` : ` · <span class="warn-t">신청 금액(${won(a)}원)과 ${won(Math.abs(sum-a))}원 달라요</span>`) : ""}`;
}
// 그림 주소는 우리가 만든 이미지(data:image/…;base64)만 그대로 쓰고, 나머지는 버려요 (남이 넣은 코드가 실행되지 않게)
const imgData = u => typeof u==="string" && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(u) ? u : "";
// 12300 → "일만이천삼백"
function wonKo(n){ n=Math.floor(+n||0); if(n<=0) return "영"; const D="일이삼사오육칠팔구", U=["천","백","십",""], B=["","만","억","조"]; let out="", g=0;
  while(n>0){ const part=n%10000; if(part){ let t=""; String(part).padStart(4,"0").split("").forEach((c,i)=>{ if(+c) t+=D[+c-1]+U[i]; }); out=t+B[g]+out; } n=Math.floor(n/10000); g++; } return out; }
const wonLine = a => `금 ${wonKo(a)}원정 (₩${won(a)})`;
const koDate = d => d ? `${+d.slice(0,4)}년 ${+d.slice(5,7)}월 ${+d.slice(8,10)}일` : "";
const sortedExp = () => [...S.expenses].sort((a,b)=>(tsOf(b)||new Date())-(tsOf(a)||new Date()));
const expMine = e => e?.uid===S.user?.uid;
const expStatus = e => e?.status==="checked" ? "approved" : (e?.status || "submitted");
const expEditable = e => expMine(e) && expStatus(e)!=="approved";
const EXP_CHIP = { submitted:`<span class="chip warn plain">검토 중</span>`, approved:`<span class="chip ok plain">승인</span>`, rejected:`<span class="chip bad plain">반려</span>` };
function expDoc(e, files){
  return `<div class="exp-doc">
    <h1 class="exp-h">지출결의서</h1>
    <table class="exp-t"><colgroup><col class="c1"><col class="c2"><col></colgroup><tbody>
      <tr class="r-title"><th colspan="2">지출명</th><td>${esc(e.title||"")}</td></tr>
      <tr class="r-place"><th colspan="2">지출처</th><td>${esc(e.place||"")}</td></tr>
      <tr class="r-people"><th rowspan="${e.detail?3:2}">지출사유</th><th class="sub">참여자</th><td>${esc(e.people||"")}</td></tr>
      <tr class="r-amt"><th class="sub">금액</th><td class="amt">${wonLine(e.amount)}</td></tr>
      ${e.detail?`<tr class="r-detail"><th class="sub">상세<br>내역</th><td class="detail">${esc(e.detail)}</td></tr>`:""}
      <tr class="r-sign ${e.detail?"with-detail":""}"><th colspan="2">영수확인</th><td class="exp-sign">
        <p>상기 금액을 정히 영수합니다.</p>
        <p class="d">${koDate(e.date)}</p>
        <p class="who"><span>영수자</span><b>${esc(e.payee||"")}</b><span class="sig">${imgData(e.sign)?`<img src="${imgData(e.sign)}" alt="${esc(e.payee||"")} 서명">`:""}<i>(서명)</i></span></p></td></tr>
    </tbody></table></div>
    ${files.length?`<section class="exp-files"><h2>영수증 첨부</h2><div class="exp-imgs n${Math.min(files.length,2)}">${files.filter(f=>imgData(f.data)).map((f,i)=>`<figure><img src="${imgData(f.data)}" alt="영수증 ${i+1}"><figcaption>영수증 ${i+1} · ${esc(e.title||"")}</figcaption></figure>`).join("")}</div></section>`:""}`;
}
function expRow(e){
  return `<button type="button" class="row exp-row" data-act="openExp" data-id="${e.id}">
    <span class="exp-ic">${icon("receipt")}</span><span class="main"><span class="t">${esc(e.title||"")}</span>
    <span class="s">${sees("finance")&&!expMine(e)?`${esc(e.name||"")} · `:""}${e.date?`${+e.date.slice(5,7)}/${+e.date.slice(8)}`:""} · ${won(e.amount)}원${e.files?` · ${icon("image")}${e.files}`:""}</span></span>
    ${EXP_CHIP[expStatus(e)]}${icon("chev","chev")}</button>`;
}
function vExpenses(){
  const list = sortedExp(); const sum = list.reduce((t,e)=>t+(+e.amount||0),0);
  return `${head("지출결의서", list.length?`${list.length}건 · ${won(sum)}원`:"", `<button class="btn pri" type="button" data-act="newExp">${icon("edit")}작성</button>`)}
    <div class="card list">${list.map(expRow).join("") || `<div style="padding:8px">${empty("아직 지출결의서가 없어요","","wave",`<button class="btn pri" type="button" data-act="newExp">작성하기</button>`)}</div>`}</div>`;
}
function vExpense(){
  const e = S.expenses.find(x=>x.id===S.expSel);
  if(!e) return `${head("지출결의서")}<div class="card">${empty("지워졌거나 없는 지출결의서예요","","pray",`<a class="btn" href="${S.dept==="finance"?"#expReview":"#expenses"}">목록으로</a>`)}</div>`;
  const fin = can("finance"); const st = expStatus(e);
  const who = e.reviewedBy || e.checkedBy || "";
  const back = isDesk() ? ["#eapp","지출결의 목록"] : S.dept==="finance" ? ["#expReview","결의서 검토"] : ["#expenses","지출결의서"];
  return `<div class="page-head"><div><p class="eyebrow"><a href="${back[0]}" class="back-link">${icon("chev","flip")}${back[1]}</a></p><h1 class="post-title">${esc(e.title)}</h1></div></div>
    ${S.dept==="finance"?`<p class="exp-from">${av(e.name,"sm")}<b>${esc(e.name||"")}</b> 님이 냈어요 · ${ago(tsOf(e))}</p>`:""}
    <div class="exp-bar">
      ${EXP_CHIP[st].replace(" plain","")}${who&&st!=="submitted"?`<span class="exp-by">${esc(who)}</span>`:""}
      <span class="sp"></span>
      ${expEditable(e)&&S.dept!=="finance"?`<button class="btn sm" type="button" data-act="editExp" data-id="${e.id}">${st==="rejected"?"고쳐서 다시 내기":"고치기"}</button>`:""}
      ${expEditable(e)&&S.dept!=="finance"?`<button class="btn sm danger" type="button" data-act="delExp" data-id="${e.id}">지우기</button>`:""}
      <button class="btn sm pri" type="button" data-act="printExp" data-id="${e.id}">${icon("print")}인쇄</button></div>
    ${st==="rejected"&&e.rejectReason?`<div class="exp-reject"><b>반려 사유</b><p>${esc(e.rejectReason)}</p></div>`:""}
    ${fin?`<div class="exp-review">${st==="approved"
      ? `<span class="exp-rv-t">${icon("wallet")}총무부 장부에 기록됐어요</span><a class="btn sm" href="#ledger" data-act="goLedgerOf" data-date="${e.date}">장부 보기</a><button class="btn sm" type="button" data-act="unapproveExp" data-id="${e.id}">승인 취소</button>`
      : `<span class="exp-rv-t">총무부 검토</span><button class="btn sm danger" type="button" data-act="rejectExp" data-id="${e.id}">반려</button><button class="btn sm ok" type="button" data-act="approveExp" data-id="${e.id}">${icon("check")}승인</button>`}</div>`:""}
    <div class="exp-paper">${expDoc(e, S.expFiles)}</div>`;
}
// 총무부: 결의서 검토
const ER_TABS = [["submitted","검토 대기"],["approved","승인"],["rejected","반려"],["all","전체"]];
function vExpReview(){
  const f = S.erF || "submitted"; const all = sortedExp();
  const cnt = k => k==="all" ? all.length : all.filter(e=>expStatus(e)===k).length;
  const list = f==="all" ? all : all.filter(e=>expStatus(e)===f);
  const fin = can("finance"); const pend = cnt("submitted");
  const sumPend = all.filter(e=>expStatus(e)==="submitted").reduce((t,e)=>t+(+e.amount||0),0);
  const item = e => `<div class="er-item">${expRow(e)}
    ${fin && expStatus(e)==="submitted" ? `<div class="er-acts"><button class="btn sm danger" type="button" data-act="rejectExp" data-id="${e.id}">반려</button><button class="btn sm ok" type="button" data-act="approveExp" data-id="${e.id}">${icon("check")}승인</button></div>` : ""}
    ${expStatus(e)==="rejected"&&e.rejectReason?`<p class="er-why">반려 사유 · ${esc(e.rejectReason)}</p>`:""}</div>`;
  return `${head("결의서 검토", pend?`검토 대기 ${pend}건 · ${won(sumPend)}원`:"검토할 결의서가 없어요", "", "총무부")}
    <div class="seg er-seg" role="group" aria-label="상태">${ER_TABS.map(([k,l])=>`<button type="button" data-act="erF" data-v="${k}" aria-pressed="${f===k}">${l}${cnt(k)?` <small>${cnt(k)}</small>`:""}</button>`).join("")}</div>
    <div class="er-list">${list.map(item).join("") || `<div class="card">${empty(f==="submitted"?"검토할 결의서가 없어요":"해당하는 결의서가 없어요","","wave")}</div>`}</div>`;
}
let expUnsub = null;
function watchExpFiles(id){
  expUnsub?.(); expUnsub=null; S.expFiles=[]; if(!FB || !id) return;
  expUnsub = FB.m.onSnapshot(FB.m.collection(FB.fs,"expenses",id,"files"), s=>{ S.expFiles=s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(+a.id)-(+b.id)); render(); syncExpSheet(); }, ()=>{});
}
// 장부에서 결의서 보기 (시트)
function syncExpSheet(){ const el=document.getElementById("exp-sheet-doc"); const e=S.expenses.find(x=>x.id===el?.dataset.id); if(el && e) el.innerHTML = expDoc(e, S.expFiles); }
function expViewSheet(id){
  const e = S.expenses.find(x=>x.id===id); if(!e){ toast("지출결의서를 찾지 못했어요"); return; }
  watchExpFiles(id);
  openSheet(esc(e.title), `<div class="exp-paper in-sheet" id="exp-sheet-doc" data-id="${e.id}">${expDoc(e, S.expFiles)}</div>`,
    `<button class="btn" type="button" data-act="openExp" data-id="${e.id}">결의서 화면으로</button><button class="btn pri" type="button" data-act="printExp" data-id="${e.id}">${icon("print")}인쇄</button>`);
}
function rejectSheet(id){
  openSheet("반려하기", `<div class="fields"><label class="field"><span>반려 사유</span><textarea id="ex-reason" rows="3" maxlength="300" placeholder="예: 영수증 사진이 흐려요. 다시 찍어 올려 주세요"></textarea></label></div>`,
    `<button class="btn danger block" type="button" data-act="doRejectExp" data-id="${id}">반려</button>`);
}
// PC: 창 대신 페이지 안에 결재 문서 양식으로
// 새 결의서: 쓰던 글을 이 기기에 남겨 두었다가 다시 열면 이어서 (서명·사진은 남기지 않아요)
const EXP_KEEP = ["title","place","people","amt","detail","date","payee"];
const expKeepKey = () => "runners-exp-draft-" + (S.user?.uid||"");
function expKept(){ try{ const d=JSON.parse(store.get(expKeepKey())||"null"); return d && (d.title||d.place||d.people||d.amt||d.detail) ? d : null; }catch{ return null; } }
function keepExp(){ if(S.expDraft?.id) return; const o={}; EXP_KEEP.forEach(k=>o[k]=document.getElementById("ex-"+k)?.value||""); store.set(expKeepKey(), JSON.stringify(o)); }
function restoreExp(){ if(S.expDraft?.id) return; const d=expKept(); if(!d || !document.getElementById("ex-title")) return;
  EXP_KEEP.forEach(k=>{ const el=document.getElementById("ex-"+k); if(el && d[k]) el.value=d[k]; });
  document.getElementById("ex-detail")?.dispatchEvent(new Event("input",{bubbles:true})); document.getElementById("ex-amt")?.dispatchEvent(new Event("input",{bubbles:true}));
  const w=document.getElementById("ex-kept"); if(w) w.hidden=false; }
const keptBar = `<div class="kept" id="ex-kept" hidden><span>쓰던 내용을 불러왔어요</span><button class="btn sm" type="button" data-act="expFresh">새로 쓰기</button></div>`;
function vExpForm(){
  const id = S.expFormId; const e = id ? S.expenses.find(x=>x.id===id) : null;
  if(id && !e) return `<div class="card">${empty("지워졌거나 없는 지출결의서예요","","pray",`<a class="btn" href="#eapp">목록으로</a>`)}</div>`;
  S.expDraft = { id:e?.id||null, sign:e?.sign||"", files: e ? S.expFiles.map(f=>({data:f.data})) : [], oldFiles: e?.files||0 };
  requestAnimationFrame(()=>{ bindSig(); restoreExp(); });
  const row = (label, body, req=false, cls="") => `<tr class="${cls}"><th>${req?`<i class="req">*</i>`:""}${label}</th><td colspan="3">${body}</td></tr>`;
  return `<div class="dsec-h"><h2>지출결의서 (일반)</h2><div class="dbtns"><a class="btn sm" href="#eapp">${icon("menu")}목록</a></div></div>
    <p class="exp-flow top"><i class="req">*</i> 표시는 꼭 적어야 해요 · 제출하면 <b>총무부 운영자</b>가 검토하고, 승인되면 장부에 자동으로 기록돼요 (장부에 따로 적지 마세요)</p>${keptBar}
    <form class="dform" id="exp-form" data-id="${id||""}" onsubmit="return false">
    <table class="dform-t"><colgroup><col style="width:150px"><col><col style="width:150px"><col></colgroup><tbody>
      <tr><th>기안자</th><td>${esc(myName()||"")}</td><th>기안일자</th><td class="tnum">${e&&tsOf(e)?iso(new Date(tsOf(e))):TODAY.replace(/-/g,".")}</td></tr>
      ${row("지출명", `<input id="ex-title" aria-label="지출명 (필수)" maxlength="80" autocomplete="off" placeholder="어떤 일로 썼나요 · 예: 11월 새가족 환영 식사" value="${esc(e?.title||"")}">`, true)}
      ${row("지출처", `<input id="ex-place" maxlength="80" autocomplete="off" placeholder="어디에 썼나요 · 예: 안암동 ○○식당" value="${esc(e?.place||"")}">`)}
      ${row("참여자", `<input id="ex-people" maxlength="300" autocomplete="off" placeholder="예: 이수지, 김하늘 외 4명" value="${esc(e?.people||"")}">`)}
      ${row("금액", `<div class="dform-amt"><div class="won-in"><input id="ex-amt" aria-label="금액, 원 (필수)" aria-describedby="ex-ko ex-sum" inputmode="numeric" autocomplete="off" placeholder="0" value="${e?.amount?won(e.amount):""}"><span>원</span></div><span class="exp-ko" id="ex-ko">${e?.amount?wonLine(e.amount):""}</span></div>`, true)}
      ${row("상세내역", `<textarea id="ex-detail" aria-label="상세내역" rows="4" maxlength="500" placeholder="한 줄에 하나씩 · 예: 김밥 10줄 30,000원">${esc(e?.detail||"")}</textarea><span class="exp-sum" id="ex-sum">${detailSum(e?.detail, e?.amount)}</span>`)}
      ${row("영수확인", `<p class="dform-stmt">상기 금액을 정히 영수합니다.</p>
        <div class="dform-sign"><label><span>영수일 <small>(목록의 지출일)</small></span><input type="date" id="ex-date" value="${e?.date||TODAY}"></label><label><span>영수자</span><input id="ex-payee" maxlength="20" autocomplete="off" value="${esc(e?.payee||myName()||"")}"></label>
          <div class="sig-pad ${S.expDraft.sign?"has":""}"><canvas id="ex-sig" aria-label="서명란"></canvas><span class="sig-ph">여기에 서명해 주세요</span><button class="btn sm" type="button" data-act="sigClear">서명 다시 쓰기</button></div></div>`, true)}
      ${row(`영수증 첨부<small>사진 ${EXP_MAX}장까지</small>`, `<div class="exp-thumbs" id="ex-thumbs">${expThumbs()}</div>`)}
    </tbody></table>
    <div class="dform-foot"><a class="btn" href="#eapp">취소</a><button class="btn pri" type="button" data-act="saveExp">${icon("check")}${e?"저장":"제출"}</button></div></form>`;
}
function expSheet(id){
  const e = id ? S.expenses.find(x=>x.id===id) : null;
  const d = S.expDraft = { id:e?.id||null, sign:e?.sign||"", files: e ? S.expFiles.map(f=>({data:f.data})) : [], oldFiles: e?.files||0 };
  openSheet(e?"지출결의서 고치기":"지출결의서 작성", `<div class="fields exp-form">
    <p class="exp-flow top"><i class="req">*</i> 표시는 꼭 적어야 해요 · 제출하면 <b>총무부 운영자</b>가 검토하고, 승인되면 장부에 자동으로 기록돼요 (장부에 따로 적지 마세요)</p>${keptBar}
    <label class="field"><span>지출명 <i class="req">*</i></span><input id="ex-title" maxlength="80" autocomplete="off" placeholder="예: 11월 새가족 환영 식사" value="${esc(e?.title||"")}"></label>
    <label class="field"><span>지출처</span><input id="ex-place" maxlength="80" autocomplete="off" placeholder="예: 안암동 ○○식당" value="${esc(e?.place||"")}"></label>
    <div class="field"><span class="lab">지출사유 <small>(금액 <i class="req">*</i>)</small></span>
      <div class="exp-in"><label class="sr-only" for="ex-people">참여자</label><input id="ex-people" maxlength="300" autocomplete="off" placeholder="참여자 · 예: 이수지, 김하늘 외 4명" value="${esc(e?.people||"")}">
        <div class="won-in"><label class="sr-only" for="ex-amt">금액</label><input id="ex-amt" inputmode="numeric" autocomplete="off" placeholder="금액" value="${e?.amount?won(e.amount):""}"><span>원</span></div></div>
      <span class="exp-ko" id="ex-ko">${e?.amount?wonLine(e.amount):""}</span>
      <label class="sr-only" for="ex-detail">상세내역</label><textarea id="ex-detail" class="exp-detail" rows="3" maxlength="500" placeholder="상세내역 (한 줄에 하나씩)&#10;예: 김밥 10줄 30,000원&#10;음료 12개 18,000원">${esc(e?.detail||"")}</textarea><span class="exp-sum" id="ex-sum">${detailSum(e?.detail, e?.amount)}</span></div>
    <div class="field"><span class="lab">영수확인 <i class="req">*</i></span>
      <p class="exp-stmt">상기 금액을 정히 영수합니다.</p>
      <div class="exp-in two"><label class="sr-only" for="ex-date">영수일 (목록에 지출일로 표시돼요)</label><input type="date" id="ex-date" value="${e?.date||TODAY}">
        <label class="sr-only" for="ex-payee">영수자</label><input id="ex-payee" maxlength="20" autocomplete="off" placeholder="영수자 이름" value="${esc(e?.payee||myName()||"")}"></div>
      <div class="sig-pad ${d.sign?"has":""}"><canvas id="ex-sig" aria-label="서명란"></canvas><span class="sig-ph">여기에 서명해 주세요</span>
        <button class="btn sm" type="button" data-act="sigClear">서명 다시 쓰기</button></div></div>
    <div class="field"><span class="lab">영수증 첨부 <small>(사진 ${EXP_MAX}장까지 · 자동으로 줄여 저장)</small></span><div class="exp-thumbs" id="ex-thumbs">${expThumbs()}</div></div>
  </div>`, `<button class="btn pri block" type="button" data-act="saveExp">${e?"저장":"제출"}</button>`);
  requestAnimationFrame(()=>{ bindSig(); restoreExp(); });
}
function expThumbs(){
  const f = S.expDraft?.files||[];
  return f.map((x,i)=>`<div class="exp-th"><img src="${imgData(x.data)}" alt="영수증 ${i+1}"><button type="button" class="btn icon sm" data-act="expRmFile" data-i="${i}" aria-label="영수증 ${i+1} 빼기">${icon("x")}</button></div>`).join("")
    + (f.length<EXP_MAX ? `<label class="exp-add"><input type="file" id="ex-file" accept="image/*" multiple hidden>${icon("plus")}<span>사진</span></label>` : "");
}
// 영수증 사진: 긴 쪽 1400px JPEG로 줄여서 저장 (문서 하나에 1MB를 넘지 않게)
function shrinkReceipt(file){
  return new Promise((res, rej) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => { URL.revokeObjectURL(url);
      const out = (max, q) => { const k=Math.min(1, max/Math.max(img.width,img.height)); const c=document.createElement("canvas"); c.width=Math.round(img.width*k); c.height=Math.round(img.height*k);
        const x=c.getContext("2d"); x.fillStyle="#fff"; x.fillRect(0,0,c.width,c.height); x.drawImage(img,0,0,c.width,c.height); return c.toDataURL("image/jpeg", q); };
      let d = out(1400, .72); if(d.length>700000) d = out(1100, .6); if(d.length>700000) d = out(800, .55); res(d); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("img")); }; img.src = url;
  });
}
// 서명판
let sig = null;
function bindSig(){
  const c = document.getElementById("ex-sig"); if(!c) return; const r = c.getBoundingClientRect(); const dpr = Math.min(devicePixelRatio||1, 2);
  c.width = Math.round(r.width*dpr); c.height = Math.round(r.height*dpr); const x = c.getContext("2d"); x.scale(dpr,dpr);
  x.lineWidth = 2.4; x.lineCap = "round"; x.lineJoin = "round"; x.strokeStyle = x.fillStyle = "#16181d";
  sig = { c, x, dirty:false, has:!!S.expDraft?.sign };
  if(S.expDraft?.sign){ const im=new Image(); im.onload=()=>x.drawImage(im,0,0,r.width,r.height); im.src=S.expDraft.sign; }
  const pt = e => { const b=c.getBoundingClientRect(); return {x:e.clientX-b.left, y:e.clientY-b.top}; };
  let last = null;
  c.addEventListener("pointerdown", e => { e.preventDefault(); c.setPointerCapture(e.pointerId); last=pt(e); x.beginPath(); x.arc(last.x,last.y,1.2,0,7); x.fill(); sig.dirty=true; sig.has=true; c.parentElement.classList.add("has"); });
  c.addEventListener("pointermove", e => { if(!last) return; const p=pt(e); x.beginPath(); x.moveTo(last.x,last.y); x.lineTo(p.x,p.y); x.stroke(); last=p; });
  const end = () => { last=null; }; c.addEventListener("pointerup", end); c.addEventListener("pointercancel", end);
}
function sigData(){
  if(!sig || !document.contains(sig.c)) return S.expDraft?.sign||"";
  if(!sig.has) return ""; if(!sig.dirty) return S.expDraft?.sign||"";
  const o=document.createElement("canvas"); o.width=480; o.height=Math.round(480*sig.c.height/sig.c.width); o.getContext("2d").drawImage(sig.c,0,0,o.width,o.height); return o.toDataURL("image/png");
}
function printExp(e){
  let root = document.getElementById("print-root"); if(!root){ root=document.createElement("div"); root.id="print-root"; document.body.appendChild(root); }
  root.innerHTML = expDoc(e, S.expFiles); document.body.classList.add("printing");
  const done = () => { document.body.classList.remove("printing"); window.removeEventListener("afterprint", done); };
  window.addEventListener("afterprint", done);
  Promise.all([...root.querySelectorAll("img")].map(i=>i.complete?0:new Promise(r=>{ i.onload=i.onerror=r; }))).then(()=>window.print());
}

/* ---------- 리더단: 팀별 출석·기도제목 ---------- */
const TEAMS = [
  {id:"mychew", name:"마이쮸팀", c:"#E85D8A"}, {id:"secret", name:"시크릿주주팀", c:"#7A5CE0"}, {id:"honey", name:"꿀복팀", c:"#E3A21A"},
  {id:"molar", name:"어금니팀", c:"#2F9E9A"}, {id:"yejong", name:"예종팀", c:"#2F78D0"}, {id:"barley", name:"하늘보리팀", c:"#4BA3E3"},
  {id:"haribo", name:"하리보팀", c:"#E0663E"}, {id:"romance", name:"로맨스팀", c:"#C2457A"},
];
const ATT = { o:["참석","ok"], on:["온라인","acc"], x:["결석","bad"] };
const teamOf = id => TEAMS.find(t=>t.id===id);
// 팀원 순서: 리더 → 멘토 → 나머지(저장된 순서)
function orderMembers(list, leader, mentor){ const ms = [...new Set((list||[]).filter(Boolean))]; const top = [leader, mentor].filter((x,i,a)=>x && ms.includes(x) && a.indexOf(x)===i); return [...top, ...ms.filter(x=>!top.includes(x))]; }
const teamMembers = id => orderMembers(S.teams[id]?.members, S.teams[id]?.leader, S.teams[id]?.mentor);
const sundayOn = d => addDays(d, -parse(d).getDay());   // 그 주의 주일 (일요일이면 그날)
const twKey = (date, team) => `${date}_${team}`;
const tw = (date, team) => S.tweeks[twKey(date, team)] || {};
function teamStat(date, id){
  const ms = teamMembers(id); const w = tw(date, id); const att = w.att||{};
  const n = k => ms.filter(m=>att[m]===k).length;
  return { total:ms.length, o:n("o"), on:n("on"), x:n("x"), checked:ms.filter(m=>att[m]).length, prayers:ms.filter(m=>(w.prayers||{})[m]?.trim()).length + (w.teamPrayer?.trim()?1:0) };
}
const myTeam = () => TEAMS.find(t=>teamMembers(t.id).includes(myName()) || S.teams[t.id]?.leader===myName());
function ldWeekNav(){
  const d = S.ldSun;
  return `<div class="ld-week">
    <button class="btn icon sm" type="button" data-act="ldMove" data-v="-7" aria-label="지난주">${icon("chev","flip")}</button>
    <div class="ld-week-t"><b>${fmtKo(d)}</b><span>${d===sundayOn(TODAY)?(d===TODAY?"오늘 주일 · 출석 집계":"지난 주일 · 출석 집계 대상"):dday(d)>0?"다가오는 주일":`${Math.round(-dday(d)/7)}주 전 · 출석 집계`}</span></div>
    <button class="btn icon sm" type="button" data-act="ldMove" data-v="7" aria-label="다음 주">${icon("chev")}</button></div>`;
}
function vLead(){
  if(!S.ldSun) S.ldSun = sundayOn(TODAY);
  const d = S.ldSun; const stats = TEAMS.map(t=>({t, ...teamStat(d, t.id)}));
  const tot = stats.reduce((a,x)=>({total:a.total+x.total, came:a.came+x.o+x.on, checked:a.checked+x.checked}), {total:0,came:0,checked:0});
  const mine = myTeam(); if(mine) stats.sort((a,b)=>(b.t.id===mine.id)-(a.t.id===mine.id));
  const prN = stats.reduce((a,x)=>a+x.prayers,0); const open = tot.checked<tot.total;
  return `${head("리더단", "", `<button class="btn" type="button" data-act="copyPrayers" ${prN?"":"disabled"}>${icon("copy")}기도제목 모아 복사 <small class="tnum">(${prN}건)</small></button>`, "리더단")}
    ${ldWeekNav()}
    <section class="card ld-total">
      <div class="ld-total-n"><span class="k">${open?"출석 집계 중 · 입력":"전체 출석"}</span><b class="tnum">${open?tot.checked:tot.came}<small>/${tot.total}명</small></b></div>
      <div class="ld-total-bar" role="img" aria-label="출석 ${tot.came}명, 전체 ${tot.total}명"><div style="width:${tot.total?tot.came/tot.total*100:0}%"></div></div>
      <span class="s">${!tot.total?"팀원을 먼저 등록해 주세요":open?`출석 대상 ${tot.total}명 중 <b>${tot.checked}명 입력</b> · 출석 확인 ${tot.came}명 · <b>미입력 ${tot.total-tot.checked}명</b>`:`출석 대상 ${tot.total}명 · 출석 ${tot.came}명 · 출석률 ${Math.round(tot.came/tot.total*100)}%`}</span>
    </section>
    <div class="team-grid">${stats.map(x=>`<button type="button" class="team-card ${mine?.id===x.t.id?"mine":""}" data-act="openTeam" data-id="${x.t.id}" style="--tc:${x.t.c}">
      <span class="team-top"><span class="team-dot"></span><b>${x.t.name}</b>${mine?.id===x.t.id?`<span class="chip acc plain">우리 팀</span>`:""}</span>
      <span class="team-n tnum">${!x.total?`<small>팀원 없음</small>`:!x.checked?`<small>입력 전</small>`:`${x.o+x.on}<small>/${x.total}</small>`}</span>
      <span class="team-bar"><i style="width:${x.total?(x.o+x.on)/x.total*100:0}%"></i></span>
      <span class="team-meta">${x.total?`${x.checked<x.total?`미체크 ${x.total-x.checked}명`:"체크 완료"} · 기도제목 ${x.prayers}`:"눌러서 팀원 등록"}</span>
    </button>`).join("")}</div>`;
}
function vTeam(){
  const t = teamOf(S.teamSel) || TEAMS[0]; if(!S.ldSun) S.ldSun = sundayOn(TODAY);
  const d = S.ldSun; const ms = teamMembers(t.id); const w = tw(d, t.id); const att = w.att||{}, pr = w.prayers||{}, why = w.reasons||{};
  const edit = can("leaders"); const st = teamStat(d, t.id); const leader = S.teams[t.id]?.leader||"";
  const memberRow = (m, i) => `<div class="tm-row" style="--tc:${t.c}">
      <div class="tm-head">${av(m,"sm")}<b>${esc(m)}</b>${leader===m?`<span class="chip acc plain">리더</span>`:""}${(S.teams[t.id]?.mentor||"")===m?`<span class="chip ok plain">멘토</span>`:""}
        <div class="att-seg ${edit?"":"ro"}" role="radiogroup" aria-label="${esc(m)} 출석">${Object.entries(ATT).map(([k,[l]])=>`<button type="button" role="radio" class="att ${k}" ${edit?`data-act="att" data-m="${esc(m)}" data-v="${k}"`:"disabled"} aria-checked="${att[m]===k}">${l}</button>`).join("")}</div>${edit?`<button class="btn icon sm tm-more" type="button" data-act="memberMenu" data-m="${esc(m)}" aria-label="${esc(m)} 이동·빼기">${icon("dots")}</button>`:""}</div>
      ${att[m]==="x"?`<input class="tm-why keep-val" id="why-${i}" data-why="${esc(m)}" maxlength="60" placeholder="결석 사유 (선택)" value="${esc(why[m]||"")}" ${edit?"":"readonly"}>`:""}
      <textarea class="tm-pray keep-val" id="pr-${i}" data-pray="${esc(m)}" rows="2" maxlength="500" placeholder="${esc(m)}님의 이번 주 기도제목" ${edit?"":"readonly"}>${esc(pr[m]||"")}</textarea>
    </div>`;
  return `<div class="page-head"><div><p class="eyebrow"><a href="#lead" class="back-link">${icon("chev","flip")}리더단</a></p><h1 style="--tc:${t.c}" class="team-h"><span class="team-dot"></span>${t.name}</h1>
      <p class="sub">${ms.length?`팀원 ${ms.length}명 · 참석 ${st.o} · 온라인 ${st.on} · 결석 ${st.x}`:"아직 팀원이 없어요"}</p></div>
      <div class="head-acts"><button class="btn" type="button" data-act="copyTeamPrayers" data-id="${t.id}">${icon("copy")}기도제목 복사</button>
      ${edit?`<button class="btn" type="button" data-act="editTeam" data-id="${t.id}">${icon("users")}팀원 편집</button>`:""}</div></div>
    ${ldWeekNav()}
    ${ms.length ? `<section class="card tm-list">${ms.map(memberRow).join("")}
      ${edit?`<div class="tm-add"><label class="sr-only" for="tm-new">팀원 추가</label><input id="tm-new" maxlength="20" autocomplete="off" enterkeyhint="done" placeholder="팀원 이름 추가"><button class="btn sm pri" type="button" data-act="addMember">${icon("plus")}추가</button></div>`:""}</section>
      <section class="section"><div class="section-h"><h2>팀 전체 기도제목</h2><button class="link" type="button" data-act="copyTeamPrayers" data-id="${t.id}">${icon("copy")}이 팀 기도제목 복사</button></div>
        <textarea class="tm-pray team keep-val" id="pr-team" data-pray-team="1" rows="3" maxlength="800" placeholder="팀이 함께 기도할 제목" ${edit?"":"readonly"}>${esc(w.teamPrayer||"")}</textarea></section>
      ${w.updatedAt?.toDate?`<p class="note">마지막 저장 ${ago(w.updatedAt.toDate())}</p>`:""}`
      : `<div class="card">${empty("팀원을 먼저 등록해 주세요", edit?"오른쪽 위 '팀원 편집'에서 이름을 한 줄에 한 명씩 적으면 돼요.":"리더단 운영자가 팀원을 등록하면 여기에 보여요.","wave", edit?`<button class="btn pri" type="button" data-act="editTeam" data-id="${t.id}">팀원 편집</button>`:"")}</div>`}`;
}
function vLeadHist(){
  const sel = S.histTeam; const N = 8;
  const end = sundayOn(TODAY); const dates = Array.from({length:N},(_,i)=>addDays(end, -7*(N-1-i)));
  const teams = sel==="all" ? TEAMS : [teamOf(sel)];
  const mark = v => v==="o"?`<span class="mk o">○</span>`:v==="on"?`<span class="mk on">△</span>`:v==="x"?`<span class="mk x">✕</span>`:`<span class="mk">·</span>`;
  const body = teams.map(t=>{ const ms = teamMembers(t.id); if(!ms.length) return "";
    return `<tr class="grp"><td class="c-date" colspan="${N+2}" style="--tc:${t.c}"><span class="team-dot"></span>${t.name}</td></tr>` + ms.map(m=>{
      const vals = dates.map(d=>(tw(d,t.id).att||{})[m]); const came = vals.filter(v=>v==="o"||v==="on").length, chk = vals.filter(Boolean).length;
      return `<tr><td class="c-date">${esc(m)}</td>${vals.map(v=>`<td class="c-mk">${mark(v)}</td>`).join("")}<td class="c-num">${chk?Math.round(came/chk*100)+"%":"-"}</td></tr>`; }).join(""); }).join("");
  return `${head("출석부", `최근 ${N}주 · ○ 참석  △ 온라인  ✕ 결석`, `<button class="btn" type="button" data-act="histCsv">${icon("dl")}최근 ${N}주 출석부 받기</button>`, "리더단")}
    <div class="seg mini months" role="group" aria-label="팀">${[["all","전체"],...TEAMS.map(t=>[t.id,t.name.replace(/팀$/,"")])].map(([k,l])=>`<button type="button" data-act="histTeam" data-v="${k}" aria-pressed="${sel===k}">${l}</button>`).join("")}</div>
    <section class="card sheet-card"><div class="xl-wrap" tabindex="0" role="region" aria-label="출석부"><table class="xl att-xl">
      <thead><tr><th class="c-date">이름</th>${dates.map(d=>`<th class="c-mk">${+d.slice(5,7)}/${+d.slice(8)}</th>`).join("")}<th class="c-num">출석률</th></tr></thead>
      <tbody>${body || `<tr class="empty-row"><td colspan="${N+2}">등록된 팀원이 없어요</td></tr>`}</tbody></table></div></section>`;
}
function teamSheet(id){
  const t = teamOf(id); const ms = teamMembers(id); const leader = S.teams[id]?.leader||"";
  openSheet(`${t.name} 팀원`, `<div class="fields">
    <label class="field"><span>팀원 (한 줄에 한 명)</span><textarea id="tm-names" rows="8" placeholder="홍길동&#10;김하늘">${esc(ms.join("\n"))}</textarea></label>
    <div class="field-row"><label class="field"><span>리더</span><input id="tm-leader" list="dl-tm" autocomplete="off" value="${esc(leader)}" placeholder="팀원 중 한 명"></label>
      <label class="field"><span>멘토</span><input id="tm-mentor" list="dl-tm" autocomplete="off" value="${esc(S.teams[id]?.mentor||"")}" placeholder="팀원 중 한 명"></label></div>
    <datalist id="dl-tm">${ms.map(m=>`<option value="${esc(m)}">`).join("")}</datalist></div>`,
    `<button class="btn pri block" type="button" data-act="saveTeam" data-id="${id}">저장</button>`);
}
// 팀원 이동·빼기·추가 (팀 문서의 members/leader/mentor를 고쳐요. 지난 출석·기도제목 기록은 그대로)
const teamDoc = id => ({ name:teamOf(id).name, members:[...teamMembers(id)], leader:S.teams[id]?.leader||"", mentor:S.teams[id]?.mentor||"" });
const teamWhere = name => TEAMS.find(t=>teamMembers(t.id).includes(name));
async function putTeam(id, d){ d = {...d, members: orderMembers(d.members, d.leader, d.mentor)}; S.teams[id] = {...(S.teams[id]||{}), ...d}; await S.db.doc("teams/"+id).set(d); }
function without(d, m){ return {...d, members:d.members.filter(x=>x!==m), leader:d.leader===m?"":d.leader, mentor:d.mentor===m?"":d.mentor}; }
async function moveMember(m, from, to){
  const a = without(teamDoc(from), m); const b = teamDoc(to); if(!b.members.includes(m)) b.members.push(m);
  await putTeam(from, a); await putTeam(to, b);
}
function memberMenu(m){
  const id = S.teamSel; const t = teamOf(id); const d = teamDoc(id);
  openSheet(esc(m), `<div class="fields">
    <div class="field"><span>지금 팀</span><span class="readout" style="--tc:${t.c}"><span class="team-dot"></span> ${t.name}${d.leader===m?" · 리더":d.mentor===m?" · 멘토":""}</span></div>
    <div class="field"><span class="lab" id="lab-mv">다른 팀으로 이동</span>
      <div class="mv-grid" role="group" aria-labelledby="lab-mv">${TEAMS.filter(x=>x.id!==id).map(x=>`<button type="button" class="mv-team" data-act="moveTo" data-m="${esc(m)}" data-to="${x.id}" style="--tc:${x.c}"><span class="team-dot"></span>${x.name}<small>${teamMembers(x.id).length}명</small></button>`).join("")}</div></div>
    <div class="field"><span class="lab">역할</span><div class="mv-roles">
      <button type="button" class="btn sm" data-act="setRole" data-m="${esc(m)}" data-r="leader">${d.leader===m?"리더 해제":"리더로 지정"}</button>
      <button type="button" class="btn sm" data-act="setRole" data-m="${esc(m)}" data-r="mentor">${d.mentor===m?"멘토 해제":"멘토로 지정"}</button></div></div>
  </div>`, `<button class="btn danger block" type="button" data-act="removeMember" data-m="${esc(m)}">${t.name}에서 빼기</button>`);
}
let prayTimers = {};
function savePray(el){
  const d = S.ldSun, team = S.teamSel; if(!d || !team || !can("leaders")) return;
  const key = el.id; clearTimeout(prayTimers[key]);
  prayTimers[key] = setTimeout(()=>{
    const patch = { date:d, team, updatedBy:myName(), updatedAt: FB?FB.m.serverTimestamp():new Date() };
    if(el.dataset.prayTeam) patch.teamPrayer = el.value; else if(el.dataset.pray) patch.prayers = {[el.dataset.pray]: el.value}; else if(el.dataset.why) patch.reasons = {[el.dataset.why]: el.value};
    S.db.doc("teamWeeks/"+twKey(d, team)).merge(patch).catch(()=>toast("저장하지 못했어요. 잠시 후 다시 시도해 주세요"));
  }, 700);
}
// 복사 형식:  🌱 이름 (출석·온라인이면 이모티콘, 아니면 이름만)  /  - 기도제목 한 줄씩
const bullets = txt => String(txt||"").split(/\n+/).map(x=>x.replace(/^\s*([-·•*]|\d+[.)])\s*/,"").trim()).filter(Boolean).map(x=>`- ${x}`);
function teamPrayerLines(d, t){
  const w = tw(d, t.id); const pr = w.prayers||{}, att = w.att||{}; const out = [];
  if(w.teamPrayer?.trim()) out.push("🙏 팀 기도제목", ...bullets(w.teamPrayer), "");
  for(const m of teamMembers(t.id)){
    const lines = bullets(pr[m]); const came = att[m]==="o" || att[m]==="on";
    out.push(`${came?"🌱 ":""}${m}`, ...lines, "");
  }
  while(out.length && out[out.length-1]==="") out.pop();
  return out;
}
function teamPrayersText(id){
  const d = S.ldSun || sundayOn(TODAY); const t = teamOf(id); const lines = teamPrayerLines(d, t);
  return lines.length ? [`[${t.name} 기도제목] ${fmtKo(d)}`, "", ...lines].join("\n") : "";
}
function prayersText(){
  const d = S.ldSun || sundayOn(TODAY); const lines = [`[러너스 리더단 기도제목] ${fmtKo(d)}`];
  for(const t of TEAMS){ const tl = teamPrayerLines(d, t); if(tl.length) lines.push("", `━━ ${t.name} ━━`, "", ...tl); }
  return lines.length>1 ? lines.join("\n") : "";
}

/* ---------- 총무부: 장부 ---------- */
const CAT_IN  = ["회비","헌금","후원","이월","기타 수입"];
const CAT_OUT = ["식비·간식","행사","선물·경조사","비품","교통","인쇄","기타 지출"];
const won = n => (Math.round(n)||0).toLocaleString("ko-KR");
const sgn = n => n<0 ? `−${won(-n)}` : won(n);
// 날짜 순(같은 날은 입력 순)으로 쌓으며 줄마다 누적 잔액 계산
function ledgerRows(){
  const tsv = r => r.createdAt?.toMillis ? r.createdAt.toMillis() : r.createdAt instanceof Date ? +r.createdAt : 0;
  const list = S.ledger.filter(r=>r.date && Number.isFinite(+r.amount)).map(r=>({...r, amount:+r.amount}))
    .sort((a,b)=>a.date.localeCompare(b.date) || tsv(a)-tsv(b) || a.id.localeCompare(b.id));
  let bal = 0; for(const r of list){ bal += r.type==="in" ? r.amount : -r.amount; r.bal = bal; }
  return list;
}
const sumOf = (rows, type) => rows.filter(r=>r.type===type).reduce((a,r)=>a+r.amount, 0);
function vLedger(){
  if(!S.lgYM){ const t=parse(TODAY); S.lgYM={y:t.getFullYear(), m:t.getMonth()+1}; }
  const {y, m} = S.lgYM; const all = ledgerRows(); const key = `${y}-${pad(m)}`;
  const month = all.filter(r=>r.date.startsWith(key));
  const inM = sumOf(month,"in"), outM = sumOf(month,"out");
  const before = all.filter(r=>r.date < key+"-01"); const opening = before.length ? before[before.length-1].bal : 0;
  const total = all.length ? all[all.length-1].bal : 0;
  const q = S.lgQ.trim(); const ty = S.lgType;
  const shown = month.filter(r=>(ty==="all"||r.type===ty) && (!q || `${r.cat} ${r.memo} ${r.who||""}`.includes(q)));
  const edit = can("finance");
  const cats = [...new Set([...CAT_IN, ...CAT_OUT, ...S.ledger.map(r=>r.cat).filter(Boolean)])];
  const tile = (k, v, cls, sub) => `<div class="kpi ${cls}"><span class="k">${k}</span><span class="v tnum">${v}</span>${sub?`<span class="s">${sub}</span>`:""}</div>`;
  const entry = edit ? `<details class="card lg-entry" ${S.ledger.length?"":"open"}><summary>${icon("plus")}<span>새 줄 입력</span><small>엑셀처럼 한 줄씩 적어요</small></summary>
      <div class="lg-form">
        <div class="seg mini" role="group" aria-label="구분">
          <button type="button" data-act="lgNew" data-v="in" aria-pressed="${S.lgNew==="in"}">수입</button>
          <button type="button" data-act="lgNew" data-v="out" aria-pressed="${S.lgNew==="out"}">지출</button></div>
        <div class="lg-grid">
          <label class="field"><span>날짜</span><input id="lg-date" type="date" value="${key===TODAY.slice(0,7)?TODAY:key+"-01"}"></label>
          <label class="field"><span>항목</span><input id="lg-cat" list="dl-cat" autocomplete="off" placeholder="${S.lgNew==="in"?"회비":"식비·간식"}"></label>
          <label class="field wide"><span>내용</span><input id="lg-memo" autocomplete="off" maxlength="80" placeholder="${S.lgNew==="in"?"11월 회비 (홍길동)":"주일 간식"}"></label>
          <label class="field"><span>금액 (원)</span><input id="lg-amt" inputmode="numeric" autocomplete="off" placeholder="0" enterkeyhint="done"></label>
          <label class="field"><span>담당 (선택)</span><input id="lg-who" autocomplete="off" maxlength="20" value="${esc(myName())}"></label>
        </div>
        <button class="btn pri block" type="button" data-act="lgAdd">${icon("plus")}장부에 추가</button>
      </div></details>
      <datalist id="dl-cat">${cats.map(c=>`<option value="${esc(c)}">`).join("")}</datalist>` : "";
  const rowsHtml = shown.map(r=>`<tr ${r.expId&&!S.isAdmin?`data-act="viewExp" data-id="${r.expId}" tabindex="0"`:edit?`data-act="lgEdit" data-id="${r.id}" tabindex="0"`:""} class="${r.type}${r.expId?" from-exp":""}">
      <td class="c-date tnum">${+r.date.slice(5,7)}.${pad(+r.date.slice(8,10))}</td>
      <td class="c-cat"><span class="tag ${r.type}">${esc(r.cat||"-")}</span></td>
      <td class="c-memo"><span class="tag ${r.type} m-only">${esc(r.cat||"-")}</span>${esc(r.memo||"")}${r.expId?`<button type="button" class="lg-att" data-act="viewExp" data-id="${r.expId}" aria-label="지출결의서 보기">${icon("receipt")}결의서</button>`:""}${r.who?`<small>${esc(r.who)}</small>`:""}</td>
      <td class="c-num in d-only">${r.type==="in"?won(r.amount):""}</td>
      <td class="c-num out d-only">${r.type==="out"?won(r.amount):""}</td>
      <td class="c-num amt m-only ${r.type}">${r.type==="in"?"+":"−"}${won(r.amount)}</td>
      <td class="c-num bal ${r.bal<0?"neg":""}">${sgn(r.bal)}</td></tr>`).join("");
  return `${head("총무부 장부", `${y}년 ${m}월`, `<button class="btn" type="button" data-act="lgCsv">${icon("dl")}${y}년 ${m}월 장부 받기</button>`, "총무부")}
    <div class="kpis">
      ${tile("현재 잔액", sgn(total)+"원", total<0?"neg":"bal", `${+TODAY.slice(5,7)}월 ${+TODAY.slice(8)}일 기준 · 전체 누적`)}
      ${tile(`${m}월 수입`, inM?"+"+won(inM):"0원", "in", `${month.filter(r=>r.type==="in").length}건`)}
      ${tile(`${m}월 지출`, outM?"−"+won(outM):"0원", "out", `${month.filter(r=>r.type==="out").length}건`)}
      ${tile(`${m}월 순액`, inM-outM?(inM-outM>0?"+":"")+sgn(inM-outM):"0원", inM-outM<0?"neg":"net", `월초 ${sgn(opening)} → ${`${y}-${pad(m)}`===TODAY.slice(0,7)?"현재까지":`${y}-${pad(m)}`<TODAY.slice(0,7)?"월말 확정":"예정"} ${sgn(opening+inM-outM)}`)}
    </div>
    ${entry}
    <section class="card sheet-card">
      <div class="lg-bar">
        <div class="lg-month">
          <button class="btn icon sm" type="button" data-act="lgMove" data-v="-1" aria-label="이전 달">${icon("chev","flip")}</button>
          <b class="tnum">${y}.${pad(m)}</b>
          <button class="btn icon sm" type="button" data-act="lgMove" data-v="1" aria-label="다음 달">${icon("chev")}</button>
        </div>
        <div class="seg mini" role="group" aria-label="구분 거르기">${[["all","전체"],["in","수입"],["out","지출"]].map(([k,l])=>`<button type="button" data-act="lgType" data-v="${k}" aria-pressed="${ty===k}">${l}</button>`).join("")}</div>
        <label class="sr-only" for="lgq">항목·내용 검색</label>
        <input id="lgq" type="search" placeholder="검색" autocomplete="off" enterkeyhint="search" value="${esc(S.lgQ)}">
      </div>
      <div class="xl-wrap" role="region" aria-label="${y}년 ${m}월 장부" tabindex="0">
        <table class="xl ledger-xl">
          <thead><tr><th class="c-date">날짜</th><th class="c-cat">항목</th><th class="c-memo">내용</th><th class="c-num d-only">수입</th><th class="c-num d-only">지출</th><th class="c-num m-only">금액</th><th class="c-num">잔액</th></tr></thead>
          <tbody>
            <tr class="carry"><td class="c-date">${m}.01</td><td class="c-cat"><span class="tag">이월</span></td><td class="c-memo">전월에서 넘어온 잔액</td><td class="c-num d-only"></td><td class="c-num d-only"></td><td class="c-num m-only"></td><td class="c-num bal ${opening<0?"neg":""}">${sgn(opening)}</td></tr>
            ${rowsHtml || `<tr class="empty-row"><td colspan="7">${q||ty!=="all"?"조건에 맞는 줄이 없어요":`${m}월 기록이 아직 없어요`}</td></tr>`}
          </tbody>
          <tfoot><tr><td class="c-date">합계</td><td class="c-cat"></td><td class="c-memo">${shown.length}건<span class="m-only foot-sum"><b class="in">+${won(sumOf(shown,"in"))}</b> <b class="out">−${won(sumOf(shown,"out"))}</b></span></td><td class="c-num in d-only">${won(sumOf(shown,"in"))}</td><td class="c-num out d-only">${won(sumOf(shown,"out"))}</td><td class="c-num m-only">${sgn(sumOf(shown,"in")-sumOf(shown,"out"))}</td><td class="c-num bal">${sgn(opening+inM-outM)}</td></tr></tfoot>
        </table>
      </div>
    </section>`;
}
function vLedgerSum(){
  const all = ledgerRows(); const ys = [...new Set(all.map(r=>+r.date.slice(0,4)))]; const ty = parse(TODAY).getFullYear();
  if(!ys.includes(ty)) ys.push(ty); ys.sort();
  if(!S.sumYear || !ys.includes(S.sumYear)) S.sumYear = ty;
  const y = S.sumYear; const rows = all.filter(r=>r.date.startsWith(y+"-"));
  const months = Array.from({length:12},(_,i)=>{ const k=`${y}-${pad(i+1)}`; const ms=rows.filter(r=>r.date.startsWith(k));
    const upto = all.filter(r=>r.date <= k+"-31"); return {m:i+1, in:sumOf(ms,"in"), out:sumOf(ms,"out"), end: upto.length?upto[upto.length-1].bal:0, n:ms.length}; });
  const max = Math.max(1, ...months.flatMap(x=>[x.in,x.out]));
  const byCat = type => { const m = {}; rows.filter(r=>r.type===type).forEach(r=>m[r.cat||"-"]=(m[r.cat||"-"]||0)+r.amount); return Object.entries(m).sort((a,b)=>b[1]-a[1]); };
  const catTable = (type, title) => { const list = byCat(type); const tot = list.reduce((a,[,v])=>a+v,0);
    return section(`${title} <span class="cnt">${won(tot)}원</span>`, list.length ? `<div class="card cat-list">${list.map(([c,v])=>`<div class="cat-row"><span class="cat-name">${esc(c)}</span><div class="cat-track"><div class="cat-fill ${type}" style="width:${tot?v/tot*100:0}%"></div></div><span class="cat-v tnum">${won(v)}</span><span class="cat-p tnum">${tot?Math.round(v/tot*100):0}%</span></div>`).join("")}</div>` : `<div class="card"><p class="note" style="padding:16px">기록이 없어요</p></div>`); };
  const tIn = sumOf(rows,"in"), tOut = sumOf(rows,"out");
  return `${head("총무부 요약", `${y}년 수입 ${won(tIn)} · 지출 ${won(tOut)}`, "", "총무부")}
    <div class="seg" role="group" aria-label="연도">${ys.map(k=>`<button type="button" data-act="sumYear" data-v="${k}" aria-pressed="${k===y}">${k}년</button>`).join("")}</div>
    <section class="card chart-card" aria-label="${y}년 월별 수입·지출">
      <div class="legend"><span><i class="in"></i>수입</span><span><i class="out"></i>지출</span></div>
      <div class="mchart">${months.map(x=>`<button type="button" class="mcol" data-act="sumMonth" data-m="${x.m}" aria-label="${x.m}월 수입 ${won(x.in)}원, 지출 ${won(x.out)}원">
        <div class="bars2"><span class="b in" style="height:${x.in/max*100}%"></span><span class="b out" style="height:${x.out/max*100}%"></span></div><span class="ml">${x.m}</span></button>`).join("")}</div>
    </section>
    ${section("월별 표", `<div class="card sheet-card"><div class="xl-wrap" tabindex="0" role="region" aria-label="${y}년 월별 표"><table class="xl">
      <thead><tr><th class="c-date">월</th><th class="c-num">수입</th><th class="c-num">지출</th><th class="c-num">순액</th><th class="c-num">월말 잔액</th></tr></thead>
      <tbody>${months.map(x=>`<tr data-act="sumMonth" data-m="${x.m}" tabindex="0" class="${x.n?"":"dim"}"><td class="c-date">${x.m}월</td><td class="c-num in">${x.in?won(x.in):""}</td><td class="c-num out">${x.out?won(x.out):""}</td><td class="c-num ${x.in-x.out<0?"neg":""}">${x.n?sgn(x.in-x.out):""}</td><td class="c-num bal ${x.end<0?"neg":""}">${sgn(x.end)}</td></tr>`).join("")}</tbody>
      <tfoot><tr><td class="c-date">합계</td><td class="c-num in">${won(tIn)}</td><td class="c-num out">${won(tOut)}</td><td class="c-num">${sgn(tIn-tOut)}</td><td class="c-num bal">${sgn(months[11].end)}</td></tr></tfoot></table></div></div>`)}
    <div class="cols"><div>${catTable("in","항목별 수입")}</div><div>${catTable("out","항목별 지출")}</div></div>`;
}
function ledgerSheet(id){
  const r = S.ledger.find(x=>x.id===id); if(!r) return;
  const cats = [...new Set([...CAT_IN, ...CAT_OUT, ...S.ledger.map(x=>x.cat).filter(Boolean)])];
  openSheet("장부 줄 고치기", `<div class="fields">
    <div class="field"><span class="lab" id="lab-ty">구분</span><div class="radios" role="radiogroup" aria-labelledby="lab-ty">
      <label><input type="radio" name="le-type" value="in" ${r.type==="in"?"checked":""}>수입</label><label><input type="radio" name="le-type" value="out" ${r.type!=="in"?"checked":""}>지출</label></div></div>
    <div class="field-row"><label class="field"><span>날짜</span><input id="le-date" type="date" value="${esc(r.date)}"></label>
      <label class="field"><span>금액 (원)</span><input id="le-amt" inputmode="numeric" autocomplete="off" value="${won(r.amount)}"></label></div>
    <div class="field-row"><label class="field"><span>항목</span><input id="le-cat" list="dl-cat2" autocomplete="off" value="${esc(r.cat||"")}"></label>
      <label class="field"><span>담당</span><input id="le-who" autocomplete="off" maxlength="20" value="${esc(r.who||"")}"></label></div>
    <label class="field"><span>내용</span><input id="le-memo" autocomplete="off" maxlength="80" value="${esc(r.memo||"")}"></label>
    <datalist id="dl-cat2">${cats.map(c=>`<option value="${esc(c)}">`).join("")}</datalist></div>`,
    `<button class="btn danger" type="button" data-act="delLedger" data-id="${r.id}">삭제</button><button class="btn pri" type="button" data-act="saveLedger" data-id="${r.id}">저장</button>`);
}
const parseWon = v => Math.round(+String(v||"").replace(/[^\d.]/g,""));
function ledgerCsv(){
  const {y,m} = S.lgYM; const key = `${y}-${pad(m)}`; const all = ledgerRows(); const rows = all.filter(r=>r.date.startsWith(key));
  const before = all.filter(r=>r.date < key+"-01"); const opening = before.length ? before[before.length-1].bal : 0;
  const q = v => `"${String(v??"").replace(/"/g,'""')}"`;
  const lines = [["날짜","구분","항목","내용","담당","수입","지출","잔액"].map(q).join(","), [key+"-01","이월","이월","전월에서 넘어온 잔액","","","",opening].map(q).join(",")]
    .concat(rows.map(r=>[r.date, r.type==="in"?"수입":"지출", r.cat||"", r.memo||"", r.who||"", r.type==="in"?r.amount:"", r.type==="out"?r.amount:"", r.bal].map(q).join(",")));
  const blob = new Blob(["﻿"+lines.join("\r\n")], {type:"text/csv;charset=utf-8"});
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `러너스_장부_${key}.csv`; document.body.append(a); a.click();
  setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 1000); toast("엑셀 파일(csv)을 받았어요");
}

/* ---------- 수정 요청 ---------- */
const REQ_CAT = { bug:["오류·불편","#C23A3F"], idea:["기능 제안","#2F78D0"], etc:["기타","#6A7A95"] };
const REQ_ST = { open:["접수","warn"], doing:["확인 중","acc"], done:["반영 완료","ok"], hold:["보류","mute"] };
const openReqCount = () => S.requests.filter(r=>r.status==="open").length;
const tsOf = r => r.createdAt?.toDate ? r.createdAt.toDate() : r.createdAt instanceof Date ? r.createdAt : null;
function ago(d){ if(!d) return "방금"; const m=Math.round((Date.now()-d)/6e4); if(m<1) return "방금"; if(m<60) return `${m}분 전`; const h=Math.round(m/60); if(h<24) return `${h}시간 전`; const dd=Math.round(h/24); if(dd<7) return `${dd}일 전`; return `${d.getMonth()+1}.${pad(d.getDate())}`; }
const stChip = r => { const [t,c]=REQ_ST[r.status]||REQ_ST.open; return `<span class="chip ${c} plain">${t}</span>`; };
const catChip = r => { const [t]=REQ_CAT[r.cat]||REQ_CAT.etc; return `<span class="chip mute plain">${t}</span>`; };
function reqRow(r, admin){
  const first = (r.text||"").split("\n")[0];
  return `<button type="button" class="row req" data-act="openReq" data-id="${r.id}">
    ${admin?av(r.name||r.email):`<span class="set-ic" style="--c:${(REQ_CAT[r.cat]||REQ_CAT.etc)[1]}">${icon("edit")}</span>`}
    <span class="main"><span class="t">${admin?esc(r.name||"(이름 없음)"):esc(first)} ${stChip(r)}</span>
      <span class="s">${admin?`${esc(first)}`:`${catChip(r).replace(/<[^>]+>/g,"")} · ${ago(tsOf(r))}${r.reply?" · 답변 있음":""}`}</span>
      ${admin?`<span class="s">${(REQ_CAT[r.cat]||REQ_CAT.etc)[0]} · ${r.where?esc(r.where)+" · ":""}${ago(tsOf(r))}${r.reply?" · 답변함":""}</span>`:""}</span>${icon("chev","chev")}</button>`;
}
const reqFields = () => `
      <div class="field"><span class="lab" id="lab-cat">종류</span><div class="seg" role="group" aria-labelledby="lab-cat">${Object.entries(REQ_CAT).map(([k,[t]])=>`<button type="button" data-act="reqCat" data-v="${k}" aria-pressed="${S.reqCat===k}">${t}</button>`).join("")}</div></div>
      <label class="field"><span>어떤 화면에서요? (선택)</span><input id="rq-where" maxlength="40" autocomplete="off" placeholder="예: 챙김부 · 전체 생일"></label>
      <label class="field"><span>내용</span><textarea id="rq-text" rows="6" maxlength="2000" placeholder="불편했던 점, 고쳐 줬으면 하는 점, 있었으면 하는 기능을 자유롭게 적어 주세요"></textarea></label>`;
// 어느 화면에서든 그 자리에서 바로 요청 쓰기
function reqNewSheet(){
  if(document.getElementById("rq-text")){ document.getElementById("rq-text").focus(); return; }
  openSheet("요청하기", `<div class="fields">${reqFields()}</div>`, `<button class="btn pri block" type="button" data-act="sendReq">보내기</button>`);
}
function vRequests(){
  const admin = S.isAdmin; const tab = admin ? S.reqTab : "write";
  const mine = S.requests.filter(r=>r.uid===S.user?.uid);
  const sorted = list => [...list].sort((a,b)=>(tsOf(b)||new Date())-(tsOf(a)||new Date()));
  const compose = `<div class="card fields">${reqFields()}
      <div class="field"><button class="btn pri block" type="button" data-act="sendReq">${icon("upload")}관리자에게 보내기</button></div>
    </div>`;
  const myList = section("내가 보낸 요청", mine.length?`<div class="card list">${sorted(mine).map(r=>reqRow(r,false)).join("")}</div>`:`<div class="card"><p class="note" style="padding:16px">아직 보낸 요청이 없어요</p></div>`);
  if(!admin) return `${head("수정 요청")}${compose}${myList}`;
  const groups = [["open","새로 온 요청"],["doing","확인 중"],["hold","보류"],["done","반영 완료"]];
  const inbox = S.requests.length ? groups.map(([st,t])=>{ const l=sorted(S.requests.filter(r=>(r.status||"open")===st)); return l.length?section(`${t} <span class="cnt">${l.length}</span>`, `<div class="card list">${l.map(r=>reqRow(r,true)).join("")}</div>`):""; }).join("")
    : `<div class="card">${empty("아직 받은 요청이 없어요","멤버들이 더보기 → 수정 요청에서 보내면 여기에 모여요.","wave")}</div>`;
  return `${head("수정 요청", openReqCount()?`새로 온 요청 ${openReqCount()}건`:"")}
    <div class="seg" role="group" aria-label="보기">
      <button type="button" data-act="reqTab" data-v="inbox" aria-pressed="${tab==="inbox"}">받은 요청${openReqCount()?` ${openReqCount()}`:""}</button>
      <button type="button" data-act="reqTab" data-v="write" aria-pressed="${tab==="write"}">요청 보내기</button>
    </div>
    ${tab==="inbox"?inbox:compose+myList}`;
}
function reqSheet(id){
  const r = S.requests.find(x=>x.id===id); if(!r) return;
  const admin = S.isAdmin; const own = r.uid===S.user?.uid;
  const d = tsOf(r);
  openSheet(admin&&!own?`${esc(r.name||"")}님의 요청`:"내 요청", `<div class="fields">
    <div class="field"><span>${(REQ_CAT[r.cat]||REQ_CAT.etc)[0]}${r.where?` · ${esc(r.where)}`:""} · ${d?`${d.getMonth()+1}월 ${d.getDate()}일 ${pad(d.getHours())}:${pad(d.getMinutes())}`:"방금"}</span>
      <div class="req-text">${esc(r.text)}</div>${admin?`<span class="hint">${esc(mailText(r.email))}</span>`:""}</div>
    ${admin?`<div class="field"><span class="lab" id="lab-st">처리 상태</span><div class="seg" role="radiogroup" aria-labelledby="lab-st">${Object.entries(REQ_ST).map(([k,[t]])=>`<button type="button" role="radio" data-act="reqSt" data-v="${k}" aria-pressed="${(r.status||"open")===k}" aria-checked="${(r.status||"open")===k}">${t}</button>`).join("")}</div></div>
      <label class="field"><span>답변 (요청한 사람에게 보여요)</span><textarea id="rq-reply" rows="4" maxlength="2000" placeholder="예: 다음 업데이트에 반영할게요!">${esc(r.reply||"")}</textarea></label>`
    :`<div class="field"><span>처리 상태</span><span class="readout">${(REQ_ST[r.status]||REQ_ST.open)[0]}</span></div>
      <div class="field"><span>관리자 답변</span><div class="req-text ${r.reply?"":"muted"}">${r.reply?esc(r.reply):"아직 답변이 없어요"}</div></div>`}
    </div>`,
    admin ? `<button class="btn danger" type="button" data-act="delReq" data-id="${r.id}">삭제</button><button class="btn pri" type="button" data-act="saveReq" data-id="${r.id}">저장</button>`
    : (r.status||"open")==="open" ? `<button class="btn danger block" type="button" data-act="delReq" data-id="${r.id}">요청 취소</button>` : "");
}

/* ---------- 렌더 ---------- */
const ROUTES = {dash:vDash, schedule:vSchedule, people:vPeople, script:vScript, more:vMore, members:vMembers, birth:vBirth, births:vBirths, ledger:vLedger, ledgerSum:vLedgerSum, mhome:vMHome, board:vBoard, post:vPost, myteam:vMyTeam, lead:vLead, team:vTeam, leadHist:vLeadHist, requests:vRequests, portal:vPortal, eapp:vEapp, expForm:vExpForm, cal:vCal, notice:vNotice, reqboard:vReqBoard, expenses:vExpenses, expense:vExpense, expReview:vExpReview, expCheck:vExpense, army:vArmy};
function homeRoute(){ if(S.approved) return "portal"; if(!DEPTS[S.dept] || !sees(S.dept)){ const d=(isPlainMember()?["home"]:deptOrder()).find(sees); if(d) setDept(d); else return "more"; } return DEPTS[S.dept].home; }
const isDesk = () => matchMedia("(min-width: 1100px)").matches;
// 앱을 처음 열면 항상 메인 홈(포털)부터. 새로고침이거나 알림을 눌러 들어온 경우(?go)만 그 화면 그대로
let firstLanding = (()=>{ try{ const nav = performance.getEntriesByType("navigation")[0]?.type; const go = new URLSearchParams(location.search).has("go");
  if(go){ const u = new URL(location.href); u.searchParams.delete("go"); history.replaceState(null, "", u.pathname + u.search + u.hash); }
  return nav !== "reload" && !go; }catch{ return true; } })();
function route(){
  if(firstLanding && S.approved){ firstLanding = false; if(location.hash && location.hash!=="#portal") history.replaceState(null, "", location.pathname + location.search + "#portal"); return "portal"; }
  const h=location.hash.slice(1);
  // 앱을 처음 열면(주소에 화면이 없으면) 포털부터 — PC·휴대폰 모두
  if((h==="portal" || !h) && S.approved) return "portal";
  // 휴대폰에서 작성 양식 주소로 들어오면 목록 + 작성 창으로
  if(h==="expForm" && !isDesk() && S.approved){ history.replaceState(null, "", "#eapp"); const id=S.expFormId; setTimeout(()=>expSheet(id), 0); return "eapp"; }
  // PC에선 휴대폰용 목록 대신 표 화면으로
  if(S.approved && h==="reqboard" && !S.isAdmin){ history.replaceState(null, "", "#requests"); return "requests"; }
  if(S.approved && (h==="board" || h==="expenses" || h==="mhome")){ const to = ({board:"notice", expenses:"eapp", mhome:"portal"})[h]; history.replaceState(null, "", "#"+to); return to; }
  if(S.approved && (!DEPTS[S.dept] || !sees(S.dept))){ const d=deptOrder().find(sees); if(d) setDept(d); }
  if(h==="members" && !S.isAdmin) return homeRoute();
  if(h==="people" && !can("social")) return homeRoute();
  if(ROUTE_DEPT[h] && !sees(ROUTE_DEPT[h])) return homeRoute();
  if(ROUTES[h]){ if(ROUTE_DEPT[h]) setDept(ROUTE_DEPT[h]); return h; } return homeRoute(); }
function skeleton(){
  return `<div aria-busy="true" aria-label="불러오는 중…" style="display:flex;flex-direction:column;gap:24px;padding-top:12px">
    <div class="sk" style="width:140px;height:36px"></div><div class="sk" style="height:360px;border-radius:32px"></div>
    <div class="card">${Array.from({length:3},()=>`<div class="row"><div class="sk" style="width:52px;height:46px"></div><div style="flex:1;display:flex;flex-direction:column;gap:8px"><div class="sk" style="width:70%;height:24px;border-radius:999px"></div><div class="sk" style="width:50%;height:12px"></div></div></div>`).join("")}</div></div>`;
}
// 글 칸: 스크롤 막대 대신 적은 만큼 칸이 늘어나요
function grow(el){ if(!el || el.tagName!=="TEXTAREA") return; el.style.height="auto"; el.style.height = (el.scrollHeight + 2) + "px"; }
const growAll = root => root?.querySelectorAll("textarea").forEach(grow);
// 켜지는 중 화면: 빈 화면(다크 모드에선 까만 화면) 대신 로고와 점 3개. 8초가 넘으면 다시 시도 버튼
let splashAt = 0;
function splash(){
  if(!splashAt){ splashAt = Date.now(); setTimeout(()=>{ if(document.querySelector(".splash")) render(); }, 8200); }
  const slow = Date.now() - splashAt > 8000;
  return `<div class="splash" role="status" aria-live="polite">${sheep("heart","splash-sheep")}<b>러너스</b>
    ${slow ? `<p>연결이 느려요. 인터넷 연결을 확인해 주세요.</p><button class="btn pri" type="button" data-act="reload">다시 시도</button>` : `<span class="dots" aria-label="불러오는 중"><i></i><i></i><i></i></span>`}</div>`;
}
function render(){
  const main=document.getElementById("main");
  const gate = !S.authReady || !S.user;
  document.body.classList.toggle("gate", gate);
  if(gate){
    if(!S.authReady && S.mode!=="setup"){ main.innerHTML=splash(); return; } // 로그인 상태 확인 전엔 로딩 화면 (로그인 화면이 깜빡이지 않도록)
    const li=["li-id","li-pw"].map(i=>document.getElementById(i)?.value||""), af=document.activeElement?.id;
    main.innerHTML = vLogin(); ["li-id","li-pw"].forEach((i,k)=>{ document.getElementById(i).value=li[k]; }); if(af==="li-id"||af==="li-pw") document.getElementById(af).focus({preventScroll:true});
    syncThemeButtons(); return;
  }
  if(!S.memberReady){ document.body.classList.add("gate"); main.innerHTML=splash(); return; }
  if(!S.approved){ document.body.classList.add("gate"); const ae=document.activeElement?.id; main.innerHTML = vPending(); syncThemeButtons(); if(ae) document.getElementById(ae)?.focus({preventScroll:true}); return; }
  const r=route();
  renderTabs(r); renderDeskMenu(r); renderQuick(); renderTopInfo(r);
  document.body.classList.toggle("is-portal", r==="portal");
  const me=document.getElementById("me"); me.hidden=false; me.innerHTML=av(myName()||S.user.email,"",true);
  syncThemeButtons();
  S.all = mergedWeeks();
  // 그 화면에 필요한 데이터만 기다려요 (더보기·멤버 관리는 기다릴 것 없음)
  const need = ROUTE_DEPT[r];
  if(need==="care" && !S.got.b){ main.innerHTML=skeleton(); return; }
  if(r==="army" && !S.got.a){ main.innerHTML=skeleton(); return; }
  if(need==="finance" && !S.got.l){ main.innerHTML=skeleton(); return; }
  if(need==="home" && (!S.got.o || !S.got.t)){ main.innerHTML=skeleton(); return; }
  if(r==="portal" && !S.got.o){ main.innerHTML=skeleton(); return; }
  if((r==="eapp" && !S.got.e) || (r==="notice" && !S.got.o) || (r==="reqboard" && !S.got.r)){ main.innerHTML=skeleton(); return; }
  if(["expenses","expense","expReview","expCheck"].includes(r) && !S.got.e){ main.innerHTML=skeleton(); return; }
  if(need==="home") watchMyWeek();
  if(need==="leaders" && !S.got.t){ main.innerHTML=skeleton(); return; }
  if(r==="members" && !S.got.m){ main.innerHTML=skeleton(); return; }
  if(r==="requests" && !S.got.r){ main.innerHTML=skeleton(); return; }
  if(need==="social" && (!S.got.s || !S.got.w)){ main.innerHTML = S.mode==="slow" ? `<div class="card" style="margin-top:24px">${empty("아직 연결 중이에요","인터넷 연결을 확인해 주세요. 한 번 열어 본 내용은 오프라인에서도 보여요.","pray")}</div>` : skeleton(); return; }
  if(r==="people" && !S.got.p){ main.innerHTML=skeleton(); return; }
  const ae=document.activeElement; const aid=ae?.id && main.contains(ae) ? ae.id : null; const sel=aid&&"selectionStart" in ae?[ae.selectionStart,ae.selectionEnd]:null;
  const keep = aid && ae.classList.contains("keep-val") ? ae.value : null;
  if(r==="expForm" && isDesk()){ const f=document.getElementById("exp-form"); if(f && f.dataset.id===(S.expFormId||"")) return; }
  const body = ROUTES[r]();
  document.body.classList.toggle("has-side", isDesk() && !!sectionOf(r));
  main.innerHTML = (S.mode==="slow"?`<div class="banner">연결이 느려서 최신 내용이 아닐 수 있어요.</div>`:"") + (isDesk() ? deskLayout(r, body) : body);
  if(aid){ const el=document.getElementById(aid); if(el){ if(keep!==null) el.value=keep; el.focus({preventScroll:true}); if(sel) try{el.setSelectionRange(...sel);}catch{} } }
  growAll(main);
  if(r==="schedule" && !S.schedScrolled){ S.schedScrolled=true; document.getElementById("next-row")?.scrollIntoView({block:"center"}); }
}
// PC ↔ 좁은 화면을 오가면 메뉴·첫 화면을 다시 그려요
matchMedia("(min-width: 1100px)").addEventListener?.("change", ()=>{ const n=document.getElementById("deskmenu"); if(n) n.dataset.key=""; render(); });
window.addEventListener("hashchange", ()=>{ closeSheet(); closeDrawer(); window.scrollTo(0,0); if(route()==="schedule") S.schedScrolled=false; render(); });
window.addEventListener("scroll", ()=>document.getElementById("top").classList.toggle("scrolled", scrollY>4), {passive:true});

/* ---------- 이벤트 ---------- */
document.addEventListener("click", async e => {
  const t = e.target.closest("[data-act]"); if(!t) return;
  const a = t.dataset.act;
  if(a==="closeSheet"){ closeSheet(); return; }
  if(a==="menu"){ drawerOpen?closeDrawer():openDrawer(); return; }
  if(a==="closeDrawer"){ closeDrawer(); return; }
  if(a==="goDept"){ if(!sees(t.dataset.dept)) return; setDept(t.dataset.dept); closeDrawer(); if(location.hash==="#"+DEPTS[S.dept].home) render(); return; }
  if(a==="theme"){ setTheme(!isDark()); if(route()==="more"&&!document.body.classList.contains("gate")) render(); return; }
  if(a==="themeSet"){ setTheme(t.dataset.v==="dark"); render(); return; }
  if(a==="openScript"){ if(!sees("social")) return; syncScript(t.dataset.date); const edit = t.dataset.mode==="edit";
    S.scriptTab = edit ? "input" : "script"; if(edit) focusLater(scriptMissing()[0]?.[1] || "s-mukdo");
    if(route()==="script") render(); else location.hash="#script"; return; }
  if(a==="scriptGo"){ S.scriptTab="input"; render(); focusLater(t.dataset.id, 30); return; }
  if(a==="schedYear"){ S.schedYear=t.dataset.v; render(); }
  if(a==="peopleFilter"){ S.peopleFilter=t.dataset.v; render(); }
  if(a==="resetPeople"){ S.peopleFilter="all"; S.peopleQ=""; render(); }
  if(a==="scriptTab"){ S.scriptTab=t.dataset.v; render(); }
  if(a==="topics") topicsSheet();
  if(a==="notify") notifySheet();
  if(a==="pushOn"){ if(!myName()){ toast("이름이 없어서 켤 수 없어요. 관리자에게 이름 등록을 부탁해 주세요"); return; }
    t.disabled=true; t.textContent="켜는 중…";
    try{ if(await pushOn(readPrefs())){ closeSheet(); render(); } else { t.disabled=false; t.textContent="알림 켜기"; } }
    catch(err){ t.disabled=false; t.textContent="알림 켜기"; toast(err?.message==="unsupported"?"이 기기는 알림을 지원하지 않아요":"알림을 켜지 못했어요. 잠시 후 다시 시도해 주세요"); }
  }
  if(a==="pushSave"){ const p=readPrefs(); t.disabled=true;
    try{ await saveToken(S.push.token, p); keepPush(S.push.token, p); toast("알림 설정을 저장했어요"); closeSheet(); render(); }
    catch{ t.disabled=false; toast("저장하지 못했어요. 잠시 후 다시 시도해 주세요"); } }
  if(a==="day"){ const on=t.getAttribute("aria-pressed")==="true";
    if(on && t.parentElement.querySelectorAll('[aria-pressed="true"]').length===1){ toast("요일을 하나 이상 골라 주세요"); return; }
    t.setAttribute("aria-pressed", String(!on)); return; }
  if(a==="editProfile"){ S.profDraft=null; profileSheet(); return; }
  if(a==="profKind"){ S.profDraft.kind=t.dataset.v; S.profDraft.bio=val("prof-bio"); closeSheetQuiet(); profileSheet(); return; }
  if(a==="profEmoji"||a==="profSheep"||a==="profHue"){ const k={profEmoji:"emoji",profSheep:"sheep",profHue:"hue"}[a]; S.profDraft[k] = a==="profHue" ? +t.dataset.v : t.dataset.v;
    t.parentElement.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed", String(b===t))); refreshProfilePreview(); return; }
  if(a==="profGoogle"){ S.profDraft.photo = S.user.photoURL; S.profDraft.kind="photo"; refreshProfilePreview(); toast("Google 프로필 사진으로 정했어요"); return; }
  if(a==="saveProfile"){ const d=S.profDraft; d.bio=val("prof-bio");
    if(d.kind==="photo" && !d.photo){ toast("사진을 골라 주세요"); return; }
    const body={ name:myName(), kind:d.kind, hue:d.hue, emoji:d.emoji, sheep:d.sheep, photo:d.kind==="photo"?d.photo:"", bio:d.bio, updatedAt: FB?FB.m.serverTimestamp():new Date() };
    t.disabled=true;
    try{ await S.db.doc("profiles/"+S.user.uid).set(body); S.profiles[S.user.uid]=body; indexProfiles(); toast("프로필을 바꿨어요"); closeSheet(); render(); }
    catch{ t.disabled=false; toast("저장하지 못했어요. 잠시 후 다시 시도해 주세요"); } return; }
  if(a==="newExp"){ if(isDesk()){ S.expFormId=null; S.expFormKey=Date.now(); if(location.hash==="#expForm"){ document.getElementById("exp-form")?.remove(); render(); } else location.hash="#expForm"; return; } expSheet(); return; }
  if(a==="openExp"){ S.expSel=t.dataset.id; watchExpFiles(S.expSel); const h = S.dept==="finance" ? "#expCheck" : "#expense";
    if(location.hash===h){ closeSheet(); window.scrollTo(0,0); render(); } else location.hash=h; return; }
  if(a==="erF"){ S.erF=t.dataset.v; render(); return; }
  if(a==="expFresh"){ store.set(expKeepKey(), null); EXP_KEEP.forEach(k=>{ const el=document.getElementById("ex-"+k); if(el) el.value = k==="date" ? TODAY : k==="payee" ? myName() : ""; });
    document.getElementById("ex-ko").textContent=""; document.getElementById("ex-sum").textContent=""; document.getElementById("ex-kept").hidden=true; document.getElementById("ex-title")?.focus(); return; }
  if(a==="editExp"){ if(isDesk()){ S.expFormId=t.dataset.id; location.hash="#expForm"; return; } expSheet(t.dataset.id); return; }
  if(a==="printExp"){ const e=S.expenses.find(x=>x.id===t.dataset.id); if(e) printExp(e); return; }
  if(a==="sigClear"){ if(sig){ sig.x.save(); sig.x.setTransform(1,0,0,1,0,0); sig.x.clearRect(0,0,sig.c.width,sig.c.height); sig.x.restore(); sig.has=false; sig.dirty=true; sig.c.parentElement.classList.remove("has"); } return; }
  if(a==="expRmFile"){ S.expDraft.files.splice(+t.dataset.i,1); document.getElementById("ex-thumbs").innerHTML=expThumbs(); return; }
  if(a==="saveExp"){ const d=S.expDraft; const amount=parseWon(val("ex-amt"));
    const body={ name:myName(), title:val("ex-title"), place:val("ex-place"), people:val("ex-people"), detail:(document.getElementById("ex-detail")?.value||"").trim(), amount, date:val("ex-date"), payee:val("ex-payee"), sign:sigData(), files:d.files.length, updatedAt:FB?FB.m.serverTimestamp():new Date() };
    if(!body.title){ toast("지출명을 적어 주세요"); document.getElementById("ex-title")?.focus(); return; }
    if(!amount){ toast("금액을 적어 주세요"); document.getElementById("ex-amt")?.focus(); return; }
    if(!body.date || !body.payee){ toast("영수일과 영수자를 적어 주세요"); return; }
    t.disabled=true; let id=d.id;
    const ok = await write(async()=>{
      if(id) await S.db.doc("expenses/"+id).update({...body, status:"submitted", notified:false, rejectReason:""});
      else { const ref=S.db.collection("expenses").doc(); id=ref.id; await ref.set({...body, uid:S.user.uid, status:"submitted", notified:false, createdAt:FB?FB.m.serverTimestamp():new Date()}); }
      for(let i=0;i<d.files.length;i++) await S.db.doc(`expenses/${id}/files/${i}`).set({data:d.files[i].data});
      for(let i=d.files.length;i<d.oldFiles;i++) await S.db.doc(`expenses/${id}/files/${i}`).delete();
    }, d.id?(expStatus(S.expenses.find(x=>x.id===d.id))==="rejected"?"고쳐서 다시 냈어요":"고쳤어요"):"지출결의서를 냈어요");
    if(!ok){ t.disabled=false; return; }
    if(!d.id) store.set(expKeepKey(), null);
    closeSheet(); S.expSel=id; watchExpFiles(id); if(!FB) S.expFiles=d.files.map((f,i)=>({id:String(i),...f}));
    { const h = S.dept==="finance" ? "#expCheck" : "#expense"; if(location.hash===h) render(); else location.hash=h; } return; }
  if(a==="delExp"){ const e=S.expenses.find(x=>x.id===t.dataset.id); if(!e || !expEditable(e) || S.dept==="finance") return;
    if(t.dataset.confirm!=="1"){ t.dataset.confirm="1"; t.textContent="정말 지울까요?"; t.classList.add("solid"); setTimeout(()=>{ if(document.contains(t)){ t.dataset.confirm=""; t.textContent="지우기"; t.classList.remove("solid"); } }, 3000); return; }
    if(expStatus(e)==="approved"){ toast("승인된 결의서는 먼저 승인을 취소해 주세요"); return; }
    if(await write(async()=>{ for(let i=0;i<(e.files||0);i++) await S.db.doc(`expenses/${e.id}/files/${i}`).delete(); await S.db.doc("expenses/"+e.id).delete(); }, "지웠어요")){ watchExpFiles(null); S.expSel=null; location.hash = S.dept==="finance" ? "#expReview" : "#expenses"; } return; }
  if(a==="viewExp"){ expViewSheet(t.dataset.id); return; }
  if(a==="rejectExp"){ rejectSheet(t.dataset.id); return; }
  if(a==="doRejectExp"){ const reason=val("ex-reason"); if(!reason){ toast("반려 사유를 적어 주세요"); document.getElementById("ex-reason")?.focus(); return; }
    if(await write(()=>S.db.doc("expenses/"+t.dataset.id).update({status:"rejected", rejectReason:reason, reviewedBy:myName(), reviewedAt:FB?FB.m.serverTimestamp():new Date(), resultNotified:false}), "반려했어요")) closeSheet(); return; }
  if(a==="approveExp"){ const e=S.expenses.find(x=>x.id===t.dataset.id); if(!e) return; t.disabled=true;
    // 다른 운영자가 먼저 처리했으면 장부에 또 적지 않아요 (서버의 지금 상태를 확인하고 결의서·장부를 한 번에 저장)
    let done = false;
    const ok = await write(()=>{ done=false; return FB.m.runTransaction(FB.fs, async tx=>{
      const er=FB.m.doc(FB.fs,"expenses",e.id), snap=await tx.get(er); const now=snap.exists()?snap.data():null;
      if(!now || expStatus(now)!=="submitted"){ done=true; return; }
      const lr=FB.m.doc(FB.m.collection(FB.fs,"ledger"));
      tx.set(lr, {date:now.date, type:"out", cat:"지출결의", memo:(now.title||"").slice(0,80), amount:now.amount, who:now.payee||now.name||"", expId:e.id, by:S.user.uid, createdAt:FB.m.serverTimestamp()});
      tx.update(er, {status:"approved", rejectReason:"", reviewedBy:myName(), reviewedAt:FB.m.serverTimestamp(), ledgerId:lr.id, resultNotified:false}); }); });
    if(ok) toast(done ? "이미 처리된 결의서예요" : `승인했어요 · 장부에 지출 ${won(e.amount)}원을 적었어요`);
    if(!ok) t.disabled=false; return; }
  if(a==="unapproveExp"){ const e=S.expenses.find(x=>x.id===t.dataset.id); if(!e) return;
    if(t.dataset.confirm!=="1"){ t.dataset.confirm="1"; t.textContent="장부 기록도 지워요. 한 번 더"; t.classList.add("solid"); setTimeout(()=>{ if(document.contains(t)){ t.dataset.confirm=""; t.textContent="승인 취소"; t.classList.remove("solid"); } }, 3000); return; }
    let done = false;
    if(await write(()=>{ done=false; return FB.m.runTransaction(FB.fs, async tx=>{
      const er=FB.m.doc(FB.fs,"expenses",e.id), snap=await tx.get(er); const now=snap.exists()?snap.data():null;
      if(!now || expStatus(now)!=="approved"){ done=true; return; }
      if(now.ledgerId) tx.delete(FB.m.doc(FB.fs,"ledger",now.ledgerId));
      tx.update(er, {status:"submitted", ledgerId:"", reviewedBy:"", reviewedAt:FB.m.serverTimestamp()}); }); })) toast(done ? "이미 처리된 결의서예요" : "승인을 취소했어요");
    return; }
  if(a==="goLedgerOf"){ const [yy,mm]=(t.dataset.date||TODAY).split("-").map(Number); S.lgYM={y:yy,m:mm}; return; }
  if(a==="editSoldier"){ if(!can("care")) return; soldierSheet(t.dataset.id); return; }
  if(a==="soBranch"){ t.parentElement.querySelectorAll("button").forEach(b=>{ b.setAttribute("aria-pressed", String(b===t)); b.setAttribute("aria-checked", String(b===t)); }); syncSoldierCalc(); return; }
  if(a==="saveSoldier"){ const f=soldierForm(); if(!f.name){ toast("이름을 적어 주세요"); return; } if(!f.start){ toast("입대일을 골라 주세요"); return; }
    if(document.getElementById("so-own")?.checked && !f.end){ toast("전역일을 골라 주세요"); return; }
    if(f.end && f.end<=f.start){ toast("전역일이 입대일보다 빨라요"); return; }
    const id=t.dataset.id; t.disabled=true;
    const ok = await write(()=> id ? S.db.doc("soldiers/"+id).set(f) : S.db.collection("soldiers").doc().set(f), id?"고쳤어요":`${f.name}님을 추가했어요`);
    if(ok){ closeSheet(); if(!FB){ id ? Object.assign(S.soldiers.find(x=>x.id===id), f) : S.soldiers.push({id:"s"+Date.now(), ...f}); render(); } } else t.disabled=false; return; }
  if(a==="delSoldier"){ if(t.dataset.confirm!=="1"){ t.dataset.confirm="1"; t.textContent="정말 삭제할까요?"; t.classList.add("solid"); setTimeout(()=>{ if(document.contains(t)){ t.dataset.confirm=""; t.textContent="삭제"; t.classList.remove("solid"); } }, 3000); return; }
    if(await write(()=>S.db.doc("soldiers/"+t.dataset.id).delete(), "삭제했어요")){ closeSheet(); if(!FB){ S.soldiers=S.soldiers.filter(x=>x.id!==t.dataset.id); render(); } } return; }
  if(a==="goTodo"){ const go=()=>{ const el=document.querySelector(".pnl.todo"); if(el){ el.scrollIntoView({behavior:"smooth",block:"center"}); el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); } };
    if(route()==="portal") go(); else setTimeout(go,120); return; }
  if(a==="ptTab"){ S.ptTab=t.dataset.v; render(); return; }
  if(a==="psTab"){ S.psTab=t.dataset.v; render(); return; }
  if(a==="pcDay"){ S.pcSel=t.dataset.d; const dt=parse(t.dataset.d); if(dt.getMonth()+1!==S.pcYM.m) S.pcYM={y:dt.getFullYear(), m:dt.getMonth()+1}; render(); return; }
  if(a==="pcMonth"){ let {y,m}=S.pcYM; m+=+t.dataset.d; if(m<1){m=12;y--;} if(m>12){m=1;y++;} S.pcYM={y,m}; render(); return; }
  if(a==="pcToday"){ S.pcSel=TODAY; const dt=parse(TODAY); S.pcYM={y:dt.getFullYear(), m:dt.getMonth()+1}; render(); return; }
  if(a==="pOpenExp"){ setDept("finance"); S.expSel=t.dataset.id; watchExpFiles(S.expSel); location.hash="#expCheck"; return; }
  if(a==="deskDept"){ setDept(t.dataset.d); return; }
  if(a==="qScript"){ const nx=nextService(); if(nx) syncScript(nx.date); S.scriptTab="script"; location.hash="#script"; return; }
  if(a==="qLedger"){ location.hash="#ledger"; return; }
  if(a==="qReq" || a==="newReq"){ reqNewSheet(); return; }
  if(a==="pgGo"){ S[t.dataset.k]=+t.dataset.p; render(); document.querySelector(".dmain")?.scrollIntoView({block:"start"}); return; }
  if(a==="eReset"){ S.eF=null; S.ePage=1; render(); return; }
  if(a==="eCsv"){ const xs=eappRows(); downloadCsv(`지출결의_${TODAY}.csv`, [["문서번호","제목","지출처","참여자","금액","지출일","작성자","결재상태","결재자","상세내역"], ...xs.map(e=>[e._no, e.title, e.place, e.people, e.amount, e.date, e.name, ST_TXT[expStatus(e)], e.reviewedBy||e.checkedBy||"", e.detail||""])]); toast("엑셀(CSV) 파일을 받았어요"); return; }
  if(a==="newEvent"){ if(!canAddEvent()) return; if(t.classList.contains("bc-c") && e.target.closest(".bc-e")) return; eventSheet(null, t.dataset.date); return; }
  if(a==="viewEvent"){ eventView(t.dataset.id); return; }
  if(a==="editEvent"){ closeSheetQuiet(); eventSheet(t.dataset.id); return; }
  if(a==="evCat"){ t.parentElement.querySelectorAll("button").forEach(b=>{ b.setAttribute("aria-pressed", String(b===t)); b.setAttribute("aria-checked", String(b===t)); }); return; }
  if(a==="saveEvent"){ const f={ title:val("ev-title"), cat:document.querySelector('[data-act="evCat"][aria-pressed="true"]')?.dataset.v||"meet", date:val("ev-date"), end:val("ev-end"), time:val("ev-time"), place:val("ev-place"), memo:(document.getElementById("ev-memo")?.value||"").trim() };
    if(!f.title){ toast("제목을 적어 주세요"); return; } if(!f.date){ toast("날짜를 골라 주세요"); return; }
    if(f.end && f.end<f.date){ toast("끝나는 날이 시작보다 빨라요"); return; } if(f.end===f.date) f.end="";
    const id=t.dataset.id; t.disabled=true;
    const ok = await write(()=> id ? S.db.doc("events/"+id).update(f) : S.db.collection("events").doc().set({...f, by:S.user.uid, byName:myName(), createdAt:FB?FB.m.serverTimestamp():new Date()}), id?"일정을 고쳤어요":"일정을 등록했어요");
    if(ok){ closeSheet(); if(!FB){ id ? Object.assign(S.events.find(x=>x.id===id), f) : S.events.push({id:"ev"+Date.now(), ...f, by:S.user.uid, byName:myName()}); render(); } } else t.disabled=false; return; }
  if(a==="delEvent"){ if(t.dataset.confirm!=="1"){ t.dataset.confirm="1"; t.textContent="정말 삭제할까요?"; t.classList.add("solid"); setTimeout(()=>{ if(document.contains(t)){ t.dataset.confirm=""; t.textContent="삭제"; t.classList.remove("solid"); } }, 3000); return; }
    if(await write(()=>S.db.doc("events/"+t.dataset.id).delete(), "삭제했어요")){ closeSheet(); if(!FB){ S.events=S.events.filter(x=>x.id!==t.dataset.id); render(); } } return; }
  if(a==="calSel"){ S.calSel=t.dataset.d; const dt=parse(t.dataset.d); if(dt.getMonth()+1!==S.calYM.m) S.calYM={y:dt.getFullYear(), m:dt.getMonth()+1}; render(); return; }
  if(a==="eBox"){ (S.eF || (eappRows(), S.eF)).box=t.dataset.v; render(); return; }
  if(a==="eSt"){ (S.eF || (eappRows(), S.eF)).st=t.dataset.v; render(); return; }
  if(a==="calF"){ S.calF=t.dataset.v; render(); return; }
  if(a==="calMonth"){ let {y,m}=S.calYM; m+=+t.dataset.d; if(m<1){m=12;y--;} if(m>12){m=1;y++;} S.calYM={y,m}; render(); return; }
  if(a==="calToday"){ const dt=parse(TODAY); S.calYM={y:dt.getFullYear(), m:dt.getMonth()+1}; render(); return; }
  if(a==="qTop"){ window.scrollTo({top:0, behavior:"smooth"}); return; }
  if(a==="goMembers") location.hash="#members";
  if(a==="goRequests") location.hash="#requests";
  if(a==="reqTab"){ S.reqTab=t.dataset.v; render(); }
  if(a==="reqCat"){ S.reqCat=t.dataset.v; t.parentElement.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed", String(b===t))); return; }
  if(a==="reqSt"){ t.parentElement.querySelectorAll("button").forEach(b=>{ b.setAttribute("aria-pressed", String(b===t)); b.setAttribute("aria-checked", String(b===t)); }); return; }
  if(a==="openReq") reqSheet(t.dataset.id);
  if(a==="sendReq"){ const text=document.getElementById("rq-text")?.value.trim(); if(!text){ toast("내용을 적어 주세요"); return; }
    const ref = S.db.collection("requests").doc(); t.disabled=true;
    const body = { uid:S.user.uid, name:myName(), email:S.user.email||"", cat:S.reqCat, where:val("rq-where"), text, status:"open", reply:"", notified:false, createdAt:FB.m.serverTimestamp() };
    if(await write(()=>ref.set(body), "보냈어요. 고마워요!")){ document.getElementById("rq-text").value=""; document.getElementById("rq-where").value=""; if(t.closest(".sheet")) closeSheet(); }
    t.disabled=false; }
  if(a==="saveReq"){ const st=document.querySelector('[data-act="reqSt"][aria-pressed="true"]')?.dataset.v||"open";
    if(await write(()=>S.db.doc("requests/"+t.dataset.id).update({status:st, reply:val("rq-reply"), updatedAt:FB.m.serverTimestamp()}), "저장했어요")) closeSheet(); }
  if(a==="editMember") memberSheet(t.dataset.id);

  if(a==="rejectMember"){ const m=S.members.find(x=>x.id===t.dataset.id); const label = m?.status==="pending"?"거절":"내보내기";
    if(t.dataset.confirm!=="1"){ t.dataset.confirm="1"; t.textContent = m?.status==="pending"?"거절할까요?":"정말 내보낼까요?"; t.classList.add("solid");
      setTimeout(()=>{ if(document.contains(t)){ t.dataset.confirm=""; t.textContent=label; t.classList.remove("solid"); } }, 3000); return; }
    if(await write(()=>S.db.doc("members/"+t.dataset.id).update({status:"rejected", role:"member", depts:[], view:[]}), "처리했어요")) closeSheet(); }
  if(a==="deleteMember") await write(()=>S.db.doc("members/"+t.dataset.id).delete(), "기록을 지웠어요. 다시 로그인하면 새로 신청돼요");
  if(a==="mAdmin"||a==="mLevel"){ t.parentElement.querySelectorAll("button").forEach(b=>{ b.setAttribute("aria-pressed", String(b===t)); b.setAttribute("aria-checked", String(b===t)); }); syncDeptPick(); return; }
  if(a==="saveMember"){ const name=val("m-name"); if(!name){ toast("이름을 적어 주세요"); return; }
    const patch={name};
    if(document.querySelector('[data-act="mAdmin"]')){ const ac=readAccess();
      patch.role = ac.admin ? "admin" : ac.edit.length ? "operator" : "member";
      patch.depts = ac.admin ? [] : ac.edit; patch.view = ac.admin ? [] : ac.view; }
    if(t.dataset.approve) patch.status="approved";
    if(await write(()=>S.db.doc("members/"+t.dataset.id).update(patch), t.dataset.approve?`${name}님을 승인했어요`:"저장했어요")) closeSheet(); }
  if(a==="savePendName"){ const name=val("pend-name"); if(!name){ toast("이름을 적어 주세요"); return; }
    try{ await FB.m.updateDoc(FB.m.doc(FB.fs,"members",S.user.uid), {name}); toast("이름을 저장했어요"); }catch{ toast("저장하지 못했어요. 잠시 후 다시 시도해 주세요"); } }
  if(a==="pushOff"){ t.disabled=true; await pushOff(); closeSheet(); render(); }
  if(a==="importSheet") importSheet();
  if(a==="assign"){ t.disabled=true; await assign(t.dataset.name, t.dataset.date); }
  if(a==="editWeek") weekSheet(t.dataset.date);
  if(a==="saveWeek"){
    const date=t.dataset.date; const k=val("w-kind"); const ev = k==="__other"?val("w-other"):k;
    if(k==="__other"&&!ev){ toast("행사 이름을 적어 주세요"); return; }
    if(!ev && val("w-mc") && val("w-mc")===val("w-prayer") && t.dataset.confirm!=="1"){ t.dataset.confirm="1"; t.textContent="같은 사람이에요. 그대로 저장"; toast("사회와 대표기도가 같은 사람이에요"); setTimeout(()=>{ if(document.contains(t) && !t.disabled){ t.dataset.confirm=""; t.textContent="저장"; } }, 4000); return; }
    const base = weekAt(date);
    const body = ev ? opsOf(base, {event:ev, mc:"", prayer:""}) : opsOf(base, {event:"", mc:val("w-mc"), prayer:val("w-prayer"), hymn:val("w-hymn")});
    t.disabled=true;
    if(await write(()=>S.db.doc("weeks/"+date).set(body), "저장했어요")){
      if(S.script.date===date) syncScript(date); closeSheet();
      await applyPriorities(S.people, [...S.weeks.filter(w=>w.date!==date), body]);
    } else t.disabled=false;
  }
  if(a==="cancelConfirm"){ const f=document.querySelector(".sheet-f"); f.innerHTML=f.dataset.orig; return; }
  if((a==="delWeek"||a==="delPerson"||a==="delBirth"||a==="delReq"||a==="delLedger") && t.dataset.confirm!=="1"){
    const f=t.closest(".sheet-f"); f.dataset.orig=f.innerHTML;
    const what = a==="delWeek" ? ["배정을 지울까요?","사회·대표기도·찬송이 비워져요. 본문은 그대로예요."] : a==="delBirth" ? ["이 생일을 삭제할까요?","되돌릴 수 없어요."] : a==="delReq" ? ["이 요청을 지울까요?","되돌릴 수 없어요."] : a==="delLedger" ? ["이 줄을 장부에서 지울까요?","되돌릴 수 없어요. 잔액이 다시 계산돼요."] : ["이 사람을 명단에서 삭제할까요?","되돌릴 수 없어요. 순위는 자동으로 다시 정리돼요."];
    f.innerHTML = `<div class="confirm"><strong>${what[0]}</strong><span>${what[1]}</span></div><button class="btn" type="button" data-act="cancelConfirm">취소</button><button class="btn danger solid" type="button" data-act="${a}" data-confirm="1" ${a==="delWeek"?`data-date="${t.dataset.date}"`:`data-id="${t.dataset.id}"`}>${a==="delWeek"||a==="delReq"?"지우기":"삭제"}</button>`;
    f.querySelector('[data-confirm="1"]').focus(); return;
  }
  if(a==="delWeek"){
    const dd=t.dataset.date;
    if(await write(()=>S.db.doc("weeks/"+dd).delete(),"배정을 지웠어요")){ closeSheet(); await applyPriorities(S.people, S.weeks.filter(w=>w.date!==dd)); }
  }
  if(a==="editPerson") personSheet(t.dataset.id||null);
  if(a==="rankUp") moveRank(t.dataset.id,-1);
  if(a==="rankClear") clearRank(t.dataset.id);
  if(a==="rankFill") applyPriorities(S.people, S.weeks);
  if(a==="savePerson"){
    const name=val("p-name"); if(!name){ toast("이름을 적어 주세요"); return; }
    const id=t.dataset.id; if(S.people.some(p=>p.name===name && p.id!==id)){ toast("같은 이름이 이미 있어요"); return; }
    const st=document.querySelector('input[name="p-st"]:checked')?.value||"ok";
    const prev = (id && S.people.find(x=>x.id===id)) || {}; const prevRank = prev.priority||0;
    const pri = +val("p-pri")||0; const changed = pri!==prevRank;
    const body={name, last:val("p-last"), note:val("p-note"), priority:pri, hold:st==="hold", excluded:st==="excluded",
      pinned: changed ? pri>0 : !!prev.pinned, rankSkip: changed ? false : !!prev.rankSkip, heldRank: prev.heldRank||0, heldFor: prev.heldFor||""};
    const ref = id ? S.db.doc("people/"+id) : S.db.collection("people").doc();
    t.disabled=true;
    if(await write(()=>ref.set(body),"저장했어요")){
      closeSheet();
      const next = id ? S.people.map(x=>x.id===id?{...x,...body}:x) : [...S.people,{id:ref.id,...body}];
      await applyPriorities(next, S.weeks, changed && pri>0 ? ref.id : null, changed && pri>0 ? pri : null);
    } else t.disabled=false;
  }
  if(a==="delLedger"){ if(await write(()=>S.db.doc("ledger/"+t.dataset.id).delete(),"지웠어요")) closeSheet(); }
  if(a==="delReq"){ if(await write(()=>S.db.doc("requests/"+t.dataset.id).delete(),"지웠어요")) closeSheet(); }
  if(a==="delBirth"){ if(await write(()=>S.db.doc("birthdays/"+t.dataset.id).delete(),"삭제했어요")) closeSheet(); }
  if(a==="editBirth") birthSheet(t.dataset.id||null);
  if(a==="saveBirth"){ const name=val("b-name"); if(!name){ toast("이름을 적어 주세요"); return; }
    const body={name, role:val("b-role"), month:+val("b-month"), day:+val("b-day")};
    const ref = t.dataset.id ? S.db.doc("birthdays/"+t.dataset.id) : S.db.collection("birthdays").doc();
    t.disabled=true; if(await write(()=>ref.set(body),"저장했어요")) closeSheet(); else t.disabled=false; }
  if(a==="copyMonth") copy(monthText(+t.dataset.m));
  if(a==="copyWeekBd"){ const xs=births().filter(b=>b.dd<=7).sort((a,b)=>a.dd-b.dd); if(!xs.length){ toast("앞으로 7일 안에 생일이 없어요"); return; } copy(`🎂 이번 주 러너스 생일 (${xs.length}명)\n`+xs.map(b=>`${pad(b.month)}.${pad(b.day)} ${honor(b)}`).join("\n")); return; }
  if(a==="copyToday"){ const td=births().filter(b=>b.dd===0); copy(`🎉 오늘은 ${td.map(honor).join(", ")} 생일이에요! 다 같이 축하해 주세요 🎂`); }
  if(a==="jumpMonth"){ const el=document.getElementById("m-"+t.dataset.m); if(el){ const bar=document.querySelector(".month-bar"); const y=el.getBoundingClientRect().top+scrollY-(bar?bar.offsetHeight+70:80); scrollTo({top:y, behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"}); }
    t.parentElement.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed", String(b===t))); return; }
  if(a==="ldMove"){ S.ldSun = addDays(S.ldSun, +t.dataset.v); render(); return; }
  if(a==="openPost"){ S.postSel=t.dataset.id; watchComments(S.postSel); location.hash="#post"; return; }
  if(a==="newPost"){ postSheet(null); return; }
  if(a==="editPost"){ postSheet(t.dataset.id); return; }
  if(a==="savePost"){ const title=val("po-title"), body=document.getElementById("po-body").value.trim(); if(!title){ toast("제목을 적어 주세요"); return; }
    const id=t.dataset.id; t.disabled=true;
    const ok = id ? await write(()=>S.db.doc("posts/"+id).update({title, body, updatedAt:FB.m.serverTimestamp()}), "고쳤어요")
      : await write(async()=>{ const ref=S.db.collection("posts").doc(); await ref.set({uid:S.user.uid, name:myName(), title, body, pinned:false, commentCount:0, createdAt:FB.m.serverTimestamp()}); S.postSel=ref.id; }, "글을 올렸어요");
    if(ok){ closeSheet(); if(!id){ watchComments(S.postSel); location.hash="#post"; } else render(); } else t.disabled=false; return; }
  if(a==="pinPost"){ const p=S.posts.find(x=>x.id===t.dataset.id); await write(()=>S.db.doc("posts/"+p.id).update({pinned:!p.pinned}), p.pinned?"공지를 해제했어요":"공지로 올렸어요"); return; }
  if(a==="delPost"){ if(t.dataset.confirm!=="1"){ t.dataset.confirm="1"; t.textContent="정말 지울까요?"; t.classList.add("solid"); setTimeout(()=>{ if(document.contains(t)){ t.dataset.confirm=""; t.textContent="지우기"; t.classList.remove("solid"); } },3000); return; }
    if(await write(()=>S.db.doc("posts/"+t.dataset.id).delete(), "글을 지웠어요")){ watchComments(null); location.hash="#board"; } return; }
  if(a==="addCmt"){ const el=document.getElementById("cmt-new"); const text=(el?.value||"").trim(); if(!text){ el?.focus(); return; } const pid=S.postSel; t.disabled=true;
    const ok = await write(async()=>{ await FB.m.addDoc(FB.m.collection(FB.fs,"posts",pid,"comments"), {uid:S.user.uid, name:myName(), text, createdAt:FB.m.serverTimestamp()}); await FB.m.updateDoc(FB.m.doc(FB.fs,"posts",pid), {commentCount:FB.m.increment(1)}).catch(()=>{}); });
    t.disabled=false; if(ok){ const e2=document.getElementById("cmt-new"); if(e2){ e2.value=""; grow(e2); } } return; }
  if(a==="delCmt"){ const pid=S.postSel; if(await write(async()=>{ await FB.m.deleteDoc(FB.m.doc(FB.fs,"posts",pid,"comments",t.dataset.id)); await FB.m.updateDoc(FB.m.doc(FB.fs,"posts",pid), {commentCount:FB.m.increment(-1)}).catch(()=>{}); }, "댓글을 지웠어요")) {} return; }
  if(a==="openTeam"){ S.teamSel=t.dataset.id; location.hash="#team"; return; }
  if(a==="att"){ const m=t.dataset.m, v=t.dataset.v; const cur=(tw(S.ldSun,S.teamSel).att||{})[m]; const nv = cur===v ? "" : v;
    const key=twKey(S.ldSun,S.teamSel); S.tweeks[key] = {...(S.tweeks[key]||{}), att:{...((S.tweeks[key]||{}).att||{}), [m]:nv}}; render();
    try{ await S.db.doc("teamWeeks/"+key).merge({date:S.ldSun, team:S.teamSel, att:{[m]:nv}, updatedBy:myName(), updatedAt:FB?FB.m.serverTimestamp():new Date()}); try{ navigator.vibrate?.(6); }catch{} }
    catch{ toast("저장하지 못했어요. 리더단 운영자만 기록할 수 있어요"); } return; }
  if(a==="editTeam"){ teamSheet(t.dataset.id); return; }
  if(a==="memberMenu"){ memberMenu(t.dataset.m); return; }
  if(a==="moveTo"){ const m=t.dataset.m, to=t.dataset.to;
    if(await write(()=>moveMember(m, S.teamSel, to), `${m}님을 ${teamOf(to).name}으로 옮겼어요`)){ closeSheet(); render(); } return; }
  if(a==="setRole"){ const m=t.dataset.m, r=t.dataset.r; const d=teamDoc(S.teamSel); d[r] = d[r]===m ? "" : m; if(r==="leader"&&d.mentor===m&&d.leader===m) d.mentor=""; if(r==="mentor"&&d.leader===m&&d.mentor===m) d.leader="";
    if(await write(()=>putTeam(S.teamSel, d), d[r]===m?`${m}님을 ${r==="leader"?"리더":"멘토"}로 정했어요`:"역할을 해제했어요")){ closeSheet(); render(); } return; }
  if(a==="removeMember"){ const m=t.dataset.m;
    if(t.dataset.confirm!=="1"){ t.dataset.confirm="1"; t.textContent=`정말 ${m}님을 뺄까요?`; t.classList.add("solid"); setTimeout(()=>{ if(document.contains(t)){ t.dataset.confirm=""; t.textContent=`${teamOf(S.teamSel).name}에서 빼기`; t.classList.remove("solid"); } }, 3000); return; }
    if(await write(()=>putTeam(S.teamSel, without(teamDoc(S.teamSel), m)), `${m}님을 팀에서 뺐어요`)){ closeSheet(); render(); } return; }
  if(a==="addMember"){ const inp=document.getElementById("tm-new"); const m=(inp?.value||"").trim(); if(!m){ inp?.focus(); return; }
    const id=S.teamSel; if(teamMembers(id).includes(m)){ toast("이미 이 팀에 있어요"); return; }
    const other=teamWhere(m);
    if(other && t.dataset.confirm!==other.id){ t.dataset.confirm=other.id; t.textContent=`${other.name}에서 옮겨오기`; toast(`${m}님은 지금 ${other.name}이에요. 한 번 더 누르면 옮겨와요`); return; }
    const ok = other ? await write(()=>moveMember(m, other.id, id), `${m}님을 ${other.name}에서 옮겨왔어요`)
                     : await write(()=>putTeam(id, {...teamDoc(id), members:[...teamMembers(id), m]}), `${m}님을 추가했어요`);
    if(ok){ render(); document.getElementById("tm-new")?.focus(); } return; }
  if(a==="saveTeam"){ const id=t.dataset.id; const names=[...new Set(document.getElementById("tm-names").value.split("\n").map(x=>x.trim()).filter(Boolean))].slice(0,40);
    const leader=val("tm-leader"), mentor=val("tm-mentor"); if(await write(()=>putTeam(id, {name:teamOf(id).name, members:names, leader, mentor}), "팀원을 저장했어요")){ closeSheet(); render(); } return; }
  if(a==="copyTeamPrayers"){ const txt=teamPrayersText(t.dataset.id); if(!txt){ toast("이 주에 적힌 기도제목이 없어요"); return; } copy(txt); return; }
  if(a==="copyPrayers"){ const txt=prayersText(); if(!txt){ toast("이번 주에 적힌 기도제목이 없어요"); return; } copy(txt); return; }
  if(a==="histTeam"){ S.histTeam=t.dataset.v; render(); return; }
  if(a==="histCsv"){ const N=8, end=sundayOn(TODAY); const dates=Array.from({length:N},(_,i)=>addDays(end,-7*(N-1-i))); const q=v=>`"${String(v??"").replace(/"/g,'""')}"`;
    const L={o:"참석",on:"온라인",x:"결석"}; const lines=[["팀","이름",...dates].map(q).join(",")];
    for(const tt of (S.histTeam==="all"?TEAMS:[teamOf(S.histTeam)])) for(const m of teamMembers(tt.id)) lines.push([tt.name, m, ...dates.map(d=>L[(tw(d,tt.id).att||{})[m]]||"")].map(q).join(","));
    const blob=new Blob(["\ufeff"+lines.join("\r\n")],{type:"text/csv;charset=utf-8"}); const el=document.createElement("a"); el.href=URL.createObjectURL(blob); el.download=`러너스_출석부_${end}.csv`; document.body.append(el); el.click(); setTimeout(()=>{URL.revokeObjectURL(el.href); el.remove();},1000); toast("엑셀 파일(csv)을 받았어요"); return; }
  if(a==="lgMove"){ let {y,m}=S.lgYM; m+=+t.dataset.v; if(m<1){m=12;y--;} if(m>12){m=1;y++;} S.lgYM={y,m}; render(); return; }
  if(a==="lgType"){ S.lgType=t.dataset.v; render(); return; }
  if(a==="lgNew"){ S.lgNew=t.dataset.v; const keep={date:val("lg-date"),cat:val("lg-cat"),memo:val("lg-memo"),amt:val("lg-amt"),who:val("lg-who")}; render();
    document.querySelector(".lg-entry")?.setAttribute("open",""); for(const [k,v] of Object.entries(keep)){ const el=document.getElementById("lg-"+k); if(el&&v) el.value=v; } return; }
  if(a==="lgAdd"){ const amount=parseWon(val("lg-amt")); const date=val("lg-date");
    if(!date){ toast("날짜를 골라 주세요"); return; } if(!amount){ toast("금액을 적어 주세요"); document.getElementById("lg-amt")?.focus(); return; }
    const body={date, type:S.lgNew, cat:val("lg-cat")||(S.lgNew==="in"?"기타 수입":"기타 지출"), memo:val("lg-memo"), amount, who:val("lg-who"), by:S.user.uid, createdAt:FB?FB.m.serverTimestamp():new Date()};
    t.disabled=true;
    if(await write(()=>S.db.collection("ledger").doc().set(body), `${body.type==="in"?"수입":"지출"} ${won(amount)}원을 적었어요`)){
      const [yy,mm]=date.split("-").map(Number); S.lgYM={y:yy,m:mm}; ["lg-memo","lg-amt"].forEach(i=>{ const el=document.getElementById(i); if(el) el.value=""; }); document.getElementById("lg-memo")?.focus(); }
    t.disabled=false; return; }
  if(a==="lgEdit"){ ledgerSheet(t.dataset.id); return; }
  if(a==="saveLedger"){ const amount=parseWon(val("le-amt")); const date=val("le-date"); if(!date||!amount){ toast("날짜와 금액을 확인해 주세요"); return; }
    const type=document.querySelector('input[name="le-type"]:checked')?.value||"out";
    if(await write(()=>S.db.doc("ledger/"+t.dataset.id).update({date, type, amount, cat:val("le-cat"), memo:val("le-memo"), who:val("le-who")}), "고쳤어요")) closeSheet(); return; }
  if(a==="lgCsv"){ ledgerCsv(); return; }
  if(a==="sumYear"){ S.sumYear=+t.dataset.v; render(); return; }
  if(a==="sumMonth"){ S.lgYM={y:S.sumYear, m:+t.dataset.m}; location.hash="#ledger"; return; }
  if(a==="calMove"){ let {y,m}=S.calYM; m+=+t.dataset.v; if(m<1){m=12;y--;} if(m>12){m=1;y++;} S.calYM={y,m}; render(); return; }
  if(a==="calToday"){ S.calYM=null; render(); return; }
  if(a==="calDay"){ const rows=[...document.querySelectorAll(`.row.bday[data-bkey="${t.dataset.key}"]`)]; if(!rows.length) return;
    rows[0].scrollIntoView({block:"center", behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"});
    rows.forEach(r=>{ r.classList.remove("flash"); void r.offsetWidth; r.classList.add("flash"); }); return; }
  if(a==="clearBirthQ"){ S.birthQ=""; render(); }
  if(a==="delPerson"){
    const did=t.dataset.id;
    if(await write(()=>S.db.doc("people/"+did).delete(),"삭제했어요")){ closeSheet(); await applyPriorities(S.people.filter(x=>x.id!==did), S.weeks); }
  }
  if(a==="copyScript") copy(scriptText(t.dataset.v!=="read"));
  if(a==="saveLines"){ const sc=S.script; if(!sc.date) return;
    await write(()=>S.db.doc("weeks/"+sc.date).set(opsOf(weekAt(sc.date), {mukdo:sc.mukdo, offering:sc.offering})),"묵도·헌금기도를 저장했어요"); }
  if(a==="copyTopics") copy(document.getElementById("t-topics")?.value || S.topics || DEFAULT_TOPICS);
  if(a==="saveTopics"){ const v=document.getElementById("t-topics").value; if(await write(()=>S.db.doc("config/topics").set({text:v}),"기도제목을 저장했어요")) closeSheet(); }
  if(a==="login") login();
  if(a==="signup"){ signupSheet(); return; }
  if(a==="loginSet"){ loginSheet(); return; }
  if(["idLogin","doSignup","doLinkId","doChangePw","resetPw"].includes(a)){ idAction(a, t); return; }
  if(a==="copyTemp"){ copy(document.getElementById("m-temp")?.dataset.copy||""); return; }
  if(a==="privacy"){ privacySheet(); return; }
  if(a==="leave"){ leaveSheet(); return; }
  if(a==="doLeave"){ if(val("leave-ok")!=="탈퇴"){ toast("'탈퇴'라고 적어 주세요"); document.getElementById("leave-ok")?.focus(); return; }
    if(!FB){ toast("아직 연결 중이에요"); return; }
    t.disabled=true; t.textContent="지우는 중…";
    try{
      const fnM = await import(SDK+"firebase-functions.js");
      await fnM.httpsCallable(fnM.getFunctions(FB.app, "asia-northeast3"), "deleteAccount")();
      closeSheet(); try{ localStorage.clear(); }catch{} await AUTH.signOut().catch(()=>{}); location.hash=""; toast("탈퇴했어요. 그동안 함께해 주셔서 고마워요");
    }catch(err){ t.disabled=false; t.textContent="탈퇴하기"; toast(err?.message?.includes("최고 관리자")?"최고 관리자 계정은 탈퇴할 수 없어요":"탈퇴하지 못했어요. 잠시 후 다시 시도해 주세요"); }
    return; }
  if(a==="reload"){ location.reload(); return; }
  if(a==="agMore"){ const body=t.closest(".ag").querySelector(".ag-body"); body.hidden=!body.hidden; t.setAttribute("aria-expanded", String(!body.hidden)); return; }
  if(a==="logout"){ await AUTH.signOut(); location.hash="#dash"; toast("로그아웃했어요"); }
  if(a==="install"){
    if(S.installEvt){ const ev=S.installEvt; S.installEvt=null; ev.prompt(); try{ const r=await ev.userChoice; if(r.outcome==="accepted") toast("설치하고 있어요. 바탕화면을 확인해 주세요"); }catch{} render(); }
    else installGuide(); }
});
document.addEventListener("change", async e => {
  if(e.target.id==="so-own"){ const w=document.getElementById("so-end-wrap"); if(w) w.hidden=!e.target.checked; if(e.target.checked && !val("so-end")){ const f=soldierForm(); if(f.start){ const el=document.getElementById("so-end"); el.value=dischargeOf({...f,end:""}); } } syncSoldierCalc(); return; }
  if(e.target.dataset?.ef){ S.eF[e.target.dataset.ef]=e.target.value; S.ePage=1; render(); return; }
  if(e.target.dataset?.rb){ S.rbSt=e.target.value; S.rbPage=1; render(); return; }
  if(e.target.id==="s-date"){ syncScript(e.target.value); render(); return; }
  if(e.target.id==="ex-file" && e.target.files.length){ const fs=[...e.target.files]; e.target.value="";
    for(const f of fs){ if(S.expDraft.files.length>=EXP_MAX){ toast(`영수증은 ${EXP_MAX}장까지 붙일 수 있어요`); break; }
      try{ S.expDraft.files.push({data: await shrinkReceipt(f)}); }catch{ toast("이 사진은 쓸 수 없어요"); } }
    const th=document.getElementById("ex-thumbs"); if(th) th.innerHTML=expThumbs(); return; }
  if(e.target.id==="prof-file" && e.target.files[0]){ try{ S.profDraft.photo = await shrinkImage(e.target.files[0]); S.profDraft.kind="photo"; refreshProfilePreview(); }catch{ toast("이 사진은 쓸 수 없어요. 다른 사진을 골라 주세요"); } e.target.value=""; return; }
  if(e.target.id!=="imp-file" || !e.target.files[0]) return;
  try{
    const data = JSON.parse(await e.target.files[0].text());
    if(!["people","weeks","birthdays","teams"].some(k=>Array.isArray(data[k])) && typeof data.topics!=="string") throw new Error("bad");
    await IMPORT(data); closeSheet();
    toast("가져왔어요: " + [data.people&&`사람 ${data.people.length}명`, data.weeks&&`주일 ${data.weeks.length}주`, data.birthdays&&`생일 ${data.birthdays.length}명`, data.teams&&`리더단 ${data.teams.length}팀`, data.topics&&"기도제목"].filter(Boolean).join(", "));
  }catch(err){ toast(err?.message==="bad"?"이 파일은 러너스 데이터 파일이 아니에요":"가져오지 못했어요. 운영자로 로그인했는지 확인해 주세요"); }
  e.target.value="";
});
document.addEventListener("input", e => {
  if(e.target.tagName==="TEXTAREA") grow(e.target);
  const id=e.target.id;
  if(id.startsWith("ex-") && EXP_KEEP.includes(id.slice(3))) setTimeout(keepExp, 0);
  if(id==="so-start"||id==="so-end"){ syncSoldierCalc(); return; }
  if(id==="ef-q"){ clearTimeout(S._qt); S._qt=setTimeout(()=>{ S.eF.q=e.target.value; S.ePage=1; render(); }, 250); return; }
  if(id==="n-q"){ clearTimeout(S._qt); S._qt=setTimeout(()=>{ S.nQ=e.target.value; S.nPage=1; render(); }, 250); return; }
  if(id==="ex-amt"){ const el=e.target; const n0=parseWon(el.value); const f=n0?won(n0):""; if(el.value!==f){ el.value=f; el.setSelectionRange?.(f.length,f.length); } }
  if(id==="ex-amt"||id==="ex-detail"){ const n=parseWon(document.getElementById("ex-amt")?.value||""); const ko=document.getElementById("ex-ko"); if(ko && id==="ex-amt") ko.textContent = n ? wonLine(n) : "";
    const sm=document.getElementById("ex-sum"); if(sm) sm.innerHTML = detailSum(document.getElementById("ex-detail")?.value, n); return; }
  if(id==="pref-all"){ document.getElementById("alert-list")?.classList.toggle("dim", !e.target.checked); return; }
  if(e.target.matches?.("[data-group-switch]")){ const box=e.target.closest(".ag"); box.querySelectorAll("[data-pref]").forEach(x=>{ x.checked=e.target.checked; const cfg=x.closest(".alert")?.querySelector(".alert-cfg"); if(cfg) cfg.hidden=!x.checked; }); syncAlertGroup(box); return; }
  if(e.target.matches?.("[data-pref]")){ const cfg=e.target.closest(".alert")?.querySelector(".alert-cfg"); if(cfg) cfg.hidden=!e.target.checked; syncAlertGroup(e.target.closest(".ag")); return; }
  if(e.target.name==="m-role"){ syncDeptPick(); return; }
  if(id==="my-pray"){ saveMyPray(e.target); return; }
  if(e.target.dataset?.pray || e.target.dataset?.prayTeam || e.target.dataset?.why){ savePray(e.target); return; }
  if(id==="lgq"){ S.lgQ=e.target.value; render(); return; }
  if(id==="lg-amt"||id==="le-amt"){ const n=parseWon(e.target.value); e.target.value = n ? won(n) : ""; return; }
  if(id==="prof-bio" && S.profDraft){ S.profDraft.bio=e.target.value; refreshProfilePreview(); return; }
  if(id==="bq"){ S.birthQ=e.target.value; render(); return; }
  if(id==="pq"){ S.peopleQ=e.target.value; render(); return; }
  if(id==="w-kind"){ const k=e.target.value; document.getElementById("w-other-wrap").hidden = k!=="__other"; document.getElementById("w-roles").hidden = !!k; return; }
  const map={"s-prayer":"prayer","s-honor":"honor","s-book":"book","s-ch":"ch","s-v1":"v1","s-v2":"v2","s-hymn":"hymn","s-mukdo":"mukdo","s-offering":"offering"};
  if(map[id]) S.script[map[id]]=e.target.value;
  if(id==="s-prayer"){ const r=roleOf(e.target.value), h=ROLE_HONOR[r]; const src=document.getElementById("honor-src");
    if(h){ S.script.honor=h; const sel=document.getElementById("s-honor"); if(sel) sel.value=h; }
    if(src) src.textContent = r ? `챙김부 명단: ${r}` : ""; }
});
document.addEventListener("keydown", e => {
  if(e.key==="Enter" && e.target.matches?.("form[data-enter] input") && !e.isComposing){ e.preventDefault(); const f=[...e.target.form.querySelectorAll("input:not([hidden])")], n=f[f.indexOf(e.target)+1];
    if(n && !n.value) n.focus(); else idAction(e.target.form.dataset.enter, null); return; }
  if(e.key==="Enter" && e.target.id==="tm-new" && !e.isComposing){ e.preventDefault(); document.querySelector('[data-act="addMember"]')?.click(); return; }
  if(e.key==="Enter" && (e.target.id==="lg-amt"||e.target.id==="lg-memo") && !e.isComposing){ e.preventDefault(); document.querySelector('[data-act="lgAdd"]')?.click(); return; }
  if((e.key==="Enter"||e.key===" ") && e.target.matches?.('tr[data-act]')){ e.preventDefault(); e.target.click(); return; } if(e.key==="Escape"){ if(sheetOpen) closeSheet(); else closeDrawer(); } });

/* ---------- 시작 ---------- */
async function login(){
  if(!FB) return;
  const { GoogleAuthProvider, signInWithPopup, signInWithRedirect } = FB.a;
  const provider = new GoogleAuthProvider(); provider.setCustomParameters({prompt:"select_account"});
  try{ await signInWithPopup(FB.auth, provider); }
  catch(e){
    if(["auth/popup-blocked","auth/operation-not-supported-in-this-environment","auth/cancelled-popup-request"].includes(e?.code)){
      try{ await signInWithRedirect(FB.auth, provider); }catch{ toast("로그인하지 못했어요. Safari나 Chrome에서 다시 시도해 주세요"); }
    } else if(e?.code==="auth/unauthorized-domain") toast("이 주소가 Firebase 승인된 도메인에 없어요");
    else if(e?.code!=="auth/popup-closed-by-user") toast("로그인하지 못했어요. 잠시 후 다시 시도해 주세요");
  }
}
window.addEventListener("beforeinstallprompt", e=>{ e.preventDefault(); S.installEvt=e; if(route()==="more") render(); });
window.addEventListener("appinstalled", ()=>{ S.installEvt=null; toast("러너스 앱을 설치했어요"); if(route()==="more") render(); });
if("serviceWorker" in navigator){
  // 새 버전이 설치되면 한 번 자동으로 새로고침 (처음 설치 때는 제외)
  const hadSW = !!navigator.serviceWorker.controller; let reloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", ()=>{ if(hadSW && !reloaded && !sheetOpen){ reloaded = true; location.reload(); } });
  navigator.serviceWorker.register("sw.js", {updateViaCache:"none"}).then(reg=>{
    reg.update().catch(()=>{});
    document.addEventListener("visibilitychange", ()=>{ if(document.visibilityState==="visible") reg.update().catch(()=>{}); });
  }).catch(()=>{});
}

async function loadSermons(){
  try{ const r = await fetch("data/sermons.json", {cache:"no-cache"}); if(r.ok) S.sermons = await r.json(); }catch{}
  S.got.s = true; render();
}
async function startFirebase(){
  if(!firebaseConfig || !firebaseConfig.apiKey){ S.mode="setup"; render(); return; }
  const [appM, authM, fsM] = await Promise.all([import(SDK+"firebase-app.js"), import(SDK+"firebase-auth.js"), import(SDK+"firebase-firestore.js")]);
  const app = appM.initializeApp(firebaseConfig);
  let fs;
  try{ fs = fsM.initializeFirestore(app, {localCache: fsM.persistentLocalCache({tabManager: fsM.persistentMultipleTabManager()})}); }
  catch{ fs = fsM.getFirestore(app); }
  const auth = authM.getAuth(app);
  FB = {app, fs, auth, m:fsM, a:authM};
  S.fbReady = true; S.mode="live"; render();
  const { doc, collection, setDoc, updateDoc, deleteDoc, onSnapshot, getDoc, writeBatch } = fsM;
  S.db = {
    doc(path){ const r=doc(fs, ...path.split("/")); return { id:r.id, set:d=>setDoc(r,d), merge:d=>setDoc(r,d,{merge:true}), update:d=>updateDoc(r,d), delete:()=>deleteDoc(r) }; },
    collection(name){ return { doc(){ const r=doc(collection(fs,name)); return { id:r.id, set:d=>setDoc(r,d) }; } }; }
  };
  AUTH = { signOut: ()=>authM.signOut(auth) };
  IMPORT = async (data) => {
    const ops = [
      ...(data.people||[]).map(p=>{ const {id,...rest}=p; return [doc(fs,"people",id), rest]; }),
      ...(data.weeks||[]).map(w=>[doc(fs,"weeks",w.date), w]),
      ...(data.birthdays||[]).map(b=>{ const {id,...rest}=b; return [doc(fs,"birthdays",id), rest]; }),
      ...(data.teams||[]).map(t=>{ const {id,...rest}=t; return [doc(fs,"teams",id), rest]; }),
    ];
    if(data.topics) ops.push([doc(fs,"config","topics"), {text:data.topics}]);
    // 주일 배정은 합쳐 쓰기 (파일에 없는 칸은 그대로 둠)
    for(let i=0;i<ops.length;i+=400){ const b = writeBatch(fs); ops.slice(i,i+400).forEach(([r,d])=>r.parent.id==="weeks" ? b.set(r,d,{merge:true}) : b.set(r,d)); await b.commit(); }
  };
  let unsubs = [], memberUnsub = null, slow = null, started = false;
  const stopData = () => { unsubs.forEach(f=>f()); unsubs=[]; clearTimeout(slow); started=false; myWeekUnsub?.(); myWeekUnsub=null; S.myWeekKey=""; postUnsub?.(); postUnsub=null; expUnsub?.(); expUnsub=null; S.expenses=[]; S.got.e=false; S.expFiles=[]; S.soldiers=[]; S.got.a=false; S.events=[]; S.got.v=false;
    S.people=[]; S.weeks=[]; S.members=[]; S.births=[]; S.requests=[]; S.posts=[]; S.got.o=false; S.profiles={}; S.profByName={}; S.ledger=[]; S.got.l=false; S.teams={}; S.tweeks={}; S.got.t=false; S.got.p=false; S.got.w=false; S.got.m=false; S.got.b=false; S.got.r=false; S.topics=null; };
  // 승인된 멤버만 데이터를 읽기 시작 (관리자는 명단·기도제목·멤버 목록까지)
  const startData = () => {
    if(started) return; started = true;
    slow = setTimeout(()=>{ if(!S.got.w && sees("social")){ S.mode="slow"; render(); } }, 10000);
    // 멤버 홈: 게시판, 팀 명단, (멤버는) 이번·다음 달 생일만
    unsubs.push(onSnapshot(collection(fs,"posts"), s=>{ S.posts=s.docs.map(d=>({id:d.id,...d.data()})); S.got.o=true; render(); }, ()=>{ S.got.o=true; render(); }));
    if(!sees("leaders")) unsubs.push(onSnapshot(collection(fs,"teams"), s=>{ S.teams=Object.fromEntries(s.docs.map(d=>[d.id,d.data()])); S.got.t=true; render(); }, ()=>{ S.got.t=true; render(); }));
    if(!sees("care") && !sees("social")){ const mm=parse(TODAY).getMonth()+1; const got={};
      [mm, mm%12+1].forEach(k=>unsubs.push(onSnapshot(fsM.query(collection(fs,"birthdays"), fsM.where("month","==",k)), s=>{ got[k]=s.docs.map(d=>({id:d.id,...d.data()})); S.births=Object.values(got).flat(); S.got.b=true; render(); }, ()=>{ S.got.b=true; render(); }))); }
    unsubs.push(onSnapshot(collection(fs,"weeks"), s=>{
      S.weeks = s.docs.map(d=>({...d.data(), date:d.data().date||d.id})); S.got.w=true;
      if(S.mode==="slow") S.mode="live"; clearTimeout(slow); render();
    }, ()=>{ S.got.w=true; render(); toast("일정을 불러오지 못했어요"); }));
    if(sees("leaders")){
      let a=false, b=false; const done=()=>{ if(a&&b){ S.got.t=true; render(); } };
      unsubs.push(onSnapshot(collection(fs,"teams"), s=>{ S.teams=Object.fromEntries(s.docs.map(d=>[d.id,d.data()])); a=true; done(); }, ()=>{ a=true; done(); }));
      unsubs.push(onSnapshot(collection(fs,"teamWeeks"), s=>{ S.tweeks=Object.fromEntries(s.docs.map(d=>[d.id,d.data()])); b=true; done(); }, ()=>{ b=true; done(); }));
    }
    if(sees("finance")) unsubs.push(onSnapshot(collection(fs,"ledger"), s=>{ S.ledger=s.docs.map(d=>({id:d.id,...d.data()})); S.got.l=true; render(); }, ()=>{ S.got.l=true; render(); }));
    unsubs.push(onSnapshot(collection(fs,"events"), s=>{ S.events=s.docs.map(d=>({id:d.id,...d.data()})); S.got.v=true; render(); }, ()=>{ S.got.v=true; render(); }));
    if(sees("care")) unsubs.push(onSnapshot(collection(fs,"soldiers"), s=>{ S.soldiers=s.docs.map(d=>({id:d.id,...d.data()})); S.got.a=true; render(); }, ()=>{ S.got.a=true; render(); }));
    if(sees("care") || sees("social")) unsubs.push(onSnapshot(collection(fs,"birthdays"), s=>{ S.births=s.docs.map(d=>({id:d.id,...d.data()})); S.got.b=true; render(); }, ()=>{ S.got.b=true; render(); }));
    if(can("social")){
      unsubs.push(onSnapshot(collection(fs,"people"), s=>{ S.people=s.docs.map(d=>({id:d.id,...d.data()})); S.got.p=true; render(); }, ()=>{ S.got.p=true; render(); }));
    }
    if(sees("social")) unsubs.push(onSnapshot(doc(fs,"config","topics"), s=>{ S.topics = s.exists() ? (s.data().text||null) : null; }, ()=>{}));
    // 지출결의서: 총무부(보기 이상)·관리자는 전부, 나머지는 내가 쓴 것만
    const expQ = sees("finance") ? collection(fs,"expenses") : fsM.query(collection(fs,"expenses"), fsM.where("uid","==",S.user.uid));
    unsubs.push(onSnapshot(expQ, s=>{ S.expenses=s.docs.map(d=>({id:d.id,...d.data()})); S.got.e=true; render(); }, ()=>{ S.got.e=true; render(); }));
    // 수정 요청: 관리자는 전부, 나머지는 내가 보낸 것만
    const reqQ = S.isAdmin ? collection(fs,"requests") : fsM.query(collection(fs,"requests"), fsM.where("uid","==",S.user.uid));
    unsubs.push(onSnapshot(reqQ, s=>{ S.requests=s.docs.map(d=>({id:d.id,...d.data()})); S.got.r=true; render(); }, ()=>{ S.got.r=true; render(); }));
    // 프로필: 승인된 멤버끼리 서로 볼 수 있어요. 관리자가 이름을 바꿨으면 내 프로필 이름도 맞춰요
    unsubs.push(onSnapshot(collection(fs,"profiles"), s=>{ S.profiles=Object.fromEntries(s.docs.map(d=>[d.id,d.data()])); indexProfiles();
      const mine=S.profiles[S.user.uid]; if(mine && myName() && mine.name!==myName()) setDoc(doc(fs,"profiles",S.user.uid), {...mine, name:myName()}).catch(()=>{});
      render(); }, ()=>{}));
    if(S.isAdmin) unsubs.push(onSnapshot(collection(fs,"members"), s=>{ S.members=s.docs.map(d=>({id:d.id,...d.data()})); S.got.m=true; render(); }, ()=>{ S.got.m=true; render(); }));
    refreshPush();
  };
  authM.getRedirectResult(auth).catch(()=>{});
  authM.onAuthStateChanged(auth, async u=>{
    stopData(); memberUnsub?.(); memberUnsub=null;
    S.user = u; S.canEdit = false; S.isAdmin = false; S.approved = false; S.isOwner = false; S.member = null; S.memberReady = false; S.authReady = true;
    render();
    if(!u) return;
    // 최고 관리자 확인: Firestore 보안 규칙에 등록된 계정만 이 문서를 읽을 수 있어요
    // 결과를 기다리지 않고(느린 통신에서 10초 가까이 걸려요) 지난번 결과로 먼저 시작, 확인되면 바로 반영
    const ownerKey = "runners-owner-" + u.uid;
    S.isOwner = store.get(ownerKey) === "1";
    const ownerCheck = u.email ? getDoc(doc(fs,"admins",u.email)).then(()=>true, e=> e?.code==="permission-denied" ? false : null) : Promise.resolve(false);
    ownerCheck.then(v=>{ if(v===null || S.user!==u) return; store.set(ownerKey, v ? "1" : null);
      if(v!==S.isOwner){ S.isOwner = v; if(S.member && S.memberReady){ applyMember(S.member, true); } } });
    const ref = doc(fs,"members",u.uid);
    const applyMember = (m, force) => {
      const before = [S.approved, S.isAdmin, S.member?.role, deptsOf(S.member).join(), viewOf(S.member).join()].join("|");
      S.member = m; S.memberReady = true;
      S.approved = S.isOwner || m.status==="approved";
      S.isAdmin = S.isOwner || (S.approved && m.role==="admin");
      S.canEdit = can("social");
      // 권한·부서가 바뀌면 읽는 데이터를 다시 정리
      if(force || before !== [S.approved, S.isAdmin, m.role, deptsOf(m).join(), viewOf(m).join()].join("|")) stopData();
      if(S.approved) startData();
      render();
    };
    memberUnsub = onSnapshot(ref, async snap=>{
      if(!snap.exists()){
        // 처음 로그인: 가입 신청 (최고 관리자는 바로 승인된 관리자로)
        const owner = (await ownerCheck) === true || S.isOwner; S.isOwner = owner;
        try{ await setDoc(ref, { name:(S.signupName||u.displayName||"").replace(/\s+/g,"").slice(0,20) || (u.email||"").split("@")[0].slice(0,20), email:u.email||"", photo:u.photoURL||"",
          status: owner?"approved":"pending", role: owner?"admin":"member", depts: owner?[...ALL_DEPTS]:[], owner, createdAt: fsM.serverTimestamp() }); }
        catch{ S.memberReady=true; S.member={status:"pending"}; if(S.isOwner){ S.approved=true; S.isAdmin=true; S.canEdit=true; startData(); } else toast("가입 신청을 저장하지 못했어요. 다시 로그인해 주세요"); render(); }
        return;
      }
      applyMember(snap.data());
    }, async ()=>{ if((await ownerCheck)===true) S.isOwner = true; S.memberReady=true; S.member={status:"pending"}; if(S.isOwner){ S.approved=true; S.isAdmin=true; S.canEdit=true; startData(); } render(); });
  });
}

syncThemeButtons();
render();
loadSermons();
startFirebase().catch(()=>{ S.mode="setup"; S.authReady=true; render(); toast("데이터 서버에 연결하지 못했어요"); });

window.addEventListener("resize", ()=>growAll(document));
