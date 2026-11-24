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
  Lock,
  Shield,
  Moon,
  Sun,
} from "lucide-react";
import "./style.css";
import LocationMapPicker from "./LocationMapPicker";
import { api, resetCsrf } from "./client";
import { SocialEntry, SocialConsent, TermsConsent, TermsPreview } from "./SocialAuth";
import UniversityPicker from "./UniversityPicker";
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
  const [socialMode] = useState(() => new URLSearchParams(window.location.search).get("social"));
  const [termsPreviewRequested] = useState(() => new URLSearchParams(window.location.search).get("terms") === "preview");
  useEffect(() => { if (socialMode) window.history.replaceState(null, "", window.location.pathname); }, [socialMode]);
  const [routeId, setRouteId] = useState(null),
    [roomId, setRoomId] = useState(null),
    [teamActivity, setTeamActivity] = useState(null),
    [supportTab, setSupportTab] = useState("NOTICE");

  const [page, setPage] = useState(termsPreviewRequested ? "terms" : socialMode === "consent" ? "signup" : socialMode === "error" ? "login" : "home"),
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
  const [theme, setTheme] = useState(() => localStorage.getItem("relink-theme") === "dark" ? "dark" : "light");
  const [heroSlide, setHeroSlide] = useState(0);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("relink-theme", theme);
  }, [theme]);
  useEffect(() => {
    const timer = window.setInterval(() => setHeroSlide((slide) => (slide + 1) % 4), 10000);
    return () => window.clearInterval(timer);
  }, []);
  const [writeOpen, setWriteOpen] = useState(false);
  const [writeTarget, setWriteTarget] = useState(null);
  const writeMenuRef = useRef(null);
  useEffect(() => {
    const outside = (event) => { if (!writeMenuRef.current?.contains(event.target)) setWriteOpen(false); };
    const escape = (event) => { if (event.key === "Escape") setWriteOpen(false); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, []);
  const go = (p) => {
    setError("");
    setRouteId(null);
    setTeamActivity(null);
    setDetail(null);
    setPage(p);
    setWriteOpen(false);
    setWriteTarget(null);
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
  const compose = (target) => {
    setWriteOpen(false);
    if (!user) { go("login"); return; }
    if (target === "LOST" || target === "FOUND") { setType(target); go("register"); return; }
    go(target);
    setWriteTarget(target);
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
  const isRecovery = ["recovery", "recovery-find", "recovery-reset"].includes(page);
  const auth = page === "login" || page === "signup" || isRecovery || page === "terms";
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
              <button className="theme-toggle" type="button" aria-label={theme === "dark" ? "라이트 모드로 전환" : "다크 모드로 전환"} title={theme === "dark" ? "라이트 모드" : "다크 모드"} onClick={() => setTheme((value) => value === "dark" ? "light" : "dark")}>
                {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
              </button>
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
                  <span className="avatar header-avatar">{user.profileImage ? <img src={user.profileImage} alt="내 프로필 사진" /> : user.name?.slice(0, 1)}</span>
                  {user.name}
                </button>
              ) : (
                <button onClick={() => go("login")}>로그인</button>
              )}
              <div className="header-write" ref={writeMenuRef}>
                <button type="button" className="primary small" aria-expanded={writeOpen} aria-haspopup="menu"
                  onClick={() => user ? setWriteOpen((open) => !open) : go("login")}>
                  <Plus size={16} /> 글쓰기 <ChevronRight size={14} className={writeOpen ? "write-chevron open" : "write-chevron"} />
                </button>
                {writeOpen && <div className="header-write-list" role="menu" aria-label="글쓰기 유형 선택">
                  <button type="button" role="menuitem" onClick={() => compose("LOST")}>분실물 신고</button>
                  <button type="button" role="menuitem" onClick={() => compose("FOUND")}>습득물 등록</button>
                  <button type="button" role="menuitem" onClick={() => compose("market")}>중고거래 상품 등록</button>
                  <button type="button" role="menuitem" onClick={() => compose("teams")}>팀 모집 글쓰기</button>
                </div>}
              </div>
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
          page === "terms" ? (
            <TermsPreview onClose={() => { window.history.replaceState(null, "", window.location.pathname); go("home"); }} />
          ) : isRecovery ? (
            <Recovery key={page} initialMode={page === "recovery-find" ? "FIND" : "RESET"} go={go} />
          ) : (
            <Auth
              key={page}
              signup={page === "signup"}
              socialMode={socialMode}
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
                  <section className={"hero hero-slider hero-slide-" + heroSlide} aria-roledescription="carousel" aria-label="Campus Link 주요 소식">
                    <div className="hero-slide-content" key={heroSlide}>
                      {heroSlide === 0 && (
                        <>
                          <div className="hero-copy">
                            <span className="eyebrow">우리의 대학생활을 연결하다</span>
                            <h1>더 편리한 대학생활,<br />Campus Link에서 시작하세요.</h1>
                            <p>필요한 물건부터 새로운 기회까지, 한곳에서 만나보세요.</p>
                            <button className="primary" onClick={() => go("lost")}>내 물건 찾으러 가기 <ArrowRight size={17} /></button>
                          </div>
                          <Campus />
                        </>
                      )}
                      {heroSlide === 1 && (() => {
                        const event = data.opps.find((o) => o.posterUrl || o.imageUrl || o.poster || o.image);
                        const image = event?.posterUrl || event?.imageUrl || event?.poster || event?.image;
                        return (
                          <>
                            <div className="hero-copy">
                              <span className="eyebrow">CAMPUS EVENTS & OPPORTUNITIES</span>
                              <h1>{event?.title || "캠퍼스의 새로운 기회를 만나보세요"}</h1>
                              <p>{event?.deadline ? "마감일 " + event.deadline : "교내 공모전과 다양한 행사 소식을 확인해 보세요."}</p>
                              <button className="primary" onClick={() => event ? visit("opps", event.id) : go("opps")}>공모전·이벤트 확인하기 <ArrowRight size={17} /></button>
                            </div>
                            {image ? <img className="hero-event-image" src={image} alt={event?.title || "공모전 및 이벤트 포스터"} /> : <div className="hero-event-placeholder"><Trophy size={76} /><span>공모전 · 교내 행사</span></div>}
                          </>
                        );
                      })()}
                      {heroSlide === 2 && (() => {
                        const team = data.teams[0];
                        return (
                          <>
                            <div className="hero-copy">
                              <span className="eyebrow">FIND YOUR TEAM</span>
                              <h1>{team?.title || "좋은 아이디어, 함께할 팀원을 찾아요"}</h1>
                              <p>{team ? "지금 올라온 팀 모집 글을 확인하고 함께할 동료를 만나보세요." : "프로젝트와 공모전을 함께할 캠퍼스 팀원을 찾아보세요."}</p>
                              <button className="primary" onClick={() => team ? visit("teams", team.id) : go("teams")}>팀 모집 둘러보기 <ArrowRight size={17} /></button>
                            </div>
                            <div className="hero-feature-art hero-team-art"><Users size={76} /><span>함께 만드는 캠퍼스 프로젝트</span></div>
                          </>
                        );
                      })()}
                      {heroSlide === 3 && (() => {
                        const product = data.products[0];
                        return (
                          <>
                            <div className="hero-copy">
                              <span className="eyebrow">CAMPUS MARKETPLACE</span>
                              <h1>{product?.title || "필요한 물건은 나누고, 자원은 아껴요"}</h1>
                              <p>{product?.price != null ? "등록 가격 " + Number(product.price).toLocaleString("ko-KR") + "원 · 캠퍼스 중고거래" : "우리 학교 구성원과 편리하게 중고 물품을 나눠보세요."}</p>
                              <button className="primary" onClick={() => product ? visit("market", product.id) : go("market")}>중고거래 둘러보기 <ArrowRight size={17} /></button>
                            </div>
                            <div className="hero-feature-art hero-market-art"><ShoppingBag size={76} /><span>가까운 캠퍼스에서 안전하게 나눔</span></div>
                          </>
                        );
                      })()}
                    </div>
                    <div className="hero-controls" aria-label="배너 탐색">
                      <button type="button" className="hero-arrow" aria-label="이전 배너" onClick={() => setHeroSlide((s) => (s + 3) % 4)}>‹</button>
                      {Array.from({ length: 4 }, (_, index) => (
                        <button key={index} type="button" aria-label={["기본 소개 배너", "이벤트 배너", "팀 모집 배너", "중고거래 배너"][index]} className={"hero-dot " + (heroSlide === index ? "active" : "")} onClick={() => setHeroSlide(index)} />
                      ))}
                      <button type="button" className="hero-arrow" aria-label="다음 배너" onClick={() => setHeroSlide((s) => (s + 1) % 4)}>›</button>
                    </div>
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
                  <div className="cards home-market-cards">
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
                  <CampusMap university={user?.university || "연성대학교"} />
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
                key={(routeId || "market") + ":" + (writeTarget === "market" ? "compose" : "list")}
                 startCreate={writeTarget === "market"}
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
                teams={data.teams}
                user={user}
                login={() => go("login")}
                createTeam={createTeam}
                viewTeam={(id) => visit("teams", id)}
              />
            )}
            {page === "teams" && (
              <TeamsFull
                key={(teamActivity?.id || "") + ":" + (routeId || "") + ":" + (writeTarget === "teams" ? "compose" : "list")}
                 startCreate={writeTarget === "teams"}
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
                        {n.body && <p className="notice-body">{n.body}</p>}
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
        {auth ? (
          <footer>
            <Sprout size={17} /> Campus Link{" "}
            <span>같은 캠퍼스, 더 가까운 하루</span>
          </footer>
        ) : (
          <footer className="site-footer">
            <div className="site-footer-top">
              <div className="site-footer-intro">
                <span className="site-footer-overline">RELINK · CAMPUS LINK</span>
                <h2>캠퍼스의 일상에<br />더 가까운 연결.</h2>
                <p>
                  필요한 물건을 나누고, 잃어버린 물건을 찾고,<br className="site-footer-desktop-break" />
                  함께할 사람과 기회를 만나는 캠퍼스 생활 플랫폼입니다.
                </p>
              </div>
              <div className="site-footer-help">
                <span className="site-footer-help-label"><LifeBuoy size={18} /> CONTACT · 고객지원</span>
                <h3>이용 중 도움이 필요하신가요?</h3>
                <p>서비스 오류, 계정 문제, 게시물 신고 등 궁금한 내용을 남겨주세요.</p>
                <div className="site-footer-help-actions">
                  <button type="button" className="site-footer-primary" onClick={() => { setSupportTab("WRITE"); go("support"); }}>
                    문의하기 <ArrowRight size={15} />
                  </button>
                  <button type="button" className="site-footer-secondary" onClick={() => { setSupportTab("FAQ"); go("support"); }}>
                    자주 묻는 질문 <ChevronRight size={15} />
                  </button>
                </div>
              </div>
            </div>
            <div className="site-footer-links">
              <section>
                <h3>캠퍼스 서비스</h3>
                <button type="button" onClick={() => go("market")}>중고거래</button>
                <button type="button" onClick={() => go("lost")}>분실물 · 습득물</button>
                <button type="button" onClick={() => go("opps")}>공모전 · 이벤트</button>
                <button type="button" onClick={() => go("teams")}>팀 모집</button>
              </section>
              <section>
                <h3>고객지원</h3>
                <button type="button" onClick={() => { setSupportTab("NOTICE"); go("support"); }}>공지사항</button>
                <button type="button" onClick={() => { setSupportTab("FAQ"); go("support"); }}>자주 묻는 질문</button>
                <button type="button" onClick={() => { setSupportTab("WRITE"); go("support"); }}>1:1 문의하기</button>
                {user && <button type="button" onClick={() => { setSupportTab("HISTORY"); go("support"); }}>내 문의 내역</button>}
              </section>
              <section>
                <h3>안내 · 정책</h3>
                <button type="button" onClick={() => go("terms")}>이용약관 · 개인정보 안내</button>
                <p>현재 교내 프로젝트용 약관 초안을 확인할 수 있습니다.</p>
              </section>
              <section className="site-footer-safety">
                <h3><Shield size={16} /> 안전한 캠퍼스 거래</h3>
                <p>거래 전 물품의 상태와 가격을 확인하고, 의심스러운 게시물은 지원 메뉴로 알려주세요.</p>
                <button type="button" onClick={() => { setSupportTab("WRITE"); go("support"); }}>
                  신고 · 문의 접수 <ArrowRight size={14} />
                </button>
              </section>
            </div>
            <div className="site-footer-bottom">
              <div className="site-footer-brandline">
                <Sprout size={20} />
                <strong>RELINK</strong>
                <span>Campus Link · 같은 캠퍼스, 더 가까운 하루</span>
              </div>
              <p>RELINK는 캠퍼스 구성원들이 정보를 공유하는 프로젝트 서비스입니다. 게시물의 내용과 개인 간 거래 조건은 이용자가 직접 확인해주세요.</p>
              <button type="button" className="site-footer-top-button" aria-label="페이지 맨 위로 이동" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
                맨 위로 ↑
              </button>
            </div>
          </footer>
        )}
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
function Auth({ signup, socialMode, go, onLogin }) {
  const [config, setConfig] = useState({ emailVerificationRequired: false, emailEnabled: false });
  useEffect(() => {
    api("/public-config")
      .then(setConfig)
      .catch(() => {});
  }, []);

  const [errors, setErrors] = useState({}),
    [message, setMessage] = useState(socialMode === "error" ? "간편 로그인 인증에 실패했어요. 다시 시도해주세요." : ""),
    [pending, setPending] = useState(false);
  const [signupEmail, setSignupEmail] = useState("");
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [emailSending, setEmailSending] = useState(false);
  const [emailCodeSent, setEmailCodeSent] = useState(false);
  const [emailCodeMessage, setEmailCodeMessage] = useState("");
  const [emailCodeError, setEmailCodeError] = useState(false);
  const canSendVerification = Boolean(config.emailEnabled && config.emailVerificationRequired);
  const sendSignupCode = async () => {
    const address = signupEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setErrors((current) => ({ ...current, email: "올바른 이메일 주소를 입력해주세요." }));
      return;
    }
    setEmailSending(true);
    setEmailCodeSent(false);
    setEmailCodeMessage("");
    setErrors((current) => ({ ...current, email: undefined }));
    try {
      const response = await api("/auth/email-code", {
        method: "POST",
        body: { email: address, purpose: "VERIFY" },
      });
      setEmailCodeSent(true);
      setEmailCodeError(false);
      setEmailCodeMessage(response.message || "인증번호를 발송했어요. 메일함을 확인해주세요.");
    } catch (error) {
      setEmailCodeError(true);
      setEmailCodeMessage(error.message || "인증번호를 보내지 못했어요.");
    } finally {
      setEmailSending(false);
    }
  };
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
  if (socialMode === "consent") return <SocialConsent onLogin={onLogin} />;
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
            <div className="field">
              <label htmlFor="signup-email" className="signup-email-label">이메일</label>
              <div className="signup-email-row">
                <input
                  id="signup-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="example@email.com"
                  value={signupEmail}
                  onChange={(e) => {
                    setSignupEmail(e.target.value);
                    setEmailCodeSent(false);
                    setEmailCodeMessage("");
                    setErrors((current) => ({ ...current, email: undefined, code: undefined }));
                  }}
                  required
                />
                <button type="button" className="outline" disabled={!canSendVerification || pending || emailSending} onClick={sendSignupCode}>
                  {emailSending ? "발송 중…" : emailCodeSent ? "재발송" : "인증번호 발송"}
                </button>
              </div>
              {errors.email && <small className="field-error" role="alert">{errors.email}</small>}
              {!canSendVerification && <small className="signup-email-note">메일 인증은 서버의 SMTP 설정을 활성화한 뒤 사용할 수 있어요.</small>}
              {emailCodeMessage && <small className={emailCodeError ? "field-error" : "signup-email-success"} role="status">{emailCodeMessage}</small>}
            </div>
          </>
        )}
        {signup && config.emailVerificationRequired && (
          <Field label="이메일 인증번호" error={errors.code}>
            <input name="code" inputMode="numeric" autoComplete="one-time-code" placeholder="이메일로 받은 6자리 번호" minLength={6} maxLength={6} required />
          </Field>
        )}
        {signup && (
          <TermsConsent terms={terms} privacy={privacy} onTermsChange={setTerms} onPrivacyChange={setPrivacy} />
        )}
        {message && (
          <p className="field-error" role="alert">
            {message}
          </p>
        )}
        <button disabled={pending || (signup && (!terms || !privacy))} className="primary full">
          {pending ? "처리 중…" : signup ? "회원가입" : "로그인"}
        </button>
      </form>
      <SocialEntry config={config} />
      {!signup && (
        <div className="auth-recovery-links" aria-label="계정 찾기">
          <button type="button" onClick={() => go("recovery-find")}>아이디 찾기</button>
          <span aria-hidden="true" className="auth-recovery-separator" />
          <button type="button" onClick={() => go("recovery-reset")}>비밀번호 재설정</button>
        </div>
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
        {i.anonymous && <span className="badge muted">익명 게시글</span>}
        {i.status !== "ACTIVE" && statusLabel[i.status] && (
          <span className={"badge " + (i.status === "RETURNED" ? "purple" : "muted")}>{i.status === "RESOLVED" ? resolvedItemLabel(i) : statusLabel[i.status]}</span>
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
  if (i.photoHidden)
    return (
      <div className="thumb placeholder locked" title="사진은 소유 확인을 통과하면 볼 수 있어요">
        <Lock size={26} />
        <small>소유 확인 후 공개</small>
      </div>
    );
  return i.imageUrl ? (
    <img className="thumb" src={i.imageUrl} alt={i.title} />
  ) : (
    <div className="thumb placeholder">
      <ShoppingBag size={30} />
    </div>
  );
}
function LostList({ items, query, setQuery, open, register, busy }) {
  const codes = useCodes();
  const [type, setType] = useState("ALL"),
    [cat, setCat] = useState(""),
    [place, setPlace] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  const shown = items.filter(
    (i) =>
      (type === "ALL" || i.type === type) &&
      (!cat || i.category === cat) &&
      (!place || i.building === place || i.location?.startsWith(place)) &&
      (!from || i.itemDate >= from) &&
      (!to || i.itemDate <= to) &&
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
          {codes.categories.map((c) => (
            <option key={c.name}>{c.name}</option>
          ))}
        </select>
        <select aria-label="장소" value={place} onChange={(e) => setPlace(e.target.value)}>
          <option value="">장소 전체</option>
          {codes.places.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
        <input type="date" aria-label="시작 날짜" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        <input type="date" aria-label="끝 날짜" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        {(cat || place || from || to) && (
          <button className="text-button" onClick={() => { setCat(""); setPlace(""); setFrom(""); setTo(""); }}>
            초기화
          </button>
        )}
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
// Code tables (categories / colors / places) come from the backend; these are only a fallback.
const fallbackCodes = {
  categories: Object.entries(cats).map(([name, subs]) => ({ name, subs })),
  colors: ["검정", "흰색", "아이보리", "회색", "은색", "네이비", "파랑", "하늘색", "빨강", "분홍", "주황", "노랑", "금색", "초록", "갈색", "베이지", "보라", "투명", "기타"].map((name) => ({ name })),
  places: ["산업협력관", "공학1관", "공학2관", "문화1관", "문화2관", "도의관", "식품과학관", "운동장", "농구장", "학생복지센터", "창조관", "연곡문화센터", "대학본관", "창의교육센터", "학술정보관"],
};
let codeCache = null;
function useCodes() {
  const [codes, setCodes] = useState(codeCache || fallbackCodes);
  useEffect(() => {
    if (codeCache) return;
    api("/codes")
      .then((c) => {
        codeCache = c;
        setCodes(c);
      })
      .catch(() => {});
  }, []);
  return codes;
}
const statusLabel = { ACTIVE: "찾는 중", MATCHED: "주인 확인됨", RETURNED: "전달 완료", RESOLVED: "종료" };\nconst resolvedItemLabel = (item) => item?.type === "FOUND" ? "전달 완료" : "습득 완료";
function Register({ type, onDone, cancel, initial }) {
  const codes = useCodes();
  const revision = useRef(0);
  const formRef = useRef(null);
  const classifyRequest = useRef(0);
  const manualCategory = useRef(0);
  const manualColor = useRef(0);
  const [dateUncertain,setDateUncertain]=useState(initial?.dateUncertain || false);
  const [locationUncertain,setLocationUncertain]=useState(initial?.locationUncertain || false);
  const [anonymous,setAnonymous]=useState(Boolean(initial?.anonymous));
  const [position, setPosition] = useState(initial?.latitude != null && initial?.longitude != null ? {latitude: Number(initial.latitude), longitude: Number(initial.longitude)} : null);
  const firstCat = codes.categories[0]?.name || "";
  const [category, setCategory] = useState(initial?.category || firstCat),
    [subcategory, setSubcategory] = useState(initial?.subcategory || codes.categories[0]?.subs[0] || ""),
    [color, setColor] = useState(initial?.color || ""),
    [building, setBuilding] = useState(initial?.building || ""),
    [alts, setAlts] = useState(initial?.altBuildings?.split(",") || ["", ""]),
    [image, setImage] = useState(initial?.imageUrl || ""),
    [uploading, setUploading] = useState(false),
    [analyzing, setAnalyzing] = useState(false),
    [analysis, setAnalysis] = useState(""),
    [classifying, setClassifying] = useState(false),
    [suggestion, setSuggestion] = useState(null),
    [similar, setSimilar] = useState(null),
    [pending, setPending] = useState(false),
    [errors, setErrors] = useState({}),
    [message, setMessage] = useState("");
  const subsOf = (c) => codes.categories.find((x) => x.name === c)?.subs || [];
  useEffect(() => {
    // Codes may arrive after the first render; keep the selection valid.
    if (!codes.categories.some((c) => c.name === category)) {
      setCategory(firstCat);
      setSubcategory(codes.categories[0]?.subs[0] || "");
    }
  }, [codes]);
  useEffect(() => {if(initial && formRef.current){for(const key of ["title","description","itemDate","itemDateFrom","hiddenFeatures","verificationQuestion","locationDetail"]){const el=formRef.current.elements.namedItem(key);if(el)el.value=key==="locationDetail"?(initial.locationDetail ?? (initial.location || "").replace(initial.building || "", "").trim()):(initial[key] || "");}}}, [initial]);
  const touched = () => {
    revision.current++;
    setAnalysis("");
    setSimilar(null);
  };
  const upload = async (e) => {
    if (!e.target.files[0]) return;
    const request = ++classifyRequest.current;
    setClassifying(false);
    setUploading(true);
    setMessage("");
    setSuggestion(null);
    try {
      const f = new FormData();
      f.append("file", e.target.files[0]);
      const uploaded = (await api("/uploads", { method: "POST", body: f })).url;
      if (request !== classifyRequest.current) return;
      setImage(uploaded);
      void classify(uploaded);
    } catch (x) {
      setErrors(x.fields || {});
      setMessage(x.message);
    } finally {
      setUploading(false);
    }
  };
  const classify = async (imageUrl = image) => {
    const request = ++classifyRequest.current;
    const categoryEdit = manualCategory.current;
    const colorEdit = manualColor.current;
    setClassifying(true);
    setSuggestion(null);
    try {
      const s = await api("/ai/classify", { method: "POST", body: { imageUrl } });
      if (request !== classifyRequest.current) return;
      setSuggestion(s);
      if (s.available) {
        // Preserve fields manually changed during inference.
        if (categoryEdit === manualCategory.current && subsOf(s.category).includes(s.subcategory)) {
          setCategory(s.category);
          setSubcategory(s.subcategory);
        }
        if (colorEdit === manualColor.current && codes.colors.some((c) => c.name === s.color)) setColor(s.color);
        touched();
      }
    } catch (x) {
      if (request === classifyRequest.current) setSuggestion({ available: false, message: x.message });
    } finally {
      if (request === classifyRequest.current) setClassifying(false);
    }
  };
  const body = () => {
    const f = Object.fromEntries(new FormData(formRef.current));
    const b = {
      ...f,
      type,
      category,
      subcategory,
      color,
      building,
      dateUncertain: type === "LOST" && dateUncertain,
      locationUncertain: type === "LOST" && locationUncertain,
      imageUrl: image,
      anonymous,
      latitude: position?.latitude ?? null,
      longitude: position?.longitude ?? null,
      locationDetail: f.locationDetail?.trim() || null,
      location: [building, f.locationDetail?.trim()].filter(Boolean).join(" ") || (position ? "지도에서 선택한 위치" : ""),
    };
    if (type === "LOST") {
      b.altBuildings = alts.filter((x) => x && x !== building);
      if (!b.itemDateFrom) delete b.itemDateFrom;
    } else delete b.itemDateFrom;
    if(b.dateUncertain){b.itemDate=null;delete b.itemDateFrom;}
    if(b.locationUncertain){b.location=null;b.building=null;b.latitude=null;b.longitude=null;b.locationDetail=null;b.altBuildings=[];}
    return b;
  };
  const save = async (b) => {
    setPending(true);
    try {
      onDone(await api(initial ? "/lost/"+initial.id : "/lost", { method: initial ? "PUT" : "POST", body: b }));
    } catch (x) {
      setErrors(x.fields || {});
      setMessage(x.message);
    } finally {
      setPending(false);
    }
  };
  const submit = async (e) => {
    e.preventDefault();
    setErrors({});
    setMessage("");
    const b = body();
    if (!building && !position && !(type === "LOST" && locationUncertain)) {
      setErrors({ location: "장소를 선택하거나 지도에서 좌표를 찍어주세요." });
      return;
    }
    if(initial){await save(b);return;}
    // 중복 게시물 탐지 (report 3.3): warn before saving, never block.
    setPending(true);
    try {
      const r = await api("/lost/similar", {
        method: "POST",
        body: { type, title: b.title || "-", category, building, itemDate: b.itemDate || null, description: b.description || "" },
      });
      if (r.items?.length) {
        setSimilar(r.items);
        setPending(false);
        return;
      }
    } catch {
      // The warning is optional; registration continues if the check fails.
    }
    await save(b);
  };
  return (
    <>
      <Title
        text={initial ? "게시글 수정" : type === "LOST" ? "분실물 신고" : "습득물 등록"}
        subtitle="사진을 올리면 AI가 분류와 색상을 자동 입력해요. 확인 후 자유롭게 수정해주세요."
      />
      <form ref={formRef} className="panel register-form" onSubmit={submit} onChange={touched} noValidate>
        <label className="anonymous-option"><input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} /> <span><b>익명으로 게시하기</b><small>다른 이용자에게 작성자 정보 대신 익명 게시글로 표시돼요.</small></span></label>
        <div className="form-grid">
          <div>
            <Field label="물건 사진" error={errors.imageUrl}>
              <div className="upload-box">
                {image ? (
                  <img src={image} alt="등록할 물건" />
                ) : (
                  <>
                    <ImagePlus size={34} />
                    <b>{uploading ? "사진을 올리고 있어요…" : "사진을 선택해주세요"}</b>
                    <small>JPG · PNG / 최대 5MB</small>
                  </>
                )}
                <input type="file" accept="image/jpeg,image/png" onChange={upload} disabled={uploading} aria-label="물건 사진 업로드" />
              </div>
            </Field>
            {image && (
              <div className="photo-actions">
                <button type="button" className="text-button" onClick={() => { classifyRequest.current++; setClassifying(false); setImage(""); setSuggestion(null); touched(); }}>
                  사진 삭제
                </button>
                <button type="button" className="outline" disabled={classifying || uploading} onClick={() => classify()}>
                  {classifying ? "사진을 분석하는 중…" : "AI 분류·색상 다시 분석"}
                </button>
                <button
                  type="button"
                  className="outline"
                  disabled={analyzing}
                  onClick={async () => {
                    const f = new FormData(formRef.current);
                    const checkedRevision = revision.current;
                    setAnalyzing(true);
                    setAnalysis("");
                    try {
                      const d = await api("/ai/check", {
                        method: "POST",
                        body: { imageUrl: image, text: [f.get("title"), color, f.get("description")].join(" ") },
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
                  {analyzing ? "사진과 설명을 비교하는 중…" : "사진·설명 일치 확인"}
                </button>
              </div>
            )}
            {classifying && <p className="caption" role="status">AI가 사진의 분류와 색상을 분석하고 있어요…</p>}
            {suggestion && (
              <div className="ai-suggestion" role="status">
                {suggestion.available ? (
                  <>
                    <b>AI 분석 결과 · 직접 수정할 수 있어요</b>
                    <span>
                      분류 {suggestion.category} · {suggestion.subcategory} (관련성 {suggestion.categoryConfidence}점)
                      {suggestion.categoryAlternatives?.length > 0 &&
                        " · 다른 후보: " + suggestion.categoryAlternatives.map((x) => x.subcategory + " " + x.confidence + "점").join(", ")}
                    </span>
                    <span>
                      색상 {suggestion.color} (관련성 {suggestion.colorConfidence}점)
                      {suggestion.colorAlternatives?.length > 0 &&
                        " · 다른 후보: " + suggestion.colorAlternatives.map((x) => x.color + " " + x.confidence + "점").join(", ")}
                    </span>
                    <small>{suggestion.message}</small>
                  </>
                ) : (
                  <small>{suggestion.message}</small>
                )}
              </div>
            )}
            {analysis && <p className="caption" role="status">{analysis}</p>}
            <div className="tip">
              <b>더 정확하게 찾는 방법</b>
              <p>물건명과 색상, 눈에 띄는 특징을 적어주세요. 사진에 개인정보가 보이지 않는지 확인해주세요.</p>
            </div>
          </div>
          <div>
            <Field label="물건명 *" error={errors.title}>
              <input name="title" placeholder="예: 검정 무선 이어폰 케이스" maxLength={100} />
            </Field>
            <div className="two">
              <Field label="분류 *" error={errors.category}>
                <select
                  value={category}
                  onChange={(e) => {
                    manualCategory.current++;
                    setCategory(e.target.value);
                    setSubcategory(subsOf(e.target.value)[0] || "");
                  }}
                >
                  {codes.categories.map((c) => (
                    <option key={c.name}>{c.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="상세 분류">
                <select value={subcategory} onChange={(e) => { manualCategory.current++; setSubcategory(e.target.value); }}>
                  {subsOf(category).map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="two">
              <Field label="색상 *" error={errors.color}>
                <select value={color} onChange={(e) => { manualColor.current++; setColor(e.target.value); }}>
                  <option value="">선택해주세요</option>
                  {codes.colors.map((c) => (
                    <option key={c.name}>{c.name}</option>
                  ))}
                </select>
              </Field>
              <Field label={(type === "LOST" ? "분실 날짜" : "습득 날짜") + " *"} error={errors.itemDate}>
                <input type="date" name="itemDate" disabled={dateUncertain} max={new Date().toLocaleDateString("sv-SE")} />
              </Field>
            </div>
            {type === "LOST" && <div className="two"><label><input type="checkbox" checked={dateUncertain} onChange={e=>{setDateUncertain(e.target.checked);touched();}}/> 분실 날짜를 모르겠어요</label><label><input type="checkbox" checked={locationUncertain} onChange={e=>{setLocationUncertain(e.target.checked);touched();}}/> 분실 장소를 모르겠어요</label></div>}
            {type === "LOST" && !dateUncertain && (
              <Field label="언제 잃어버렸는지 확실하지 않다면: 이 날부터 (선택)" error={errors.itemDateFrom}>
                <input type="date" name="itemDateFrom" max={new Date().toLocaleDateString("sv-SE")} />
                <small className="caption">위 분실 날짜까지의 기간 안에 습득된 물건은 날짜 점수를 높게 받아요.</small>
              </Field>
            )}
            <Field label="장소 *" error={errors.location}>
              <select value={building} disabled={locationUncertain} onChange={(e) => setBuilding(e.target.value)}>
                <option value="">장소를 선택해주세요</option>
                {codes.places.map((place) => (
                  <option key={place} value={place}>{place}</option>
                ))}
              </select>
            </Field>
            {!locationUncertain && (
              <Field label="지도 좌표 (위치를 클릭해 지정)" error={errors.latitude || errors.longitude}>
                <LocationMapPicker latitude={position?.latitude} longitude={position?.longitude} onChange={(next) => { setPosition(next); touched(); }} />
              </Field>
            )}
            <Field label="장소 세부사항 (선택 · 일치 시 +5점)" error={errors.locationDetail}>
              <input name="locationDetail" placeholder="예: 2층 205호 앞, 정문 옆 벤치" maxLength={80} disabled={locationUncertain} />
            </Field>
            {type === "LOST" && (
              <Field label="다른 장소 후보 (선택, 최대 2곳)" error={errors.altBuildings}>
                <div className="two">
                  {[0, 1].map((n) => (
                    <select
                      key={n}
                      aria-label={"다른 장소 후보 " + (n + 1)}
                      value={alts[n]}
                      onChange={(e) => setAlts((a) => a.map((x, k) => (k === n ? e.target.value : x)))}
                    >
                      <option value="">없음</option>
                      {codes.places.filter((p) => p !== building).map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                    </select>
                  ))}
                </div>
              </Field>
            )}
            <Field label={type === "FOUND" ? "특이사항 (모두에게 공개) *" : "특이사항 *"} error={errors.description}>
              <textarea
                name="description"
                placeholder={type === "FOUND" ? "예: 흰색 무선 이어폰 케이스예요. (주인만 알 특징은 아래 칸에 적어주세요)" : "예: 뚜껑에 별 모양 스티커가 붙어 있어요."}
                rows={type === "FOUND" ? 3 : 5}
                maxLength={3000}
              />
            </Field>
            {type === "FOUND" && (
              <div className="claim-setup">
                <p className="caption">
                  <Lock size={13} /> 아래 두 칸과 사진은 공개되지 않아요. 주인이라고 요청한 사람이 확인 질문에 답하면, 답변을 보고 직접
                  승인해주세요. 승인한 사람만 사진을 보고 채팅할 수 있어요.
                </p>
                <Field label="주인만 알 수 있는 특징 (비공개)" error={errors.hiddenFeatures}>
                  <textarea name="hiddenFeatures" placeholder="예: 케이스 뒷면에 고양이 스티커, 오른쪽 모서리에 흠집" rows={3} maxLength={1000} />
                </Field>
                <Field label="확인 질문 (선택)" error={errors.verificationQuestion}>
                  <input name="verificationQuestion" placeholder="예: 케이스에 무엇이 붙어 있나요?" maxLength={200} />
                </Field>
              </div>
            )}
          </div>
        </div>
        {similar && (
          <div className="similar-warning" role="alert">
            <b>비슷한 게시글이 이미 있어요</b>
            <p className="caption">
              {similar.some((s) => s.mine) ? "내가 이미 올린 글이 있다면 새로 올리지 않아도 돼요. " : ""}
              같은 물건이라면 기존 게시글을 확인해주세요. 다른 물건이면 그대로 등록할 수 있어요.
            </p>
            <ul>
              {similar.map((s) => (
                <li key={s.item.id}>
                  <b>{s.item.title}</b> · {s.item.location} · {s.item.itemDate}
                  {s.mine && <span className="badge">내 글</span>}
                  <span className="badge muted">유사도 {s.similarity}</span>
                </li>
              ))}
            </ul>
            <div className="button-row">
              <button type="button" className="primary" disabled={pending} onClick={() => save(body())}>
                그래도 등록하기
              </button>
              <button type="button" className="outline" onClick={() => setSimilar(null)}>
                다시 확인할게요
              </button>
            </div>
          </div>
        )}
        {message && (
          <p role="alert" className="field-error">
            {message}
          </p>
        )}
        <div className="form-actions">
          <button type="button" className="outline" onClick={cancel}>
            취소
          </button>
          <button className="primary" disabled={pending || uploading || analyzing || classifying}>
            {pending ? "확인하고 있어요…" : "등록하고 비슷한 물건 찾기"}
          </button>
        </div>
      </form>
    </>
  );
}
// "내 물건 맞아요 / 아니에요": the lost post owner's verdict feeds the accuracy stats.
function MatchFeedback({ score, item, open }) {
  const [value, setValue] = useState(score.feedback),
    [msg, setMsg] = useState("");
  const send = async (v) => {
    setMsg("");
    try {
      const r = await api("/matches/" + score.id + "/feedback", { method: "POST", body: { value: v } });
      setValue(r.feedback);
    } catch (e) {
      setMsg(e.message);
    }
  };
  return (
    <div className="match-feedback">
      {!value && (
        <>
          <span>이 물건이 내 물건인가요?</span>
          <button type="button" className="outline" onClick={() => send("CORRECT")}>
            <Check size={14} /> 내 물건 맞아요
          </button>
          <button type="button" className="outline match-feedback-no" onClick={() => send("WRONG")}>
            <X size={14} /> 아니에요
          </button>
        </>
      )}
      {value === "CORRECT" && (
        <>
          <span className="badge">내 물건이라고 답했어요</span>
          {item.type === "FOUND" && item.status === "ACTIVE" && (
            <button className="primary" onClick={() => open(item)}>
              소유 확인 요청하러 가기
            </button>
          )}
        </>
      )}
      {value === "WRONG" && (
        <>
          <span className="badge muted">내 물건이 아니라고 답했어요 · 이 물건으로는 알림을 다시 보내지 않아요</span>
          <button className="text-button" onClick={() => send("CORRECT")}>
            다시 보니 맞아요
          </button>
        </>
      )}
      {msg && <small className="field-error">{msg}</small>}
    </div>
  );
}
function Detail({ item: i, user, onResolve, back, open }) {
  const [matches, setMatches] = useState([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    [recalculating, setRecalculating] = useState(false),
    [summary, setSummary] = useState(i.matchingMessage || ""),
    [matching, setMatching] = useState(i.matchingStatus);
  const [editing,setEditing]=useState(false);
  const mine = user?.id === i.userId;
  const load = () => {
    setLoading(true);
    api("/lost/" + i.id + "/matches")
      .then(setMatches)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    setMatches([]);
    setError("");
    setSummary(i.matchingMessage || "");
    setMatching(i.matchingStatus);
    if (!mine || i.status !== "ACTIVE") return;
    load();
  }, [i.id, i.status, mine]);
  // Matching runs in the background after registration: poll until it finishes, then load results.
  useEffect(() => {
    if (!mine || matching !== "PENDING") return;
    const timer = setInterval(async () => {
      try {
        const x = await api("/lost/" + i.id);
        if (x.matchingStatus !== "PENDING") {
          setMatching(x.matchingStatus);
          setSummary(x.matchingMessage || "");
          load();
        }
      } catch {
        // keep polling
      }
    }, 2500);
  return () => clearInterval(timer);
  }, [matching, i.id, mine]);
    if(editing) return <Register type={i.type} initial={i} cancel={()=>setEditing(false)} onDone={x=>{setEditing(false);onResolve(x);}} />;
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
          {i.anonymous && <span className="badge muted">익명 게시글</span>}
          <h1>{i.title}</h1>
          <dl>
            {[
              ["분류", i.category + " · " + i.subcategory],
              ["색상", i.color],
              ["장소", i.location],
              ...(i.latitude != null && i.longitude != null ? [["지도 좌표", <a href={`https://www.openstreetmap.org/?mlat=${Number(i.latitude)}&mlon=${Number(i.longitude)}#map=18/${Number(i.latitude)}/${Number(i.longitude)}`} target="_blank" rel="noopener noreferrer">지도에서 선택 위치 보기</a>]] : []),
              ["날짜", i.itemDateFrom ? i.itemDateFrom + " ~ " + i.itemDate + " (추정 기간)" : i.itemDate],
              ...(i.altBuildings ? [["다른 장소 후보", i.altBuildings.split(",").join(", ")]] : []),
              ["상태", i.status === "RESOLVED" ? resolvedItemLabel(i) : statusLabel[i.status] || i.status],
              ...(mine && i.type === "FOUND"
                ? [
                    ["확인 질문", i.verificationQuestion || "(기본 질문 사용)"],
                    ["확인용 특징 (나만 보임)", i.hiddenFeatures || "입력하지 않음"],
                  ]
                : []),
            ].map(([k, v]) => (
              <React.Fragment key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </React.Fragment>
            ))}
          </dl>
          <p className="description">{i.description}</p>{(i.dateUncertain || i.locationUncertain) && <p className="caption">{i.dateUncertain && "분실 날짜 미확인 "}{i.locationUncertain && "분실 장소 미확인"} · 후보는 넓게 추천하며 직접 확인이 필요합니다.</p>}{mine && i.status === "ACTIVE" && <button className="secondary" onClick={()=>setEditing(true)}>게시글 수정</button>}
          {mine && i.status === "ACTIVE" && (
            <button
              className="primary"
              onClick={async () => {
                if (!confirm(i.type === "FOUND" ? "물건을 주인에게 전달 완료 처리할까요?" : "분실물을 습득 완료 처리할까요? 더 이상 매칭 추천을 받지 않아요."))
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
              찾았어요 · 게시글 종료
            </button>
          )}
        </div>
      </div>
      {error && <p className="field-error">{error}</p>}
      {mine && (
        <>
          <Title
            text="비슷한 물건 추천"
            subtitle="최대 105점 매칭 점수입니다. 좌표가 있으면 거리(100m 이내 20점, 150m 15점, 200m 10점, 300m 5점)를 비교하고, 장소 세부사항이 일치하면 5점을 더해요. 사진이 있으면 기본 점수에 25% 반영하며, 점수는 일치 확률이 아닙니다."
          />
          {i.status === "ACTIVE" && <button className="outline" disabled={recalculating || loading} onClick={async () => {
            setRecalculating(true); setError("");
            try { const result = await api("/lost/" + i.id + "/matches", { method: "POST" }); setMatches(result.matches); setSummary(result.summary.message); }
            catch (e) { setError(e.message); }
            finally { setRecalculating(false); }
          }}>{recalculating ? "AI 점수를 계산하는 중…" : "AI 점수 다시 계산"}</button>}
          {matching === "PENDING" && <p className="status-banner" role="status">비슷한 물건을 찾고 있어요…</p>}
          {/* A post's own run may predate posts that matched it later; don't show a stale "no candidates" note next to results. */}
          {summary && matching !== "PENDING" && !(matches.length && summary.startsWith("비교할")) && (
            <p className="caption" role="status">{summary}</p>
          )}
          <p className="caption">이름 25 · 거리 20 · 날짜 20 · 분류 15 · 색상 10 · 특이사항 10 · 장소 세부사항 +5. 총 105점.</p>
          {matches.map(({ item, score: s, explanation: why, canGiveFeedback }) => (
            <div className="match-card panel" key={s.id}>
              <ItemRow item={item} open={open} />
              <div className="score-total">
                <strong>
                  {(s.rankingScore ?? s.totalScore).toFixed(1)}
                  <small> 추천 점수 / 105점</small>
                </strong>
                {why && <span className={"badge grade-" + why.grade.toLowerCase()}>{why.gradeLabel}</span>}
                <span className="badge">{s.scoringEngine === "AI" ? "RELINK AI 매칭" : why ? "규칙 기반 점수" : "이전 버전 점수 · 재계산 필요"}</span>
              </div>
              <p className={why ? "match-summary" : "caption"}>{why ? why.summary : "이전 버전 점수입니다. AI 점수 다시 계산을 눌러 갱신해주세요."}</p>
              {s.scoringEngine === "AI" && <p className="caption">{s.imageScore != null ? "사진 유사도: " + s.imageScore.toFixed(1) + (s.rankingScore == null ? " / 100 · 이전 결과로 재계산 필요" : " / 100 · 추천 반영 25% · 기본 점수 " + s.totalScore.toFixed(1)) : "양쪽 사진이 없거나 비교할 수 없어 사진 점수를 생략했습니다."}</p>}
              {why && (
                <ul className="reason-list">
                  {why.reasons.map((r) => (
                    <li key={r.key} className={"reason-" + r.level.toLowerCase()}>
                      <span className="reason-head">
                        <b>{r.label}</b>
                        <span>{r.score.toFixed(1)} / {r.max}</span>
                      </span>
                      <progress value={r.score} max={r.max} />
                      <small>{r.text}</small>
                    </li>
                  ))}
                </ul>
              )}
              {canGiveFeedback && <MatchFeedback score={s} item={item} open={open} />}
              {!why && <div className="score-grid">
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
              </div>}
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
    <button className="product panel home-market-card" onClick={open}>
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
function departmentInterestChoices(department) {
  const text = department.trim();
  if (!text) return [];
  const groups = [
    [/컴소|컴퓨터|소프트웨어|정보통신|정보보안|인공지능|데이터|전산|게임|IT|코딩/i, ["웹·앱", "프론트엔드", "백엔드", "AI", "게임 개발", "보안", "데이터 분석"]],
    [/항공|관광|호텔|승무원|항공서비스/i, ["항공서비스", "관광", "호텔", "여행", "외국어", "고객서비스"]],
    [/간호|간호학|보건|응급|물리치료|작업치료|치위생|임상병리|방사선|의료/i, ["보건의료", "간호", "환자 케어", "건강", "재활", "의료 봉사"]],
    [/사회복지|복지|유아|아동|교육|특수교육|심리|상담/i, ["교육", "아동·청소년", "사회복지", "상담", "심리", "봉사"]],
    [/건축|토목|실내건축|도시|조경/i, ["건축설계", "실내디자인", "도시계획", "친환경 건축", "CAD", "건설"]],
    [/전기|전자|기계|자동차|반도체|로봇|메카트로닉스/i, ["회로·전자", "반도체", "로봇", "자동화", "설계", "제작"]],
    [/경영|경제|회계|세무|금융|무역|유통|물류/i, ["경영", "마케팅", "회계", "금융", "창업", "무역·물류"]],
    [/디자인|미술|시각|산업디자인|패션|의류/i, ["디자인", "일러스트", "패션", "브랜딩", "UX/UI", "콘텐츠"]],
    [/영상|방송|미디어|콘텐츠|광고|사진|애니|웹툰/i, ["영상 제작", "콘텐츠 제작", "사진", "편집", "광고", "애니메이션"]],
    [/뷰티|미용|헤어|메이크업|화장품|피부/i, ["헤어", "메이크업", "피부관리", "화장품", "뷰티 창업"]],
    [/식품|조리|요리|외식|제과|제빵|영양/i, ["조리", "제과제빵", "푸드스타일링", "식품개발", "영양", "외식 창업"]],
    [/체육|스포츠|운동|재활스포츠/i, ["스포츠", "운동 지도", "헬스", "체육교육", "스포츠 마케팅"]],
    [/법|행정|경찰|소방|안전|군사/i, ["법률", "공공행정", "경찰", "안전", "정책", "공공기관"]],
    [/음악|실용음악|연극|무용|공연/i, ["음악", "공연", "작곡", "무대", "예술기획"]],
    [/외국어|영어|일본어|중국어|통번역|국문|문예|문학/i, ["언어", "통번역", "글쓰기", "문화교류", "교육"]],
    [/농업|농생명|원예|동물|반려|수의|환경|생명/i, ["생명과학", "환경", "반려동물", "농업", "연구", "지속가능성"]],
  ];
  const group = groups.find(([pattern]) => pattern.test(text));
  if (group) return group[1];
  // Avoid inventing vague interests for departments without a reliable match.
  return [];
}
function Profile({ user, setUser, logout, settings, items, open }) {
  const [profileImage, setProfileImage] = useState(user.profileImage || "");
  const [university, setUniversity] = useState(user.university || "");
  const [errors, setErrors] = useState({}),
    [message, setMessage] = useState(""),
    [department, setDepartment] = useState(user.department || ""),
    [interests, setInterests] = useState(
      (user.interests || "").split(",").filter(Boolean),
    );
  const choices = departmentInterestChoices(department);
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
            <Photo value={profileImage} onChange={setProfileImage} deleteMode="corner" />
          </Field>
          <Field label="이름" error={errors.name}>
            <input name="name" defaultValue={user.name} maxLength={50} />
          </Field>
          <Field label="대학교 (선택)" error={errors.university}>
            <UniversityPicker value={university} onChange={setUniversity} />
            <small className="caption">학교명 일부를 입력한 뒤 실제 학교를 목록에서 선택해주세요.</small>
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
          {(choices.length > 0 || interests.length > 0) && (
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
          )}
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


