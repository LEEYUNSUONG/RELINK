import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Sprout,
  Home,
  ShoppingBag,
  Search,
  Trophy,
  Users,
  LifeBuoy,
  UserRound,
  Settings,
  Bell,
  Plus,
  ArrowRight,
  MapPin,
  CalendarDays,
  ImagePlus,
  X,
  Check,
  LogOut,
  ChevronRight,
  Bookmark,
  Menu,
  RefreshCw,
} from "lucide-react";
import "./style.css";
import { api, resetCsrf } from "./client";
import {
  Photo,
  SearchFull,
  CampusMap,
  MarketFull,
  ActivitiesFull,
  TeamsFull,
  ChatFull,
  SupportFull,
  SettingsFull,
  SavedFull,
  AdminFull,
  Recovery,
  HomeExtras,
  LostExtras,
} from "./extras";
const navs = [
  ["home", "홈", Home],
  ["market", "중고거래", ShoppingBag],
  ["lost", "분실물", Search],
  ["opps", "공모전 · 이벤트", Trophy],
  ["teams", "팀 모집", Users],
  ["support", "지원", LifeBuoy],
];
const cats = {
  전자기기: ["휴대폰", "노트북", "태블릿", "이어폰", "충전기", "기타 전자기기"],
  "도서·문구": ["전공책", "일반도서", "필기구", "필통"],
  "의류·잡화": ["의류", "신발", "가방", "지갑", "모자", "액세서리"],
  생활용품: ["텀블러", "우산", "자취용품", "주방용품"],
  "취미·운동": ["스포츠", "악기", "게임"],
  기타: ["학생증", "열쇠", "기타"],
};
const activityCats = {
  "IT·개발": ["웹·앱", "AI·데이터", "게임"],
  "디자인·콘텐츠": ["영상", "사진", "디자인", "글쓰기"],
  "경영·서비스": ["마케팅", "관광·항공", "창업"],
  "사회·문화": ["봉사", "환경", "문화·예술"],
};
function App() {
  const [routeId, setRouteId] = useState(null),
    [roomId, setRoomId] = useState(null),
    [teamActivity, setTeamActivity] = useState(null),
    [supportTab, setSupportTab] = useState("NOTICE");

  const [page, setPage] = useState("home"),
    [user, setUser] = useState(null),
    [busy, setBusy] = useState(true),
    [error, setError] = useState(""),
    [data, setData] = useState({
      lost: [],
      products: [],
      opps: [],
      teams: [],
      notifications: [],
    }),
    [detail, setDetail] = useState(null),
    [type, setType] = useState("LOST"),
    [query, setQuery] = useState(""),
    [version, setVersion] = useState(0);
  const go = (p) => {
    setError("");
    setRouteId(null);
    setTeamActivity(null);
    setDetail(null);
    setPage(p);
    window.scrollTo(0, 0);
  };
  const refresh = () => setVersion((v) => v + 1);
  useEffect(() => {
    api("/me")
      .then(setUser)
      .catch((e) => {
        if (e.status !== 401) setError(e.message);
      });
  }, []);
  useEffect(() => {
    let alive = true;
    setBusy(true);
    Promise.all([
      api("/lost"),
      api("/products"),
      api("/opportunities"),
      api("/teams"),
      user ? api("/notifications") : Promise.resolve([]),
    ])
      .then(([lost, products, opps, teams, notifications]) => {
        if (alive) setData({ lost, products, opps, teams, notifications });
      })
      .catch((e) => {
        if (alive) setError(e.message);
      })
      .finally(() => {
        if (alive) setBusy(false);
      });
    return () => {
      alive = false;
    };
  }, [user, version]);
  useEffect(() => {
    if (!user) return;
    const events = new EventSource("/api/events");
    events.addEventListener("update", refresh);
    return () => events.close();
  }, [user?.id]);
  const visit = (p, id) => {
    go(p);
    setRouteId(id);
  };
  const chat = async (kind, targetId) => {
    const room = await api("/rooms", {
      method: "POST",
      body: { kind, targetId },
    });
    setRoomId(room.id);
    go("chat");
  };
  const createTeam = (activity) => {
    go("teams");
    setTeamActivity(activity);
  };
  const navigateLink = (link) => {
    const parts = link.split("/");
    const id = Number(parts[2]);
    if (parts[1] === "lost") {
      const x = data.lost.find((i) => i.id === id);
      if (x) open(x);
    } else if (parts[1] === "chat") {
      setRoomId(id);
      go("chat");
    } else if (parts[1] === "inquiries") {
      setSupportTab("HISTORY");
      go("support");
    } else visit(parts[1], id);
  };
  const protect = (p, t) => {
    if (!user) {
      go("login");
      return;
    }
    if (t) setType(t);
    go(p);
  };
  const open = (i) => {
    setDetail(i);
    setPage("detail");
  };
  const logout = async () => {
    try {
      await api("/auth/logout", { method: "POST" });
      resetCsrf();
      setUser(null);
      go("home");
    } catch (e) {
      setError(e.message);
    }
  };
  const auth = page === "login" || page === "signup" || page === "recovery";
  return (
    <>
      <header>
        <button className="brand" onClick={() => go("home")}>
          <Sprout />
          <span>
            Campus Link<small>같은 캠퍼스, 더 가까운 하루</small>
          </span>
        </button>
        {!auth && (
          <>
            {user?.university && (
              <span className="school">{user.university}</span>
            )}
            <form
              className="top-search"
              onSubmit={(e) => {
                e.preventDefault();
                if (query.trim())
                  api("/search-log", {
                    method: "POST",
                    body: { keyword: query },
                  }).catch(() => {});
                go("search");
              }}
            >
              <Search size={17} />
              <input
                aria-label="검색"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="찾고 싶은 물건, 키워드를 검색해보세요"
              />
            </form>
            <div className="header-actions">
              <button aria-label="저장 목록" onClick={() => protect("saved")}>
                <Bookmark size={20} />
              </button>
              <button aria-label="채팅" onClick={() => protect("chat")}>
                <Users size={20} />
              </button>
              <button
                aria-label="알림"
                className="icon"
                onClick={() => protect("notifications")}
              >
                <Bell size={21} />
                {data.notifications.some((n) => !n.readFlag) && <i />}
              </button>
              {user ? (
                <button onClick={() => go("profile")}>
                  <span className="avatar">{user.name?.slice(0, 1)}</span>
                  {user.name}
                </button>
              ) : (
                <button onClick={() => go("login")}>로그인</button>
              )}
              <button
                className="primary small"
                onClick={() => protect("register", "LOST")}
              >
                <Plus size={16} />
                글쓰기
              </button>
            </div>
          </>
        )}
      </header>
      {!auth && (
        <aside className="sidebar">
          <nav>
            {navs.map(([id, label, Icon]) => (
              <div className="nav-wrap" key={id}>
                <button
                  className={page === id ? "active" : ""}
                  onClick={() => go(id)}
                >
                  <Icon size={19} />
                  {label}
                </button>
                {id === "lost" && (
                  <div className="submenu">
                    <button onClick={() => protect("register", "LOST")}>
                      분실물 신고
                    </button>
                    <button onClick={() => protect("register", "FOUND")}>
                      습득물 등록
                    </button>
                    <button onClick={() => go("lost")}>전체 보기</button>
                  </div>
                )}
                {id === "support" && (
                  <div className="submenu">
                    {[
                      ["NOTICE", "공지사항"],
                      ["FAQ", "FAQ"],
                      ["WRITE", "문의하기"],
                      ["HISTORY", "문의 내역"],
                    ].map(([k, v]) => (
                      <button
                        key={k}
                        onClick={() => {
                          setSupportTab(k);
                          go("support");
                        }}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </nav>
          <div className="nav-bottom">
            {user?.role === "ADMIN" && (
              <button onClick={() => go("admin")}>
                <Settings size={19} />
                운영 관리
              </button>
            )}
            <button
              className={page === "profile" ? "active" : ""}
              onClick={() => protect("profile")}
            >
              <UserRound size={19} />내 프로필
            </button>
            <button
              className={page === "settings" ? "active" : ""}
              onClick={() => protect("settings")}
            >
              <Settings size={19} />
              설정
            </button>
          </div>
          <div className="sidebar-note">
            <Sprout size={31} />
            <b>
              같은 캠퍼스,
              <br />더 가까운 하루
            </b>
            <p>
              함께 나누고 찾는
              <br />
              우리의 캠퍼스 생활
            </p>
          </div>
        </aside>
      )}
      <main className={auth ? "auth-main" : "workspace"}>
        {error && (
          <div className="error-banner" role="alert">
            {error}
            <button
              onClick={() => {
                setError("");
                refresh();
              }}
            >
              <RefreshCw size={15} />
              다시 시도
            </button>
          </div>
        )}
        {auth ? (
          page === "recovery" ? (
            <Recovery go={go} />
          ) : (
            <Auth
              key={page}
              signup={page === "signup"}
              go={go}
              onLogin={(u) => {
                setUser(u);
                go("home");
              }}
            />
          )
        ) : (
          <>
            {page === "home" && (
              <div className="home-layout">
                <div>
                  <section className="hero">
                    <div>
                      <span className="eyebrow">
                        우리의 대학생활을 연결하다
                      </span>
                      <h1>
                        더 편리한 대학생활,
                        <br />
                        Campus Link에서 시작하세요.
                      </h1>
                      <p>
                        필요한 물건부터 새로운 기회까지, 한곳에서 만나보세요.
                      </p>
                      <button className="primary" onClick={() => go("lost")}>
                        내 물건 찾으러 가기 <ArrowRight size={17} />
                      </button>
                    </div>
                    <Campus />
                  </section>
                  <div className="shortcuts">
                    {navs.slice(1, 5).map(([p, t, I]) => (
                      <button key={p} onClick={() => go(p)}>
                        <I />
                        <span>
                          <b>{t}</b>
                          <small>
                            {p === "lost"
                              ? "잃어버린 물건을 찾아요"
                              : p === "market"
                                ? "필요한 물건을 나눠요"
                                : p === "teams"
                                  ? "함께할 팀원을 찾아요"
                                  : "새로운 기회를 만나보세요"}
                          </small>
                        </span>
                      </button>
                    ))}
                  </div>
                  <Title
                    text="최근 등록된 분실·습득물"
                    action={() => go("lost")}
                    actionText="전체 보기"
                  />
                  <div className="feed">
                    {data.lost.slice(0, 5).map((i) => (
                      <ItemRow key={i.id} item={i} open={open} />
                    ))}
                    {!data.lost.length && (
                      <Empty
                        title={
                          busy
                            ? "게시글을 불러오고 있어요"
                            : "아직 등록된 물건이 없어요"
                        }
                        text="분실물 신고나 습득물 등록으로 시작해보세요."
                      />
                    )}
                  </div>
                  <Title
                    text="지금 올라온 중고거래"
                    action={() => go("market")}
                    actionText="전체 보기"
                  />
                  <div className="cards">
                    {data.products.slice(0, 3).map((p) => (
                      <Product
                        key={p.id}
                        p={p}
                        open={() => visit("market", p.id)}
                      />
                    ))}
                  </div>
                </div>
                <div className="right-column">
                  <HomeExtras
                    user={user}
                    go={(p, id) => {
                      if (p === "keyword") {
                        setQuery(id);
                        go("search");
                      } else visit(p, id);
                    }}
                  />
                  <section className="panel">
                    <Title text="새로운 활동" />
                    <p className="muted caption">
                      새로 등록된 국내 공모전·대외활동·이벤트입니다.
                    </p>
                    {data.opps.map((o) => (
                      <button
                        className="activity-row"
                        key={o.id}
                        onClick={() => visit("opps", o.id)}
                      >
                        <span className="badge purple">{o.type}</span>
                        <b>{o.title}</b>
                        <small>{o.deadline} 마감</small>
                      </button>
                    ))}
                  </section>
                  <CampusMap university={user?.university} />
                  <section className="panel mint">
                    <h3>물건을 찾는 새로운 방법</h3>
                    <p>
                      물건명, 장소, 날짜와 특징을 비교해 비슷한 물건을
                      추천해드려요.
                    </p>
                    <button
                      className="text-button"
                      onClick={() => protect("register", "LOST")}
                    >
                      분실물 신고하기 <ArrowRight size={16} />
                    </button>
                  </section>
                </div>
              </div>
            )}
            {page === "search" && (
              <SearchFull query={query} data={data} visit={visit} open={open} />
            )}
            {page === "lost" && (
              <LostList
                items={data.lost}
                query={query}
                setQuery={setQuery}
                open={open}
                register={(t) => protect("register", t)}
                busy={busy}
              />
            )}
            {page === "register" && (
              <Register
                key={type}
                type={type}
                onDone={(i) => {
                  refresh();
                  open(i);
                }}
                cancel={() => go("lost")}
              />
            )}
            {page === "detail" && detail && (
              <Detail
                item={detail}
                user={user}
                onResolve={(i) => {
                  setDetail(i);
                  refresh();
                }}
                back={() => go("lost")}
                open={open}
              />
            )}
            {page === "market" && (
              <MarketFull
                key={routeId || "market"}
                initialId={routeId}
                items={data.products}
                user={user}
                refresh={refresh}
                login={() => go("login")}
                chat={chat}
              />
            )}
            {page === "opps" && (
              <ActivitiesFull
                key={routeId || "opps"}
                initialId={routeId}
                items={data.opps}
                user={user}
                login={() => go("login")}
                createTeam={createTeam}
              />
            )}
            {page === "teams" && (
              <TeamsFull
                key={(teamActivity?.id || "") + ":" + (routeId || "")}
                initialId={routeId}
                activity={teamActivity}
                items={data.teams}
                user={user}
                refresh={refresh}
                login={() => go("login")}
              />
            )}
            {page === "chat" && user && (
              <ChatFull user={user} roomId={roomId} />
            )}
            {page === "saved" && user && (
              <SavedFull
                user={user}
                products={data.products}
                activities={data.opps}
                goProduct={(id) => visit("market", id)}
                goActivity={(id) => visit("opps", id)}
              />
            )}
            {page === "settings" && user && (
              <SettingsFull
                user={user}
                onUser={(u) => {
                  setUser(u);
                  if (!u) go("login");
                }}
                logout={logout}
                inquiries={() => {
                  setSupportTab("HISTORY");
                  go("support");
                }}
              />
            )}
            {page === "admin" && user?.role === "ADMIN" && (
              <AdminFull refresh={refresh} />
            )}
            {page === "detail" && detail && (
              <LostExtras
                key={detail.id}
                item={detail}
                user={user}
                chat={chat}
                login={() => go("login")}
                open={open}
                remove={async () => {
                  await api("/lost/" + detail.id, { method: "DELETE" });
                  refresh();
                  go("lost");
                }}
              />
            )}
            {page === "profile" && user && (
              <Profile
                user={user}
                setUser={setUser}
                logout={logout}
                settings={page === "settings"}
                items={data.lost}
                open={open}
              />
            )}
            {page === "notifications" && (
              <>
                <Title text="알림" subtitle="물건 매칭 소식을 확인해보세요." />
                <div className="panel">
                  {data.notifications.map((n) => (
                    <button
                      key={n.id}
                      className={
                        "notification " + (!n.readFlag ? "unread" : "")
                      }
                      onClick={async () => {
                        try {
                          await api("/notifications/" + n.id + "/read", {
                            method: "PUT",
                          });
                          refresh();
                          navigateLink(n.link);
                        } catch (e) {
                          setError(e.message);
                        }
                      }}
                    >
                      <span className="notice-icon">
                        <Bell size={20} />
                      </span>
                      <div>
                        <b>{n.title}</b>
                        <small>
                          {n.createdAt?.replace("T", " ").slice(0, 16)}
                        </small>
                      </div>
                      <ChevronRight size={17} />
                    </button>
                  ))}
                  {!data.notifications.length && (
                    <Empty
                      title="아직 새로운 알림이 없어요"
                      text="70점 이상 비슷한 물건이 발견되면 알려드려요."
                    />
                  )}
                </div>
              </>
            )}
            {page === "support" && (
              <SupportFull
                key={supportTab}
                initial={supportTab}
                user={user}
                login={() => go("login")}
              />
            )}
          </>
        )}
        <footer>
          <Sprout size={17} /> Campus Link{" "}
          <span>같은 캠퍼스, 더 가까운 하루</span>
        </footer>
      </main>
    </>
  );
}
function Campus() {
  return (
    <svg className="campus" viewBox="0 0 400 250" aria-hidden="true">
      <ellipse cx="230" cy="219" rx="160" ry="20" fill="#d2e8c6" />
      <path d="M70 210V132h90v78M240 210V132h90v78" fill="#e9dec1" />
      <path d="m60 132 55-35 55 35m60 0 55-35 55 35" fill="#92b8b8" />
      <path d="M159 210V95h82v115" fill="#f4ebd8" />
      <path d="m150 95 50-48 50 48" fill="#79a7ac" />
      <path d="M198 47V23l25 9-25 9" fill="#59ab8d" />
      <circle cx="200" cy="116" r="15" fill="white" />
      <path d="M200 106v11h8" fill="none" stroke="#547b7f" strokeWidth="3" />
      {[85, 115, 140, 260, 290, 315].map((x) => (
        <g key={x}>
          <rect x={x} y="151" width="9" height="15" rx="4" fill="#94b2b1" />
          <rect x={x} y="182" width="9" height="15" rx="4" fill="#94b2b1" />
        </g>
      ))}
      <path d="M185 210v-38a15 15 0 0 1 30 0v38" fill="#9fb6a5" />
      {[55, 340, 370].map((x, i) => (
        <g key={x}>
          <rect x={x} y="156" width="5" height="63" fill="#a7a581" />
          <ellipse
            cx={x + 2}
            cy={151 - i * 9}
            rx="23"
            ry="40"
            fill={i % 2 ? "#8ebc8d" : "#b0cfa1"}
          />
        </g>
      ))}
      <path d="M90 224h85v-12H90zM100 210h95v-13h-95z" fill="#8fb9b6" />
      <path d="m98 177 54-17 54 17-54 16z" fill="#365a70" />
      <path d="M121 186v15q31 12 60 0v-15" fill="#466e81" />
      <path d="M201 179v27" stroke="#e0bb51" strokeWidth="4" />
    </svg>
  );
}
function Title({ text, subtitle, action, actionText }) {
  return (
    <div className="section-title">
      <div>
        <h2>{text}</h2>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action && (
        <button className="text-button" onClick={action}>
          {actionText}
          <ChevronRight size={15} />
        </button>
      )}
    </div>
  );
}
function Empty({ title, text }) {
  return (
    <div className="empty">
      <Search size={30} />
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}
function Field({ label, error, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {error && (
        <small className="field-error" role="alert">
          {error}
        </small>
      )}
    </label>
  );
}
function Auth({ signup, go, onLogin }) {
  const [config, setConfig] = useState({ emailVerificationRequired: false });
  useEffect(() => {
    api("/public-config")
      .then(setConfig)
      .catch(() => {});
  }, []);

  const [errors, setErrors] = useState({}),
    [message, setMessage] = useState(""),
    [pending, setPending] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const b = Object.fromEntries(new FormData(e.currentTarget));
    setErrors({});
    setMessage("");
    setPending(true);
    try {
      const u = await api("/auth/" + (signup ? "signup" : "login"), {
        method: "POST",
        body: b,
      });
      if (signup) {
        go("login");
      } else onLogin(u);
    } catch (x) {
      setErrors(x.fields);
      setMessage(x.message);
    } finally {
      setPending(false);
    }
  };
  return (
    <div className="auth-card">
      <div className="auth-mark">
        <Sprout size={29} />
      </div>
      <h1>{signup ? "회원가입" : "로그인"}</h1>
      <p>캠퍼스의 새로운 연결을 시작하세요.</p>
      <form onSubmit={submit} noValidate>
        <Field label="아이디" error={errors.username}>
          <input
            name="username"
            autoComplete="username"
            placeholder="영문·숫자 4~30자"
          />
        </Field>
        <Field label="비밀번호" error={errors.password}>
          <input
            name="password"
            type="password"
            autoComplete={signup ? "new-password" : "current-password"}
            placeholder={
              signup ? "영문·숫자·@!# 사용, 7~13자" : "비밀번호를 입력해주세요"
            }
          />
        </Field>
        {signup && (
          <>
            <Field label="비밀번호 재확인" error={errors.passwordConfirm}>
              <input
                name="passwordConfirm"
                type="password"
                autoComplete="new-password"
                placeholder="비밀번호를 한 번 더 입력해주세요"
              />
            </Field>
            <Field label="이메일" error={errors.email}>
              <input
                name="email"
                type="email"
                autoComplete="email"
                placeholder="example@email.com"
              />
            </Field>
          </>
        )}
        {signup && config.emailVerificationRequired && (
          <>
            <button
              type="button"
              className="outline"
              onClick={async (e) => {
                const email = new FormData(e.currentTarget.closest("form")).get(
                  "email",
                );
                try {
                  setMessage(
                    (
                      await api("/auth/email-code", {
                        method: "POST",
                        body: { email, purpose: "VERIFY" },
                      })
                    ).message,
                  );
                } catch (e) {
                  setMessage(e.message);
                }
              }}
            >
              인증번호 보내기
            </button>
            <Field label="이메일 인증번호" error={errors.code}>
              <input name="code" inputMode="numeric" />
            </Field>
          </>
        )}
        {message && (
          <p className="field-error" role="alert">
            {message}
          </p>
        )}
        <button disabled={pending} className="primary full">
          {pending ? "처리 중…" : signup ? "회원가입" : "로그인"}
        </button>
      </form>
      {!signup && (
        <button className="text-button" onClick={() => go("recovery")}>
          아이디 찾기 · 비밀번호 재설정
        </button>
      )}
      <div className="auth-switch">
        {signup ? "이미 회원이신가요?" : "아직 계정이 없으신가요?"}
        <button onClick={() => go(signup ? "login" : "signup")}>
          {signup ? "로그인" : "회원가입"}
        </button>
      </div>
      {signup && (
        <p className="caption">
          이름·학교·학과는 가입 후 프로필에서 설정할 수 있어요.
        </p>
      )}
    </div>
  );
}
function ItemRow({ item: i, open }) {
  return (
    <button className="item-row" onClick={() => open(i)}>
      <Thumb item={i} />
      <div>
        <span className={"badge " + (i.type === "FOUND" ? "gold" : "")}>
          {i.type === "FOUND" ? "습득물" : "분실 신고"}
        </span>
        {i.status === "RESOLVED" && (
          <span className="badge muted">해결 완료</span>
        )}
        <h3>{i.title}</h3>
        <p>{i.description}</p>
        <small>
          <MapPin size={12} />
          {i.location}
          <span>·</span>
          {i.itemDate}
        </small>
      </div>
      <ChevronRight size={17} />
    </button>
  );
}
function Thumb({ item: i }) {
  return i.imageUrl ? (
    <img className="thumb" src={i.imageUrl} alt={i.title} />
  ) : (
    <div className="thumb placeholder">
      <ShoppingBag size={30} />
    </div>
  );
}
function LostList({ items, query, setQuery, open, register, busy }) {
  const [type, setType] = useState("ALL"),
    [cat, setCat] = useState("");
  const shown = items.filter(
    (i) =>
      (type === "ALL" || i.type === type) &&
      (!cat || i.category === cat) &&
      [i.title, i.description, i.location]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <>
      <Title text="분실물 찾기" subtitle="잃어버린 물건, 함께 찾아요." />
      <div className="toolbar">
        <div className="tabs">
          {[
            ["ALL", "전체"],
            ["LOST", "분실물"],
            ["FOUND", "습득물"],
          ].map(([k, v]) => (
            <button
              key={k}
              className={type === k ? "selected" : ""}
              onClick={() => setType(k)}
            >
              {v}
            </button>
          ))}
        </div>
        <button className="outline" onClick={() => register("LOST")}>
          분실물 신고
        </button>
        <button className="primary" onClick={() => register("FOUND")}>
          <Plus size={16} />
          습득물 등록
        </button>
      </div>
      <div className="filterbar">
        <select
          aria-label="물건 분류"
          value={cat}
          onChange={(e) => setCat(e.target.value)}
        >
          <option value="">분류 전체</option>
          {Object.keys(cats).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <div className="searchbox">
          <Search size={17} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="물건명, 특징 또는 장소 검색"
          />
        </div>
        <span className="muted">{shown.length}개</span>
      </div>
      <div className="feed">
        {shown.map((i) => (
          <ItemRow key={i.id} item={i} open={open} />
        ))}
        {!shown.length && (
          <Empty
            title={busy ? "불러오는 중…" : "검색 결과가 없어요"}
            text="다른 검색어나 분류를 선택해보세요."
          />
        )}
      </div>
    </>
  );
}
function Register({ type, onDone, cancel }) {
  const revision = useRef(0);
  const [category, setCategory] = useState("전자기기"),
    [image, setImage] = useState(""),
    [uploading, setUploading] = useState(false),
    [analyzing, setAnalyzing] = useState(false),
    [analysis, setAnalysis] = useState(""),
    [pending, setPending] = useState(false),
    [errors, setErrors] = useState({}),
    [message, setMessage] = useState("");
  const upload = async (e) => {
    if (!e.target.files[0]) return;
    setUploading(true);
    setMessage("");
    try {
      const f = new FormData();
      f.append("file", e.target.files[0]);
      setImage((await api("/uploads", { method: "POST", body: f })).url);
    } catch (x) {
      setErrors(x.fields);
      setMessage(x.message);
    } finally {
      setUploading(false);
    }
  };
  const submit = async (e) => {
    e.preventDefault();
    setErrors({});
    setMessage("");
    setPending(true);
    const body = {
      ...Object.fromEntries(new FormData(e.currentTarget)),
      type,
      imageUrl: image,
    };
    if (!body.building) {
      setErrors({ location: "장소를 선택해주세요." });
      setPending(false);
      return;
    }
    body.location = [body.building, body.location?.trim()].filter(Boolean).join(" ");
    try {
      onDone(await api("/lost", { method: "POST", body }));
    } catch (x) {
      setErrors(x.fields);
      setMessage(x.message);
    } finally {
      setPending(false);
    }
  };
  return (
    <>
      <Title
        text={type === "LOST" ? "분실물 신고" : "습득물 등록"}
        subtitle="사진과 특징을 자세히 남겨주시면 비슷한 물건을 찾아드려요."
      />
      <form className="panel register-form" onSubmit={submit} onChange={() => { revision.current++; setAnalysis(""); }} noValidate>
        <div className="form-grid">
          <div>
            <Field label="물건 사진" error={errors.imageUrl}>
              <div className="upload-box">
                {image ? (
                  <img src={image} alt="등록할 물건" />
                ) : (
                  <>
                    <ImagePlus size={34} />
                    <b>
                      {uploading
                        ? "사진을 올리고 있어요…"
                        : "사진을 선택해주세요"}
                    </b>
                    <small>JPG · PNG / 최대 5MB</small>
                  </>
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  onChange={upload}
                  disabled={uploading}
                  aria-label="물건 사진 업로드"
                />
              </div>
            </Field>
            {image && (
              <button
                type="button"
                className="text-button"
                onClick={() => { setImage(""); setAnalysis(""); revision.current++; }}
              >
                사진 삭제
              </button>
            )}
            {image && (
              <>
                <button
                  type="button"
                  className="outline"
                  disabled={analyzing}
                  onClick={async (e) => {
                    const f = new FormData(e.currentTarget.closest("form"));
                    const checkedRevision = revision.current;
                    setAnalyzing(true);
                    setAnalysis("");
                    try {
                      const d = await api("/ai/check", {
                        method: "POST",
                        body: {
                          imageUrl: image,
                          text: [
                            f.get("title"),
                            f.get("color"),
                            f.get("description"),
                          ].join(" "),
                        },
                      });
                      if (checkedRevision !== revision.current) return;
                      setAnalysis(
                        d.message +
                          (d.compatibility !== undefined
                            ? " 사진·설명 관련성: " + (d.score ?? Math.max(0, d.compatibility) * 100).toFixed(1) + " / 100 (일치 확률 아님)"
                            : ""),
                      );
                    } catch (x) {
                      setAnalysis(x.message);
                    } finally {
                      setAnalyzing(false);
                    }
                  }}
                >
                  {analyzing
                    ? "사진과 설명을 비교하는 중…"
                    : "사진·설명 분석 (선택)"}
                </button>
                {analysis && (
                  <p className="caption" role="status">
                    {analysis}
                  </p>
                )}
              </>
            )}
            <div className="tip">
              <b>더 정확하게 찾는 방법</b>
              <p>
                물건명과 색상, 눈에 띄는 특징을 적어주세요. 사진에 개인정보가
                보이지 않는지 확인해주세요.
              </p>
            </div>
          </div>
          <div>
            <Field label="물건명 *" error={errors.title}>
              <input
                name="title"
                placeholder="예: 검정 무선 이어폰 케이스"
                maxLength={100}
              />
            </Field>
            <div className="two">
              <Field label="분류 *" error={errors.category}>
                <select
                  name="category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {Object.keys(cats).map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field label="상세 분류">
                <select name="subcategory" key={category}>
                  {cats[category].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="two">
              <Field label="색상 *" error={errors.color}>
                <select name="color">
                  <option value="">선택해주세요</option>
                  {[
                    "검정",
                    "흰색",
                    "파랑",
                    "네이비",
                    "빨강",
                    "분홍",
                    "노랑",
                    "초록",
                    "갈색",
                    "회색",
                    "보라",
                    "주황",
                    "투명",
                    "금색",
                    "은색",
                    "기타",
                  ].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
              <Field
                label={(type === "LOST" ? "분실" : "습득") + " 날짜 *"}
                error={errors.itemDate}
              >
                <input
                  type="date"
                  name="itemDate"
                  max={new Date().toLocaleDateString("sv-SE")}
                />
              </Field>
            </div>
            <Field label="장소 *" error={errors.location}>
              <select name="building" defaultValue="" required>
                <option value="">장소를 선택해주세요</option>
                {[
                  "산업협력관", "공학1관", "공학2관", "문화1관", "문화2관",
                  "도의관", "식품과학관", "운동장", "농구장", "학생복지센터",
                  "창조관", "연곡문화센터", "대학본관", "창의교육센터", "학술정보관",
                ].map((place) => <option key={place} value={place}>{place}</option>)}
              </select>
            </Field>
            <Field label="상세주소 (선택)">
              <input
                name="location"
                placeholder="예: 2층 205호 앞, 정문 옆 벤치"
                maxLength={80}
              />
            </Field>
            <Field label="특이사항 *" error={errors.description}>
              <textarea
                name="description"
                placeholder="예: 뚜껑에 별 모양 스티커가 붙어 있어요."
                rows={5}
                maxLength={3000}
              />
            </Field>
          </div>
        </div>
        {message && (
          <p role="alert" className="field-error">
            {message}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="outline" onClick={cancel}>
            취소
          </button>
          <button className="primary" disabled={pending || uploading || analyzing}>
            {pending ? "등록하고 있어요…" : "등록하고 비슷한 물건 찾기"}
          </button>
        </div>
      </form>
    </>
  );
}
function Detail({ item: i, user, onResolve, back, open }) {
  const [matches, setMatches] = useState([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    [recalculating, setRecalculating] = useState(false),
    [summary, setSummary] = useState(i.matchingMessage || "");
  const mine = user?.id === i.userId;
  useEffect(() => {
    setMatches([]);
    setError("");
    setSummary(i.matchingMessage || "");
    if (!mine || i.status === "RESOLVED") return;
    setLoading(true);
    api("/lost/" + i.id + "/matches")
      .then(setMatches)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [i.id, i.status, mine]);
  return (
    <>
      <button className="text-button" onClick={back}>
        ← 목록으로
      </button>
      <div className="detail-grid panel">
        <div className="detail-image">
          <Thumb item={i} />
        </div>
        <div>
          <span className={"badge " + (i.type === "FOUND" ? "gold" : "")}>
            {i.type === "FOUND" ? "습득물" : "분실물"}
          </span>
          <h1>{i.title}</h1>
          <dl>
            {[
              ["분류", i.category + " · " + i.subcategory],
              ["색상", i.color],
              ["장소", i.location],
              ["날짜", i.itemDate],
              ["상태", i.status === "ACTIVE" ? "찾는 중" : "해결 완료"],
            ].map(([k, v]) => (
              <React.Fragment key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </React.Fragment>
            ))}
          </dl>
          <p className="description">{i.description}</p>
          {mine && i.status === "ACTIVE" && (
            <button
              className="primary"
              onClick={async () => {
                if (!confirm("물건을 찾으셨나요? 추천 목록에서 제외됩니다."))
                  return;
                try {
                  onResolve(
                    await api("/lost/" + i.id + "/resolve", { method: "POST" }),
                  );
                } catch (e) {
                  setError(e.message);
                }
              }}
            >
              <Check size={16} />
              해결 완료로 변경
            </button>
          )}
        </div>
      </div>
      {error && <p className="field-error">{error}</p>}
      {mine && (
        <>
          <Title
            text="비슷한 물건 추천"
            subtitle="RELINK AI가 계산한 100점 기준 매칭 점수입니다. 50점 이상 표시 · 70점 이상 알림 · 사진 점수는 별도입니다."
          />
          {i.status === "ACTIVE" && <button className="outline" disabled={recalculating || loading} onClick={async () => {
            setRecalculating(true); setError("");
            try { const result = await api("/lost/" + i.id + "/matches", { method: "POST" }); setMatches(result.matches); setSummary(result.summary.message); }
            catch (e) { setError(e.message); }
            finally { setRecalculating(false); }
          }}>{recalculating ? "AI 점수를 계산하는 중…" : "AI 점수 다시 계산"}</button>}
          {summary && <p className="caption" role="status">{summary}</p>}
          <p className="caption">이름 25 · 장소 20 · 날짜 20 · 분류 15 · 색상 10 · 특이사항 10. 점수는 동일 물건일 확률이 아닙니다.</p>
          {matches.map(({ item, score: s }) => (
            <div className="match-card panel" key={s.id}>
              <ItemRow item={item} open={open} />
              <div className="score-total">
                <strong>
                  {s.totalScore.toFixed(1)}
                  <small> / 100점</small>
                </strong>
                <span className="badge">{s.scoringEngine === "AI" ? "RELINK AI 매칭" : "이전 규칙 점수 · 재계산 필요"}</span>
              </div>
              <p className="caption">{s.aiMessage || "이전 버전 점수입니다. AI 점수 다시 계산을 눌러 갱신해주세요."}</p>
              {s.scoringEngine === "AI" && <p className="caption">{s.imageScore != null ? "사진 유사도: " + s.imageScore.toFixed(1) + " / 100 (총점에 합산하지 않음)" : "양쪽 사진이 없거나 비교할 수 없어 사진 점수를 생략했습니다."}</p>}
              <div className="score-grid">
                {[
                  ["물건명", s.itemScore, s.scoringEngine === "AI" ? 25 : 30],
                  ["장소", s.locationScore, s.scoringEngine === "AI" ? 20 : 25],
                  ["날짜", s.dateScore, s.scoringEngine === "AI" ? 20 : 15],
                  ["분류", s.categoryScore, s.scoringEngine === "AI" ? 15 : 10],
                  ["색상", s.colorScore, 10],
                  ["특이사항", s.descriptionScore, 10],
                ].map(([k, v, max]) => (
                  <div key={k}>
                    <span>
                      {k}
                      <b>
                        {v.toFixed(1)} / {max}
                      </b>
                    </span>
                    <progress value={v} max={max} />
                  </div>
                ))}
              </div>
            </div>
          ))}
          {!matches.length && (
            <div className="panel">
              <Empty
                title={
                  loading
                    ? "비슷한 물건을 찾고 있어요…"
                    : i.status === "RESOLVED"
                      ? "해결 완료된 게시글이에요"
                      : "아직 추천할 물건이 없어요"
                }
                text="비슷한 물건이 새로 등록되면 다시 확인할 수 있어요."
              />
            </div>
          )}
        </>
      )}
    </>
  );
}
function Product({ p, open }) {
  return (
    <button className="product panel" onClick={open}>
      <div className="product-art">
        {p.imageUrl ? (
          <img src={p.imageUrl} alt={p.title} />
        ) : (
          <ShoppingBag size={45} />
        )}
      </div>
      <span className="badge">{p.category}</span>
      <h3>{p.title}</h3>
      <p>{p.description}</p>
      <strong>{p.price?.toLocaleString()}원</strong>
    </button>
  );
}
function Profile({ user, setUser, logout, settings, items, open }) {
  const [profileImage, setProfileImage] = useState(user.profileImage || "");
  const [errors, setErrors] = useState({}),
    [message, setMessage] = useState(""),
    [department, setDepartment] = useState(user.department || ""),
    [interests, setInterests] = useState(
      (user.interests || "").split(",").filter(Boolean),
    );
  const choices = /항공|관광|호텔|서비스/.test(department)
    ? ["항공서비스", "관광", "호텔서비스", "외국어", "고객서비스"]
    : /컴퓨터|소프트웨어|IT|정보|인공지능/.test(department)
      ? ["IT", "프론트엔드", "백엔드", "AI", "데이터", "보안"]
      : /간호|보건|의료|물리치료/.test(department)
        ? ["보건", "의료", "간호", "건강", "봉사"]
        : /디자인|미술|애니|영상/.test(department)
          ? ["디자인", "영상", "일러스트", "사진", "콘텐츠"]
          : /경영|경제|회계|유통/.test(department)
            ? ["마케팅", "회계", "금융", "창업", "서비스기획"]
            : /뷰티|미용|화장/.test(department)
              ? ["메이크업", "헤어", "뷰티", "화장품", "콘텐츠"]
              : /유아|교육|복지/.test(department)
                ? ["교육", "아동", "복지", "봉사", "문화"]
                : /기계|전기|전자|건축/.test(department)
                  ? ["공학", "설계", "제작", "에너지", "로봇"]
                  : ["기획", "디자인", "마케팅", "콘텐츠", "봉사", "창업"];
  return (
    <>
      <Title
        text={settings ? "설정" : "내 프로필"}
        subtitle="나의 캠퍼스 정보를 관리하세요."
      />
      <div className="profile-layout">
        <form
          className="panel"
          onSubmit={async (e) => {
            e.preventDefault();
            setErrors({});
            setMessage("");
            try {
              setUser(
                await api("/me", {
                  method: "PUT",
                  body: {
                    ...Object.fromEntries(new FormData(e.currentTarget)),
                    interests: interests.join(","),
                    profileImage,
                  },
                }),
              );
              setMessage("프로필을 저장했어요.");
            } catch (e) {
              setErrors(e.fields);
              setMessage(e.message);
            }
          }}
        >
          <div className="profile-heading">
            <span className="avatar large">
              {profileImage ? (
                <img src={profileImage} alt="프로필" />
              ) : (
                user.name?.slice(0, 1)
              )}
            </span>
            <div>
              <h2>{user.name}</h2>
              <p>{user.email}</p>
            </div>
          </div>
          <Field label="프로필 사진">
            <Photo value={profileImage} onChange={setProfileImage} />
          </Field>
          <Field label="이름" error={errors.name}>
            <input name="name" defaultValue={user.name} maxLength={50} />
          </Field>
          <Field label="대학교 (선택)" error={errors.university}>
            <input
              name="university"
              defaultValue={user.university || ""}
              placeholder="예: 연성대학교"
              maxLength={100}
            />
          </Field>
          <Field label="학과 (선택)" error={errors.department}>
            <input
              name="department"
              value={department}
              onChange={(e) => {
                setDepartment(e.target.value);
                setInterests([]);
              }}
              placeholder="예: 컴퓨터소프트웨어과"
              maxLength={100}
            />
          </Field>
          <Field label="관심 분야">
            <div className="chips">
              {[...new Set([...choices, ...interests])].map((c) => (
                <button
                  type="button"
                  className={interests.includes(c) ? "selected" : ""}
                  key={c}
                  onClick={() =>
                    setInterests(
                      interests.includes(c)
                        ? interests.filter((x) => x !== c)
                        : [...interests, c],
                    )
                  }
                >
                  {c}
                </button>
              ))}
            </div>
          </Field>
          <Field label="관심 분야 직접 추가">
            <input
              placeholder="분야를 입력하고 Enter"
              maxLength={30}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  const value = e.currentTarget.value.trim();
                  if (value && interests.length < 15)
                    setInterests([...new Set([...interests, value])]);
                  e.currentTarget.value = "";
                }
              }}
            />
          </Field>
          {message && <p role="status">{message}</p>}
          <button className="primary">변경사항 저장</button>
        </form>
        <section className="panel">
          <h3>계정 정보</h3>
          <p>
            아이디 <b>{user.username}</b>
          </p>
          <p>
            이메일 <b>{user.email}</b>
          </p>
          <button className="outline" onClick={logout}>
            <LogOut size={16} />
            로그아웃
          </button>
        </section>
      </div>
      {!settings && (
        <>
          <Title text="내 분실·습득물" />
          <div className="feed">
            {items
              .filter((i) => i.userId === user.id)
              .map((i) => (
                <ItemRow key={i.id} item={i} open={open} />
              ))}
          </div>
        </>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
