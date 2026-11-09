import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { createRoot } from "react-dom/client";
import {
  Circle,
  House,
  Search,
  Package,
  Tags,
  Trophy,
  Users,
  FileQuestion,
  UserRound,
  Settings,
  Image,
  MapPin,
  CalendarDays,
  RefreshCw,
  LayoutGrid,
  List,
  Inbox,
  ArrowRight,
  ChevronRight,
  Link,
  Pencil,
  ImagePlus,
  Lightbulb,
  Menu,
  Bell,
  Mail,
  ChevronDown,
  X,
} from "lucide-react";
const Icons = {
  Circle,
  House,
  Search,
  Package,
  Tags,
  Trophy,
  Users,
  FileQuestion,
  UserRound,
  Settings,
  Image,
  MapPin,
  CalendarDays,
  RefreshCw,
  LayoutGrid,
  List,
  Inbox,
  ArrowRight,
  ChevronRight,
  Link,
  Pencil,
  ImagePlus,
  Lightbulb,
  Menu,
  Bell,
  Mail,
  ChevronDown,
  X,
};
import { nav, titles, filterItems, oldestFirst } from "./data";
import "./style.css";
import Catalog from "./Catalog";
const Icon = ({ name, size = 20, ...props }) => {
  const C = Icons[name] || Icons.Circle;
  return <C size={size} strokeWidth={1.7} {...props} />;
};
import { request, jsonPost } from "./api";
import AuthForm from "./AuthForm";
const dateLabel = (d) => d?.replaceAll("-", ".");
// A component declared inside App is a new type on every App render, so React remounts it:
// inputs lose focus after each keystroke and form state is wiped. Shared state comes from here.
const AppContext = createContext(null);
function Card({ item }) {
  const { setSelected, placeLabel } = useContext(AppContext);
  return (
    <button className="item-card" onClick={() => setSelected(item)}>
      <div className="item-photo">
        {item.imageBase64 ? (
          <img
            src={`data:image/jpeg;base64,${item.imageBase64}`}
            alt={item.name}
          />
        ) : (
          <div className="no-photo">
            <Icon name="Image" size={40} />
            <span>등록된 사진이 없어요</span>
          </div>
        )}
        <span className={`badge ${item.kind === "lost" ? "pink" : ""}`}>
          {item.status === "RETURNED"
            ? "반환완료"
            : item.kind === "lost"
              ? "분실신고"
              : "습득물"}
        </span>
      </div>
      <div className="card-copy">
        <h3>{item.name}</h3>
        <p>{item.description || "아직 작성된 특징이 없습니다."}</p>
        <div className="metadata">
          <span>
            <Icon name="MapPin" size={14} />
            {placeLabel(item.placeCode)}
          </span>
          <span>
            <Icon name="CalendarDays" size={14} />
            {dateLabel(item.occurredOn)}
          </span>
        </div>
      </div>
    </button>
  );
}
function Empty({
  title = "아직 등록된 게시물이 없어요",
  text = "첫 번째 게시물을 등록하고 캠퍼스의 연결을 시작해 보세요.",
  action,
}) {
  return (
    <div className="empty">
      <Icon name="Inbox" size={42} />
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  );
}
function Hero({ title, children, compact = false }) {
  const { page, go } = useContext(AppContext);
  return (
    <section className={"hero " + (compact ? "compact" : "")}>
      <div>
        <span className="eyebrow">YOUR CAMPUS, RECONNECTED</span>
        <h1>{title || titles[page]}</h1>
        {children || (
          <p>
            학교 구성원들의 소중한 물건이 다시 주인을 찾을 수 있도록
            도와드립니다.
          </p>
        )}
      </div>
      <img src="/assets/campus.png" alt="푸른 나무와 캠퍼스 일러스트" />
      {page === "lost" && (
        <div className="hero-buttons">
          <button className="button white" onClick={() => go("report-lost")}>
            <Icon name="Pencil" />
            분실물 신고
          </button>
          <button className="button" onClick={() => go("report-found")}>
            <Icon name="Package" />
            습득물 등록
          </button>
        </div>
      )}
    </section>
  );
}
function Report() {
  const { page, codes, go, refresh, setNotice } = useContext(AppContext);
  const found = page === "report-found";
  const [form, setForm] = useState({
      name: "",
      description: "",
      categoryCode: "",
      placeCode: "",
      colorCode: "",
      occurredOn: new Date().toLocaleDateString("en-CA"),
      imageBase64: null,
    }),
    [saving, setSaving] = useState(false),
    [failure, setFailure] = useState(""),
    [review, setReview] = useState(null),
    [checked, setChecked] = useState(false),
    [reviewBusy, setReviewBusy] = useState(false),
    [reviewFailure, setReviewFailure] = useState(""),
    [skipReview, setSkipReview] = useState(false),
    [acknowledged, setAcknowledged] = useState(false);
  function change(k, v) {
    setForm((f) => ({ ...f, [k]: v }));
    setReview(null);
    setChecked(false);
    setSkipReview(false);
    setAcknowledged(false);
    setReviewFailure("");
  }
  async function imageFile(file) {
    if (!file) return;
    if (
      file.size > 5 * 1024 * 1024 ||
      !["image/png", "image/jpeg", "image/webp"].includes(file.type)
    ) {
      setFailure("JPG, PNG, WebP 파일을 5MB 이하로 선택해 주세요.");
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      const pixels = bitmap.width * bitmap.height;
      bitmap.close();
      if (pixels > 16_000_000) {
        setFailure("사진 해상도는 16MP 이하로 줄여 주세요.");
        return;
      }
    } catch {
      setFailure("사진 파일을 읽을 수 없습니다.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      change("imageBase64", String(reader.result).split(",")[1]);
      setFailure("");
    };
    reader.readAsDataURL(file);
  }
  async function submit(e) {
    e.preventDefault();
    if (!checked && !skipReview) {
      setReviewBusy(true);
      setReviewFailure("");
      try {
        const result = await request(
          "/items/" + (found ? "found" : "lost") + "/review",
          jsonPost({
            name: form.name,
            description: form.description,
            categoryCode: form.categoryCode || null,
            imageBase64: form.imageBase64,
          }),
        );
        setReview(result);
        setChecked(true);
      } catch (e) {
        setReviewFailure(e.message);
      } finally {
        setReviewBusy(false);
      }
      return;
    }
    setSaving(true);
    setFailure("");
    try {
      const r = await request(
        "/items/" + (found ? "found" : "lost"),
        jsonPost({
          ...form,
          categoryCode: form.categoryCode || null,
          placeCode: form.placeCode || null,
          colorCode: form.colorCode || null,
        }),
      );
      await refresh();
      go("lost");
      setNotice(
        r.matchingStatus === "PENDING"
          ? "게시물이 등록되었습니다. AI 비교가 지연되어 매칭 화면에서 다시 시도할 수 있습니다."
          : r.matching?.status === "INSUFFICIENT_DATA_OR_INACTIVE"
            ? "게시물이 등록되었습니다. 종류·장소·색상·특징 중 빠진 정보가 있어 매칭은 하지 않았습니다."
            : "게시물이 등록되었습니다. 매칭 결과를 확인해 보세요.",
      );
    } catch (e) {
      setFailure(e.message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <>
      <Hero compact />
      <div className="form-layout">
        <form className="panel registration" onSubmit={submit}>
          <h2>기본 정보</h2>
          <p className="muted">별표(*)는 필수 입력 항목입니다.</p>
          <Field title="물품 이름 *">
            <input
              required
              maxLength={200}
              value={form.name}
              onChange={(e) => change("name", e.target.value)}
              placeholder="예: 검정색 무선 이어폰"
            />
          </Field>
          <div className="two-cols">
            <Field title="물품 종류">
              <select
                value={form.categoryCode}
                onChange={(e) => change("categoryCode", e.target.value)}
              >
                <option value="">물품 종류를 선택해주세요</option>
                {codes.categories.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field title="색상">
              <select
                value={form.colorCode}
                onChange={(e) => change("colorCode", e.target.value)}
              >
                <option value="">색상을 선택해주세요</option>
                {codes.colors.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field title={found ? "습득 장소" : "분실 장소"}>
            <select
              value={form.placeCode}
              onChange={(e) => change("placeCode", e.target.value)}
            >
              <option value="">건물과 층을 선택해주세요</option>
              {codes.places.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.building} · {p.floor_no}층
                </option>
              ))}
            </select>
            {!codes.places.length && (
              <small>
                등록된 학교 장소가 없습니다. 관리자에게 장소 코드 등록을
                요청하세요.
              </small>
            )}
          </Field>
          <Field title={(found ? "습득" : "분실") + " 날짜 *"}>
            <input
              type="date"
              required
              max={new Date().toLocaleDateString("en-CA")}
              value={form.occurredOn}
              onChange={(e) => change("occurredOn", e.target.value)}
            />
          </Field>
          <Field title="특징 설명">
            <textarea
              maxLength={5000}
              rows={4}
              value={form.description}
              onChange={(e) => change("description", e.target.value)}
              placeholder="물품의 색상, 브랜드, 스티커 등 구별할 수 있는 특징을 적어주세요."
            />
            <small className="counter">{form.description.length} / 5,000</small>
          </Field>
          <Field title="사진 첨부 (선택)">
            <div className="upload">
              {form.imageBase64 ? (
                <img
                  src={`data:image/jpeg;base64,${form.imageBase64}`}
                  alt="첨부 미리보기"
                />
              ) : (
                <>
                  <Icon name="ImagePlus" size={32} />
                  <strong>사진을 등록해주세요</strong>
                  <small>JPG, PNG, WebP · 최대 5MB</small>
                </>
              )}
              <input
                aria-label="사진 첨부"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  imageFile(e.target.files[0]);
                  e.target.value = "";
                }}
              />
            </div>
            {form.imageBase64 && (
              <button
                type="button"
                className="text-button"
                onClick={() => change("imageBase64", null)}
              >
                사진 삭제
              </button>
            )}
          </Field>
          <section className="review-panel" aria-live="polite">
            <h3>AI 등록 전 확인</h3>
            <p className="muted">
              사진과 글의 관련성, 내 최근 게시물의 중복 가능성을 확인합니다.
              수정하면 다시 확인합니다.
            </p>
            {review && (
              <>
                <p>
                  {review.status === "CHECK_DESCRIPTION"
                    ? "사진과 작성한 글의 관련성이 낮을 수 있습니다. 물품명과 사진을 확인해주세요."
                    : review.status === "NO_PHOTO"
                      ? "사진이 없어 사진·글 비교는 생략했습니다."
                      : "사진과 글 비교를 마쳤습니다. AI 결과는 참고용입니다."}
                </p>
                {review.duplicates.length > 0 && (
                  <>
                    <h3>중복 가능성이 있는 내 게시물</h3>
                    <ul>
                      {review.duplicates.map((d) => (
                        <li key={d.id}>
                          {d.name} · 유사도 {(d.similarity * 100).toFixed(1)}점
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <small>
                  최대 30개 후보를 확인합니다. 점수는 확률이나 소유권 증명이
                  아니며 자동 삭제하지 않습니다.
                </small>
                {(review.status === "CHECK_DESCRIPTION" ||
                  review.duplicates.length > 0) && (
                  <label className="review-consent">
                    <input
                      type="checkbox"
                      checked={acknowledged}
                      onChange={(e) => setAcknowledged(e.target.checked)}
                    />
                    안내와 기존 게시물을 확인했고 이 내용으로 등록합니다.
                  </label>
                )}
              </>
            )}
            {reviewFailure && (
              <>
                <p className="error">{reviewFailure}</p>
                <label className="review-consent">
                  <input
                    type="checkbox"
                    checked={skipReview}
                    onChange={(e) => setSkipReview(e.target.checked)}
                  />
                  AI 확인을 완료하지 못했음을 알고 미확인 상태로 등록합니다.
                </label>
              </>
            )}
          </section>
          {failure && (
            <p role="alert" className="error">
              {failure}
            </p>
          )}
          <div className="form-actions">
            <button
              type="button"
              className="button white"
              onClick={() => go("lost")}
            >
              취소
            </button>
            <button
              className="button"
              disabled={
                saving ||
                reviewBusy ||
                !!(
                  review &&
                  (review.status === "CHECK_DESCRIPTION" ||
                    review.duplicates.length) &&
                  !acknowledged
                )
              }
            >
              {saving
                ? "등록 및 매칭 중…"
                : reviewBusy
                  ? "AI 확인 중…"
                  : !checked && !skipReview
                    ? "AI 확인하기"
                    : found
                      ? "등록하기"
                      : "신고하기"}
            </button>
          </div>
        </form>
        <aside>
          <section className="panel tip">
            <Icon name="Lightbulb" />
            <h3>{found ? "등록 전 확인해주세요" : "신고 전 확인해주세요"}</h3>
            <p>장소, 날짜, 색상과 특징을 정확하게 입력해주세요.</p>
            <p>사진은 개인정보가 보이지 않게 촬영해주세요.</p>
            <p>매칭 점수는 물건의 소유권을 증명하지 않습니다.</p>
          </section>
          <section className="panel">
            <h3>AI 매칭 안내</h3>
            <p className="muted">
              물품명·특징은 글로, 사진은 이미지로 비교합니다. 비교 정보가
              부족하면 총점은 표시되지 않습니다.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
function App() {
  const [page, setPage] = useState(location.hash.slice(1) || "home"),
    [items, setItems] = useState([]),
    [codes, setCodes] = useState({ categories: [], places: [], colors: [] }),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [selected, setSelected] = useState(null),
    [query, setQuery] = useState(""),
    [kind, setKind] = useState("all"),
    [category, setCategory] = useState(""),
    [days, setDays] = useState(""),
    [view, setView] = useState("grid"),
    [sort, setSort] = useState("latest"),
    [results, setResults] = useState(null),
    [busy, setBusy] = useState(false),
    [matchItem, setMatchItem] = useState(""),
    [menu, setMenu] = useState(false);
  const [user, setUser] = useState(null),
    [authReady, setAuthReady] = useState(false);
  const owner = user ? String(user.id) : "";
  const [school, setSchool] = useState(
    () => localStorage.getItem("relink-school") || "",
  );
  useEffect(() => {
    request("/auth/me")
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setAuthReady(true));
  }, []);
  async function logout() {
    try {
      await request("/auth/logout", { method: "POST" });
      setUser(null);
      setResults(null);
      setMatchItem("");
      go("home");
    } catch (e) {
      setError(e.message);
    }
  }
  const go = (p) => {
    location.hash = p;
    setMenu(false);
    setSelected(null);
    setNotice("");
  };
  useEffect(() => {
    const h = () => {
      setPage(location.hash.slice(1) || "home");
      setSelected(null);
    };
    window.addEventListener("hashchange", h);
    return () => window.removeEventListener("hashchange", h);
  }, []);
  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const [l, f, c, p, col] = await Promise.all([
        request("/items/lost"),
        request("/items/found"),
        request("/codes/categories"),
        request("/codes/places"),
        request("/codes/colors"),
      ]);
      setItems([
        ...l.map((i) => ({ ...i, kind: "lost" })),
        ...f.map((i) => ({ ...i, kind: "found" })),
      ]);
      setCodes({ categories: c, places: p, colors: col });
    } catch (e) {
      setError("서버에 연결하지 못했습니다. " + e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  useEffect(() => {
    if (!selected) return;
    const prev = document.activeElement;
    const key = (e) => {
      if (e.key === "Escape") setSelected(null);
      if (e.key === "Tab") {
        const nodes = [...document.querySelectorAll(".detail-modal button")];
        const first = nodes[0],
          last = nodes.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      prev?.focus?.();
    };
  }, [selected]);
  const mine = items.filter((i) => String(i.ownerId) === owner);
  const label = (type, code) =>
    codes[type].find((c) => c.code === code)?.label || code || "미입력";
  const placeLabel = (code) => {
    const p = codes.places.find((p) => p.code === code);
    return p ? `${p.building} ${p.floor_no}층` : "장소 미입력";
  };
  const latestMatchRequest = useRef(0);
  async function loadMatches(id, rerun = false) {
    const requestNo = ++latestMatchRequest.current;
    const i = items.find((i) => `${i.kind}:${i.id}` === id);
    setResults(null);
    setError("");
    setNotice("");
    if (!i) {
      setBusy(false);
      return;
    }
    setBusy(true);
    try {
      const r = await request(
        `/items/${i.kind}/${i.id}/matches`,
        rerun ? { method: "POST" } : undefined,
      );
      if (requestNo !== latestMatchRequest.current) return;
      setResults(Array.isArray(r) ? r : r.results);
      if (r.status === "INSUFFICIENT_DATA_OR_INACTIVE")
        setNotice("매칭에 필요한 정보가 부족하거나 비활성 게시물입니다.");
    } catch (e) {
      if (requestNo === latestMatchRequest.current)
        setError("매칭 요청 실패: " + e.message);
    } finally {
      if (requestNo === latestMatchRequest.current) setBusy(false);
    }
  }
  function openMatches(i) {
    setMatchItem(`${i.kind}:${i.id}`);
    go("matches");
    loadMatches(`${i.kind}:${i.id}`);
  }
  function Board() {
    const filtered = filterItems(items, { kind, query, category, days, sort });
    return (
      <>
        <Hero compact />
        <section className="panel filters">
          <div className="tabs">
            {[
              ["all", "전체"],
              ["found", "습득물"],
              ["lost", "분실신고"],
              ["returned", "반환완료"],
            ].map(([v, t]) => (
              <button
                key={v}
                className={kind === v ? "active" : ""}
                onClick={() => setKind(v)}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="filter-row">
            <label className="search-field">
              <Icon name="Search" />
              <input
                aria-label="물품 검색"
                placeholder="물품명, 키워드로 검색해보세요"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <select
              aria-label="물품 종류"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">물품 종류 · 전체</option>
              {codes.categories.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
            <select
              aria-label="기간"
              value={days}
              onChange={(e) => setDays(e.target.value)}
            >
              <option value="">날짜 · 전체</option>
              <option value="7">최근 7일</option>
              <option value="30">최근 30일</option>
            </select>
            <button className="button" onClick={refresh}>
              <Icon name="RefreshCw" size={17} />
              새로고침
            </button>
          </div>
        </section>
        <section className="match-banner">
          <div className="link-symbol">
            <Icon name="Link" size={28} />
          </div>
          <div>
            <small>AI 매칭</small>
            <h2>잃어버린 물건, 함께 찾아요.</h2>
            <p>등록한 분실물과 비슷한 습득물을 사진과 글로 비교합니다.</p>
          </div>
          <button className="button white" onClick={() => go("matches")}>
            매칭 결과 보기
            <Icon name="ChevronRight" size={18} />
          </button>
        </section>
        <div className="section-title">
          <h2>
            전체 게시물 <small>{filtered.length}</small>
          </h2>
          <div className="view-controls">
            <select
              aria-label="정렬"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="latest">최신순</option>
              <option value="oldest">오래된순</option>
            </select>
            <button
              aria-label="카드형"
              className={view === "grid" ? "active" : ""}
              onClick={() => setView("grid")}
            >
              <Icon name="LayoutGrid" />
              카드형
            </button>
            <button
              aria-label="목록형"
              className={view === "list" ? "active" : ""}
              onClick={() => setView("list")}
            >
              <Icon name="List" />
              목록형
            </button>
          </div>
        </div>
        {loading ? (
          <div className="empty">게시물을 불러오는 중입니다…</div>
        ) : filtered.length ? (
          <div className={"items " + view}>
            {filtered.map((i) => (
              <Card key={i.kind + i.id} item={i} />
            ))}
          </div>
        ) : (
          <Empty
            title={items.length ? "검색 결과가 없어요" : undefined}
            text={
              items.length ? "검색어나 필터를 바꿔 다시 찾아보세요." : undefined
            }
          />
        )}
      </>
    );
  }
  function Home() {
    return (
      <div className="home-layout">
        <div>
          <Hero
            title={
              <>
                더 편리한 대학생활,
                <br />
                RELINK에서 시작하세요.
              </>
            }
          >
            <p>필요한 물건부터 새로운 기회까지, 한곳에서 만나보세요.</p>
          </Hero>
          <div className="quick-links">
            {[
              ["market", "Tags", "중고거래", "필요한 물건을 거래해보세요"],
              ["lost", "Search", "분실물 찾기", "잃어버린 물건을 찾아보세요"],
              [
                "events",
                "Trophy",
                "공모전 · 이벤트",
                "다양한 기회를 만나보세요",
              ],
              ["teams", "Users", "팀 모집", "함께할 팀원을 찾아보세요"],
            ].map(([p, i, t, d]) => (
              <button key={p} onClick={() => go(p)}>
                <Icon name={i} size={30} />
                <div>
                  <strong>{t}</strong>
                  <small>{d}</small>
                </div>
              </button>
            ))}
          </div>
          <div className="section-title">
            <h2>최신 게시글</h2>
            <button className="text-button" onClick={() => go("lost")}>
              전체보기 <Icon name="ArrowRight" size={16} />
            </button>
          </div>
          {loading ? (
            <Empty
              title="게시물을 불러오고 있어요"
              text="잠시만 기다려 주세요."
            />
          ) : items.length ? (
            <div className="items list">
              {[...items]
                .sort((a, b) => oldestFirst(b, a))
                .slice(0, 5)
                .map((i) => (
                  <Card item={i} key={i.kind + i.id} />
                ))}
            </div>
          ) : (
            <section className="panel">
              <Empty
                action={
                  <button className="button" onClick={() => go("report-found")}>
                    습득물 등록하기
                  </button>
                }
              />
            </section>
          )}
        </div>
        <aside className="home-aside">
          <section className="panel">
            <h2>나에게 맞는 활동</h2>
            <Empty
              title="새로운 기회를 준비하고 있어요"
              text="공모전·이벤트는 서비스 연결 후 확인할 수 있습니다."
            />
          </section>
          <section className="panel side-campus">
            <img src="/assets/campus.png" alt="캠퍼스 풍경" />
            <h2>같은 캠퍼스, 더 가까운 하루</h2>
            <p>
              작은 발견이 누군가에게
              <br />
              반가운 소식이 되도록.
            </p>
            <button className="button white" onClick={() => go("lost")}>
              분실물 찾아보기
              <Icon name="ArrowRight" size={16} />
            </button>
          </section>
          <section className="panel">
            <h2>이용 안내</h2>
            <p className="muted">
              사진과 특징을 자세하게 입력할수록 비교에 도움이 됩니다.
            </p>
            <button className="text-button" onClick={() => go("support")}>
              자주 묻는 질문
              <Icon name="ChevronRight" size={16} />
            </button>
          </section>
        </aside>
      </div>
    );
  }
  function MatchPage() {
    return (
      <>
        <Hero compact />
        <section className="panel">
          <h2>내 게시물과 비슷한 물건 찾기</h2>
          <p className="muted">
            게시물을 선택하면 저장된 결과를 확인할 수 있습니다.
          </p>
          <div className="filter-row">
            <select
              aria-label="매칭할 게시물"
              value={matchItem}
              onChange={(e) => {
                setMatchItem(e.target.value);
                loadMatches(e.target.value);
              }}
            >
              <option value="">내 게시물을 선택하세요</option>
              {mine.map((i) => (
                <option key={i.kind + i.id} value={`${i.kind}:${i.id}`}>
                  {i.kind === "lost" ? "분실" : "습득"} · {i.name} #{i.id}
                </option>
              ))}
            </select>
            <button
              className="button"
              disabled={!matchItem || busy}
              onClick={() => loadMatches(matchItem, true)}
            >
              <Icon name="RefreshCw" size={17} />
              {busy ? "비교 중…" : "다시 매칭하기"}
            </button>
          </div>
          {!owner && (
            <p className="muted">로그인하면 내 게시물을 선택할 수 있습니다.</p>
          )}
        </section>
        {busy ? (
          <Empty
            title="사진과 특징을 비교하고 있어요"
            text="모델 실행에는 시간이 걸릴 수 있습니다."
          />
        ) : results?.length ? (
          <div className="match-results">
            {results.map((r) => {
              const source = items.find(
                (i) => `${i.kind}:${i.id}` === matchItem,
              );
              const other = items.find(
                (i) =>
                  i.kind !== source?.kind &&
                  i.id === (source?.kind === "lost" ? r.found_id : r.lost_id),
              );
              return (
                <section className="panel match-result" key={r.id}>
                  <div className="score">
                    {Number(r.score).toFixed(1)}
                    <small>총점 / 100</small>
                  </div>
                  <div>
                    <h2>{other?.name || "매칭된 게시물"}</h2>
                    <p>{other?.description}</p>
                    <small>
                      사진 유사도{" "}
                      {r.image_score == null
                        ? "사진 없음"
                        : Number(r.image_score).toFixed(1) + "점"}{" "}
                      · 사진 점수는 총점과 별도입니다.
                    </small>
                  </div>
                  {other && (
                    <button
                      className="button white"
                      onClick={() => setSelected(other)}
                    >
                      상세보기
                    </button>
                  )}
                </section>
              );
            })}
          </div>
        ) : (
          <section className="panel">
            <Empty
              title={
                results
                  ? "저장된 매칭 결과가 없어요"
                  : "어떤 물건을 찾고 계신가요?"
              }
              text={
                results
                  ? "기준 점수 이상인 후보가 없거나 아직 비교하지 않은 게시물입니다."
                  : "내 게시물을 선택해 비슷한 물건을 확인해 보세요."
              }
            />
          </section>
        )}
      </>
    );
  }
  function Support() {
    return (
      <>
        <Hero compact />
        <section className="panel">
          <h2>자주 묻는 질문</h2>
          {[
            [
              "어떻게 분실물을 찾을 수 있나요?",
              "분실물 찾기에서 물품명을 검색하거나 분실 신고를 등록하세요. 사진, 장소, 색상과 특징을 입력하면 매칭에 도움이 됩니다.",
            ],
            [
              "매칭 점수는 무엇인가요?",
              "이름·장소·날짜·카테고리·색상·특징을 합산한 참고 점수입니다. 사진 점수는 별도로 표시됩니다. 직접 물건을 확인하세요.",
            ],
            [
              "점수가 표시되지 않아요.",
              "필수 비교 정보가 비어 있거나, 기준 점수 이상 후보가 없거나, AI 비교가 지연될 수 있습니다. 매칭 결과에서 다시 시도해 보세요.",
            ],
            [
              "물건을 전달하려면 어떻게 하나요?",
              "현재 채팅과 반환 처리 기능은 연결 전입니다. 실제 소유 여부를 확인하고 학교의 분실물 담당 부서에 문의하세요.",
            ],
          ].map(([q, a]) => (
            <details className="faq" key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </section>
      </>
    );
  }
  return (
    <AppContext.Provider
      value={{ page, codes, go, refresh, setNotice, setSelected, placeLabel }}
    >
      <header>
        <button
          className="mobile-toggle icon-button"
          aria-label="메뉴 열기"
          onClick={() => setMenu(!menu)}
        >
          <Icon name="Menu" />
        </button>
        <button className="brand" onClick={() => go("home")}>
          <span>🌱</span> RELINK
        </button>
        {school && <span className="school">{school}</span>}
        <form
          className="header-search"
          onSubmit={(e) => {
            e.preventDefault();
            go("lost");
          }}
        >
          <Icon name="Search" size={19} />
          <input
            aria-label="전체 검색"
            placeholder="찾고 싶은 물건, 키워드를 검색해보세요…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </form>
        <div className="header-actions">
          <button
            className="icon-button"
            aria-label="알림"
            onClick={() => go("notifications")}
          >
            <Icon name="Bell" />
          </button>
          <button
            className="icon-button"
            aria-label="채팅"
            onClick={() => go("chat")}
          >
            <Icon name="Mail" />
          </button>
          <button
            className="profile-button"
            onClick={() => go(user ? "profile" : "login")}
          >
            <span className="avatar">
              <Icon name="UserRound" size={18} />
            </span>
            <span>{user?.display_name || "로그인"}</span>
            <Icon name="ChevronDown" size={15} />
          </button>
          <button className="button write" onClick={() => go("report-lost")}>
            <Icon name="Pencil" size={17} />
            글쓰기
          </button>
        </div>
      </header>
      <div className="app-layout">
        <aside className={"sidebar " + (menu ? "open" : "")}>
          <nav>
            {nav.map(([p, t, i]) => (
              <button
                key={p}
                className={page === p ? "active" : ""}
                onClick={() => go(p)}
              >
                <Icon name={i} />
                {t}
              </button>
            ))}
            <hr />
            {[
              ["profile", "내 프로필", "UserRound"],
              ["settings", "설정", "Settings"],
            ].map(([p, t, i]) => (
              <button
                key={p}
                className={page === p ? "active" : ""}
                onClick={() => go(p)}
              >
                <Icon name={i} />
                {t}
              </button>
            ))}
          </nav>
          <div className="sidebar-promo">
            <h3>
              함께 만드는
              <br />더 좋은 캠퍼스
            </h3>
            <p>
              잃어버린 물건을 찾고,
              <br />
              좋은 기회도 만나보세요.
            </p>
            <img src="/assets/campus.png" alt="캠퍼스 일러스트" />
            <strong>🌱 RELINK</strong>
          </div>
          <small className="sidebar-foot">다시 연결되는 우리 캠퍼스</small>
        </aside>
        <main>
          {error && (
            <div className="alert error" role="alert">
              {error}
              <button onClick={() => setError("")} aria-label="오류 닫기">
                <Icon name="X" size={16} />
              </button>
            </div>
          )}
          {notice && (
            <div className="alert success" role="status">
              {notice}
            </div>
          )}
          {["login", "signup"].includes(page) ? (
            <AuthForm
              key={page}
              signup={page === "signup"}
              onNavigate={go}
              onSuccess={(u) => {
                setUser(u);
                go("lost");
                setNotice("로그인되었습니다.");
              }}
            />
          ) : !authReady &&
            (page.startsWith("report-") ||
              ["profile", "matches"].includes(page)) ? (
            <section className="panel">
              <Empty
                title="로그인 상태를 확인하고 있어요"
                text="잠시만 기다려 주세요."
              />
            </section>
          ) : !user &&
            (page.startsWith("report-") ||
              ["profile", "matches"].includes(page)) ? (
            <section className="panel">
              <Empty
                title="로그인이 필요해요"
                text="로그인하면 게시물을 등록하고 내 매칭 결과를 확인할 수 있습니다."
                action={
                  <button className="button" onClick={() => go("login")}>
                    로그인하기
                  </button>
                }
              />
            </section>
          ) : page === "home" ? (
            Home()
          ) : page === "lost" ? (
            Board()
          ) : page.startsWith("report-") ? (
            <Report key={page} />
          ) : page === "matches" ? (
            MatchPage()
          ) : ["market", "events", "teams"].includes(page) ? (
            <>
              <Hero compact />
              <Catalog key={page} page={page} />
            </>
          ) : page === "support" ? (
            Support()
          ) : page === "settings" ? (
            <>
              <Hero compact />
              <section className="panel settings">
                <h2>계정</h2>
                <p className="muted">
                  {user ? user.email : "로그인되지 않았습니다."}
                </p>
                {user ? (
                  <button className="button white" onClick={logout}>
                    로그아웃
                  </button>
                ) : (
                  <button className="button white" onClick={() => go("login")}>
                    로그인
                  </button>
                )}
                <hr />
                <h2>캠퍼스 설정</h2>
                <Field title="학교 이름 (선택)">
                  <input
                    value={school}
                    onChange={(e) => setSchool(e.target.value)}
                    placeholder="학교 이름을 입력하세요"
                  />
                </Field>
                <button
                  className="button"
                  onClick={() => {
                    localStorage.setItem("relink-school", school);
                    setNotice("이 브라우저에 설정을 저장했습니다.");
                  }}
                >
                  설정 저장
                </button>
              </section>
            </>
          ) : page === "profile" ? (
            <>
              <Hero title="내 프로필" compact />
              <section className="panel profile-summary">
                <span className="avatar large">
                  <Icon name="UserRound" size={38} />
                </span>
                <div>
                  <h2>{user?.display_name || "나의 캠퍼스"}</h2>
                  <p className="muted">등록한 물건 {mine.length}건</p>
                </div>
                <button className="button white" onClick={() => go("settings")}>
                  설정 변경
                </button>
              </section>
              <div className="section-title">
                <h2>내 분실·습득물</h2>
              </div>
              <div className="items grid">
                {mine.map((i) => (
                  <Card item={i} key={i.kind + i.id} />
                ))}
              </div>
              {!mine.length && (
                <Empty text="로그인한 뒤 게시물을 등록하세요." />
              )}
            </>
          ) : (
            <>
              <Hero
                title={
                  titles[page] ||
                  { chat: "메시지", notifications: "알림" }[page]
                }
                compact
              />
              <section className="panel">
                <Empty
                  title={
                    {
                      market: "중고거래를 준비하고 있어요",
                      events: "새로운 기회를 준비하고 있어요",
                      teams: "함께할 팀원을 만날 공간",
                      chat: "아직 채팅 서비스가 연결되지 않았어요",
                      notifications: "알림 조회 기능을 준비하고 있어요",
                    }[page] || "페이지를 준비하고 있어요"
                  }
                  text={
                    page === "notifications"
                      ? "매칭 알림은 DB에 저장됩니다. 현재는 매칭 결과 화면에서 확인해주세요."
                      : "이 화면의 서비스는 아직 서버에 연결되지 않았습니다. 분실물 기능은 지금 이용할 수 있습니다."
                  }
                  action={
                    <button className="button white" onClick={() => go("lost")}>
                      분실물 찾기로 이동
                      <Icon name="ArrowRight" size={16} />
                    </button>
                  }
                />
              </section>
            </>
          )}
          <footer>
            🌱 RELINK <span>같은 캠퍼스, 더 가까운 하루</span>
            <button onClick={() => go("support")}>이용 안내</button>
          </footer>
        </main>
      </div>
      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <section
            className="detail-modal"
            role="dialog"
            aria-modal="true"
            aria-label="물품 상세"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              autoFocus
              className="modal-close icon-button"
              aria-label="상세 닫기"
              onClick={() => setSelected(null)}
            >
              <Icon name="X" />
            </button>
            <div className="detail-photo">
              {selected.imageBase64 ? (
                <img
                  src={`data:image/jpeg;base64,${selected.imageBase64}`}
                  alt={selected.name}
                />
              ) : (
                <Icon name="Image" size={70} />
              )}
            </div>
            <div className="detail-body">
              <span
                className={`badge static ${selected.kind === "lost" ? "pink" : ""}`}
              >
                {selected.kind === "lost" ? "분실신고" : "습득물"}
              </span>
              <h1>{selected.name}</h1>
              <p className="detail-description">
                {selected.description || "작성된 특징이 없습니다."}
              </p>
              <dl>
                <dt>장소</dt>
                <dd>{placeLabel(selected.placeCode)}</dd>
                <dt>{selected.kind === "lost" ? "분실" : "습득"} 날짜</dt>
                <dd>{dateLabel(selected.occurredOn)}</dd>
                <dt>물품 종류</dt>
                <dd>{label("categories", selected.categoryCode)}</dd>
                <dt>색상</dt>
                <dd>{label("colors", selected.colorCode)}</dd>
              </dl>
              <div className="tip">
                소유자만 알 수 있는 특징을 확인하고 물건을 전달해주세요.
              </div>
              {user && selected.ownerId === user.id ? (
                <button
                  className="button"
                  onClick={() => openMatches(selected)}
                >
                  AI 매칭 결과 확인
                  <Icon name="ArrowRight" size={18} />
                </button>
              ) : (
                <p className="muted">
                  매칭 결과는 본인이 등록한 게시물에서 확인할 수 있습니다.
                </p>
              )}
            </div>
          </section>
        </div>
      )}
    </AppContext.Provider>
  );
}
function Field({ title, children }) {
  const id = React.useId();
  return (
    <div className="field">
      <label htmlFor={id}>{title}</label>
      {React.Children.map(children, (c) =>
        React.isValidElement(c) &&
        ["input", "select", "textarea"].includes(c.type)
          ? React.cloneElement(c, { id })
          : c,
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
