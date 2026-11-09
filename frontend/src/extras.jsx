import React, { useState, useEffect, useCallback } from "react";
import { api } from "./client";
import {
  Plus,
  X,
  Search,
  MessageCircle,
  Heart,
  ShoppingCart,
  Bookmark,
  ArrowLeft,
  Send,
  Trash2,
  ImagePlus,
  Settings,
  Check,
  Flag,
  Shield,
  Trophy,
  Users,
  RefreshCw,
} from "lucide-react";
const categories = {
  "도서·문구": ["전공책", "일반도서", "수험서", "필기구", "필통"],
  "디지털·가전": [
    "노트북",
    "태블릿",
    "휴대폰",
    "이어폰",
    "컴퓨터",
    "주변기기",
    "카메라",
    "생활가전",
  ],
  "의류·잡화": [
    "상의",
    "하의",
    "아우터",
    "신발",
    "가방",
    "지갑",
    "시계",
    "액세서리",
  ],
  "생활·자취": ["가구", "주방용품", "청소용품", "침구", "텀블러", "우산"],
  "취미·운동": ["운동용품", "악기", "게임", "티켓"],
  "전공·실습": ["실습복", "공구", "미술용품", "계산기"],
  기타: ["기타"],
};
const fields = {
  "IT·개발": ["웹·앱", "AI·데이터", "게임", "보안"],
  "디자인·콘텐츠": ["디자인", "영상", "사진", "글쓰기"],
  "경영·서비스": ["마케팅", "관광·항공", "서비스", "창업"],
  "사회·문화": ["봉사", "환경", "문화·예술", "교육"],
  기타: ["기타"],
};
export function useLoad(path, deps = []) {
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [count, setCount] = useState(0);
  const reload = () => setCount((c) => c + 1);
  useEffect(() => {
    let active = true;
    if (!path) {
      setData(null);
      return;
    }
    setError("");
    api(path)
      .then((x) => active && setData(x))
      .catch((e) => active && setError(e.message));
    return () => {
      active = false;
    };
  }, [path, count, ...deps]);
  return { data, error, reload, setData };
}
function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
function Banner({ text }) {
  return text ? (
    <p className="status-banner" role="status">
      {text}
    </p>
  ) : null;
}
function Empty({ text = "아직 등록된 내용이 없어요." }) {
  return (
    <div className="empty">
      <Search />
      <h3>{text}</h3>
    </div>
  );
}
function Title({ children, description, actions }) {
  return (
    <div className="section-title">
      <div>
        <h2>{children}</h2>
        {description && <p>{description}</p>}
      </div>
      {actions}
    </div>
  );
}
export function Photo({ value, onChange }) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <>
      <div className="upload-box compact">
        {value ? (
          <img src={value} alt="등록 사진" />
        ) : (
          <>
            <ImagePlus />
            <span>사진 추가 · JPG / PNG, 최대 5MB</span>
          </>
        )}
        <input
          type="file"
          accept="image/png,image/jpeg"
          disabled={busy}
          aria-label="사진 추가"
          onChange={async (e) => {
            if (!e.target.files[0]) return;
            setBusy(true);
            setError("");
            try {
              const b = new FormData();
              b.append("file", e.target.files[0]);
              onChange(
                (await api("/uploads", { method: "POST", body: b })).url,
              );
            } catch (e) {
              setError(e.message);
            } finally {
              setBusy(false);
            }
          }}
        />
      </div>
      {value && (
        <button type="button" onClick={() => onChange("")}>
          사진 삭제
        </button>
      )}
      <Banner text={busy ? "사진 업로드 중…" : error} />
    </>
  );
}
function Filter({ options, value, onChange }) {
  const [show, setShow] = useState(false),
    [main, setMain] = useState(Object.keys(options)[0]);
  return (
    <div className="mega-wrap">
      <button className="outline" onClick={() => setShow(!show)}>
        {value || "분야 전체"}
      </button>
      {show && (
        <div className="mega">
          <div>
            {Object.keys(options).map((k) => (
              <button
                key={k}
                onMouseEnter={() => setMain(k)}
                onFocus={() => setMain(k)}
                onClick={() => setMain(k)}
                className={main === k ? "selected" : ""}
              >
                {k}
              </button>
            ))}
          </div>
          <div>
            <button
              onClick={() => {
                onChange("");
                setShow(false);
              }}
            >
              전체
            </button>
            {options[main].map((k) => (
              <button
                key={k}
                onClick={() => {
                  onChange(k);
                  setShow(false);
                }}
              >
                {k}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
function useSaves(user) {
  const r = useLoad(user ? "/bookmarks" : null, [user?.id]);
  const toggle = async (kind, id) => {
    const old = (r.data || []).find(
      (x) => x.kind === kind && x.targetId === id,
    );
    await api(old ? "/bookmarks/" + old.id : "/bookmarks", {
      method: old ? "DELETE" : "POST",
      body: old ? undefined : { kind, targetId: id },
    });
    r.reload();
  };
  return {
    ...r,
    toggle,
    has: (kind, id) =>
      (r.data || []).some((x) => x.kind === kind && x.targetId === id),
  };
}
export function MarketFull({ items, user, refresh, login, chat, initialId }) {
  const [selected, setSelected] = useState(initialId || null),
    [edit, setEdit] = useState(false),
    [create, setCreate] = useState(false),
    [q, setQ] = useState(""),
    [cat, setCat] = useState(""),
    [message, setMessage] = useState("");
  const detail = useLoad(selected ? "/products/" + selected : null, [items]),
    saves = useSaves(user);
  const rooms = useLoad(user && selected ? "/rooms" : null, [selected]);
  const p = detail.data?.product;
  const safe = async (fn) => {
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setMessage(e.message);
    }
  };
  const save = async (kind) => {
    if (!user) {
      login();
      return;
    }
    await safe(() => saves.toggle(kind, p.id));
  };
  if (create || edit)
    return (
      <ProductForm
        initial={edit ? p : null}
        cancel={() => {
          setEdit(false);
          setCreate(false);
        }}
        done={(x) => {
          setEdit(false);
          setCreate(false);
          setSelected(x.id);
          refresh();
          detail.reload();
        }}
      />
    );
  if (selected)
    return (
      <>
        <button onClick={() => setSelected(null)}>
          <ArrowLeft size={16} />
          중고거래 목록
        </button>
        <Banner text={message || detail.error} />
        {p && (
          <>
            <div className="panel detail-grid">
              <div className="detail-image">
                {p.imageUrl ? (
                  <img src={p.imageUrl} className="thumb" alt={p.title} />
                ) : (
                  <div className="thumb placeholder">
                    <ShoppingCart size={60} />
                  </div>
                )}
              </div>
              <div>
                <span className="badge">{p.category}</span>
                <h1>{p.title}</h1>
                <h2>{p.price.toLocaleString()}원</h2>
                <p>
                  {detail.data.sellerName} · 상태 {p.conditionText || "미입력"}
                </p>
                <p className="description">{p.description}</p>
                {p.status === "SOLD" && (
                  <span className="badge">거래 완료</span>
                )}
                <div className="button-row">
                  {user?.id === p.sellerId ? (
                    <>
                      <button className="outline" onClick={() => setEdit(true)}>
                        수정
                      </button>
                      <button
                        className="outline"
                        onClick={() =>
                          safe(async () => {
                            if (!confirm("상품을 삭제할까요?")) return;
                            await api("/products/" + p.id, {
                              method: "DELETE",
                            });
                            setSelected(null);
                            refresh();
                          })
                        }
                      >
                        삭제
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        className="outline"
                        onClick={() => save("PRODUCT")}
                      >
                        <Heart
                          size={17}
                          fill={
                            saves.has("PRODUCT", p.id) ? "currentColor" : "none"
                          }
                        />
                        찜
                      </button>
                      <button className="outline" onClick={() => save("CART")}>
                        <ShoppingCart size={17} />
                        {saves.has("CART", p.id) ? "담음" : "장바구니"}
                      </button>
                      <button
                        className="primary"
                        onClick={() =>
                          user ? safe(() => chat("PRODUCT", p.id)) : login()
                        }
                      >
                        <MessageCircle size={17} />
                        채팅하기
                      </button>
                    </>
                  )}
                </div>
                {user && user.id !== p.sellerId && (
                  <button
                    className="text-button"
                    onClick={() =>
                      safe(async () => {
                        const reason = prompt("신고 사유를 입력해주세요.");
                        if (!reason) return;
                        await api("/reports", {
                          method: "POST",
                          body: {
                            targetType: "PRODUCT",
                            targetId: p.id,
                            reason,
                          },
                        });
                        setMessage("신고를 접수했어요.");
                      })
                    }
                  >
                    <Flag size={14} />
                    신고
                  </button>
                )}
                {user?.id === p.sellerId && p.status !== "SOLD" && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const id = Number(
                        new FormData(e.currentTarget).get("buyer"),
                      );
                      safe(async () => {
                        await api("/products/" + p.id + "/complete", {
                          method: "POST",
                          body: { buyerId: id },
                        });
                        detail.reload();
                        refresh();
                      });
                    }}
                  >
                    <Field label="채팅한 구매자에게 거래 완료">
                      <select name="buyer" required>
                        <option value="">구매자 선택</option>
                        {(rooms.data || [])
                          .filter(
                            (x) =>
                              x.room.kind === "PRODUCT" &&
                              x.room.targetId === p.id,
                          )
                          .map((x) => (
                            <option key={x.room.id} value={x.otherId}>
                              {x.otherName}
                            </option>
                          ))}
                      </select>
                    </Field>
                    <button className="outline">거래 완료</button>
                  </form>
                )}
              </div>
            </div>
            {user?.id === p.buyerId && p.status === "SOLD" && (
              <form
                className="panel"
                onSubmit={(e) => {
                  e.preventDefault();
                  const b = Object.fromEntries(new FormData(e.currentTarget));
                  safe(async () => {
                    await api("/products/" + p.id + "/reviews", {
                      method: "POST",
                      body: { ...b, rating: Number(b.rating) },
                    });
                    setMessage("후기를 등록했어요.");
                    detail.reload();
                  });
                }}
              >
                <h3>거래 후기</h3>
                <Field label="평점">
                  <select name="rating">
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n}점
                      </option>
                    ))}
                  </select>
                </Field>
                <textarea
                  name="content"
                  placeholder="거래 경험을 남겨주세요"
                  required
                  maxLength={1000}
                />
                <button className="primary">후기 등록</button>
              </form>
            )}
            <section className="panel">
              <h3>판매자 거래 후기</h3>
              {detail.data.reviews.map((r) => (
                <p key={r.id}>
                  ★ {r.rating} · {r.content}
                </p>
              ))}
              {!detail.data.reviews.length && <p>아직 후기가 없어요.</p>}
            </section>
          </>
        )}
      </>
    );
  const shown = items.filter(
    (p) =>
      (!cat || p.category === cat) &&
      [p.title, p.description].join(" ").includes(q),
  );
  return (
    <>
      <Title
        actions={
          <button
            className="primary"
            onClick={() => (user ? setCreate(true) : login())}
          >
            <Plus size={17} />
            상품 등록
          </button>
        }
        description="필요한 물건을 사고, 나누는 캠퍼스 장터"
      >
        중고거래
      </Title>
      <div className="filterbar">
        <Filter options={categories} value={cat} onChange={setCat} />
        <form
          className="searchbox"
          onSubmit={(e) => {
            e.preventDefault();
            if (q.trim())
              api("/search-log", {
                method: "POST",
                body: { keyword: q },
              }).catch(() => {});
          }}
        >
          <Search size={16} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="상품 검색"
          />
          <button>검색</button>
        </form>
      </div>
      <div className="cards">
        {shown.map((p) => (
          <button
            className="panel product product-click"
            key={p.id}
            onClick={() => setSelected(p.id)}
          >
            {p.imageUrl ? (
              <img className="product-photo" src={p.imageUrl} alt={p.title} />
            ) : (
              <div className="product-art">
                <ShoppingCart size={40} />
              </div>
            )}
            <span className="badge">{p.category}</span>
            <h3>{p.title}</h3>
            <strong>{p.price.toLocaleString()}원</strong>
          </button>
        ))}
      </div>
      {!shown.length && <Empty />}
    </>
  );
}
function ProductForm({ initial, cancel, done }) {
  const [image, setImage] = useState(initial?.imageUrl || ""),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <>
      <Title>{initial ? "상품 수정" : "상품 등록"}</Title>
      <form
        className="panel"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            const b = Object.fromEntries(new FormData(e.currentTarget));
            done(
              await api(initial ? "/products/" + initial.id : "/products", {
                method: initial ? "PUT" : "POST",
                body: { ...b, price: Number(b.price), imageUrl: image },
              }),
            );
          } catch (e) {
            setMsg(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="form-grid">
          <Photo value={image} onChange={setImage} />
          <div>
            <Field label="상품명">
              <input
                name="title"
                defaultValue={initial?.title}
                required
                maxLength={100}
              />
            </Field>
            <Field label="카테고리">
              <select name="category" defaultValue={initial?.category}>
                {Object.entries(categories).map(([k, arr]) => (
                  <optgroup label={k} key={k}>
                    {arr.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </Field>
            <Field label="가격 (원)">
              <input
                name="price"
                type="number"
                min={0}
                max={100000000}
                defaultValue={initial?.price}
                required
              />
            </Field>
            <Field label="상품 상태">
              <select
                name="conditionText"
                defaultValue={initial?.conditionText || "사용감 적음"}
              >
                {["새 상품", "사용감 적음", "사용감 있음"].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Field>
            <Field label="상품 설명">
              <textarea
                name="description"
                defaultValue={initial?.description}
                required
                rows={5}
                maxLength={3000}
              />
            </Field>
          </div>
        </div>
        <Banner text={msg} />
        <div className="form-actions">
          <button type="button" onClick={cancel}>
            취소
          </button>
          <button className="primary" disabled={busy}>
            {busy ? "저장 중…" : "저장"}
          </button>
        </div>
      </form>
    </>
  );
}
export function ActivitiesFull({ items, user, login, createTeam, initialId }) {
  const [detail, setDetail] = useState(
      items.find((x) => x.id === initialId) || null,
    ),
    [q, setQ] = useState(""),
    [cat, setCat] = useState(""),
    [type, setType] = useState("전체"),
    [recommended, setRecommended] = useState(false),
    [msg, setMsg] = useState("");
  const saves = useSaves(user),
    rec = useLoad(user && recommended ? "/recommendations" : null, [
      user?.interests,
    ]);
  const list = recommended
    ? (rec.data?.items || []).map((r) => ({
        ...r.activity,
        matchScore: r.score,
        reason: r.reason,
      }))
    : items;
  const filtered = list.filter(
    (i) =>
      (type === "전체" || i.type === type) &&
      (!cat ||
        i.subfield === cat ||
        [i.field, i.skills, i.summary].join(" ").includes(cat)) &&
      [i.title, i.summary].join(" ").includes(q),
  );
  return (
    <>
      {detail ? (
        <>
          <button onClick={() => setDetail(null)}>
            <ArrowLeft size={16} />
            목록으로
          </button>
          <section className="panel activity-detail">
            <span className="badge purple">{detail.type}</span>
            <h1>{detail.title}</h1>
            {detail.imageUrl && (
              <img
                className="activity-poster"
                src={detail.imageUrl}
                alt={detail.title}
              />
            )}
            <dl>
              <dt>분야</dt>
              <dd>
                {detail.field} / {detail.subfield}
              </dd>
              <dt>대상</dt>
              <dd>{detail.target}</dd>
              <dt>주최</dt>
              <dd>{detail.host}</dd>
              <dt>마감</dt>
              <dd>{detail.deadline}</dd>
              <dt>지역</dt>
              <dd>{detail.region}</dd>
            </dl>
            <p className="description">{detail.summary}</p>
            <div className="button-row">
              <button
                className="outline"
                onClick={async () => {
                  if (!user) {
                    login();
                    return;
                  }
                  try {
                    await saves.toggle("ACTIVITY", detail.id);
                  } catch (e) {
                    setMsg(e.message);
                  }
                }}
              >
                <Bookmark size={17} />
                {saves.has("ACTIVITY", detail.id) ? "관심 저장됨" : "관심 저장"}
              </button>
              {detail.sourceUrl?.startsWith("https://") && (
                <a
                  className="primary link-button"
                  href={detail.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  공식 안내 · 지원
                </a>
              )}
              <button
                className="primary"
                onClick={() => (user ? createTeam(detail) : login())}
              >
                <Users size={17} />이 활동으로 팀 만들기
              </button>
            </div>
            <Banner text={msg} />
          </section>
        </>
      ) : (
        <>
          <Title description="관심 분야에 맞는 국내 공모전과 활동을 찾아보세요.">
            공모전 · 이벤트
          </Title>
          <div className="toolbar">
            <div className="tabs">
              {["전체", "공모전", "대외활동", "이벤트"].map((t) => (
                <button
                  className={type === t ? "selected" : ""}
                  key={t}
                  onClick={() => setType(t)}
                >
                  {t}
                </button>
              ))}
            </div>
            <button
              className={recommended ? "primary" : "outline"}
              onClick={() => (user ? setRecommended(!recommended) : login())}
            >
              맞춤 추천
            </button>
          </div>
          <div className="filterbar">
            <Filter options={fields} value={cat} onChange={setCat} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="활동명, 키워드 검색"
            />
          </div>
          {recommended && (
            <Banner
              text={
                rec.error ||
                rec.data?.message ||
                (rec.data?.engine === "AI"
                  ? "AI가 학과·관심분야와 활동 설명을 비교한 순서예요."
                  : "추천 목록을 불러오는 중…")
              }
            />
          )}
          <div className="cards">
            {filtered.map((i) => (
              <button
                className="panel activity-card"
                key={i.id}
                onClick={() => setDetail(i)}
              >
                {i.imageUrl ? (
                  <img
                    className="product-photo"
                    src={i.imageUrl}
                    alt={i.title}
                  />
                ) : (
                  <div className="activity-art">
                    <Trophy size={40} />
                  </div>
                )}
                <span className="badge purple">{i.type}</span>
                <h3>{i.title}</h3>
                <p>{i.summary.slice(0, 100)}</p>
                <small>{i.deadline} 마감</small>
                {recommended && (
                  <p className="caption">
                    {i.reason} · {Number(i.matchScore).toFixed(3)}
                  </p>
                )}
              </button>
            ))}
          </div>
          {!filtered.length && <Empty />}
        </>
      )}
    </>
  );
}
export function TeamsFull({
  items,
  user,
  login,
  refresh,
  activity,
  initialId,
}) {
  const [create, setCreate] = useState(!!activity),
    [selected, setSelected] = useState(initialId || null),
    [roles, setRoles] = useState([""]),
    [msg, setMsg] = useState(""),
    [manage, setManage] = useState(false);
  const t = items.find((t) => t.id === selected),
    applications = useLoad(user ? "/applications" : null, [items]),
    applicants = useLoad(
      manage && selected ? "/teams/" + selected + "/applicants" : null,
    );
  const mine = applications.data?.find((x) => x.teamId === selected);
  const action = async (fn) => {
    setMsg("");
    try {
      await fn();
    } catch (e) {
      setMsg(e.message);
    }
  };
  if (create)
    return (
      <>
        <Title description="분야에 관계없이 필요한 모집 역할을 직접 입력하세요.">
          팀 만들기
        </Title>
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            const b = Object.fromEntries(new FormData(e.currentTarget));
            action(async () => {
              const saved = await api("/teams", {
                method: "POST",
                body: {
                  ...b,
                  deadline: b.deadline || null,
                  opportunityId: activity?.id || null,
                  recruitCount: Number(b.recruitCount),
                  roles,
                },
              });
              refresh();
              setSelected(saved.id);
              setCreate(false);
            });
          }}
        >
          {activity && (
            <p className="badge purple">연결된 활동: {activity.title}</p>
          )}
          <Field label="팀 이름">
            <input
              name="title"
              defaultValue={activity ? activity.title + " 팀 모집" : ""}
              maxLength={100}
              required
            />
          </Field>
          <Field label="소개">
            <textarea name="content" rows={5} maxLength={3000} required />
          </Field>
          <div className="two">
            <Field label="모집 인원">
              <input
                name="recruitCount"
                type="number"
                min={1}
                max={100}
                defaultValue={3}
                required
              />
            </Field>
            <Field label="모집 마감일">
              <input type="date" name="deadline" />
            </Field>
          </div>
          <Field label="모집 역할">
            {roles.map((r, i) => (
              <div className="role-row" key={i}>
                <span>{i + 1}.</span>
                <input
                  value={r}
                  onChange={(e) =>
                    setRoles(
                      roles.map((v, j) => (j === i ? e.target.value : v)),
                    )
                  }
                  maxLength={50}
                  placeholder="예: 기획, 서비스, 발표, 디자인"
                  required
                />
                {roles.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setRoles(roles.filter((_, j) => j !== i))}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            ))}
          </Field>
          <button
            type="button"
            className="outline"
            disabled={roles.length >= 20}
            onClick={() => setRoles([...roles, ""])}
          >
            <Plus size={16} />
            역할 추가
          </button>
          <Banner text={msg} />
          <div className="form-actions">
            <button type="button" onClick={() => setCreate(false)}>
              취소
            </button>
            <button className="primary">팀 등록</button>
          </div>
        </form>
      </>
    );
  if (t)
    return (
      <>
        <button
          onClick={() => {
            setSelected(null);
            setManage(false);
          }}
        >
          <ArrowLeft size={17} />팀 목록
        </button>
        <div className="panel">
          <span className="badge">
            {t.status === "CLOSED" ? "모집 마감" : "팀 모집"}
          </span>
          <h1>{t.title}</h1>
          <p className="description">{t.content}</p>
          <p>
            모집 {t.recruitCount}명 · {t.deadline || "마감일 미정"}
          </p>
          <div className="chips">
            {t.roles.split("|").map((r) => (
              <span className="badge" key={r}>
                {r}
              </span>
            ))}
          </div>
          {user?.id === t.leaderId ? (
            <div className="button-row">
              <button className="primary" onClick={() => setManage(true)}>
                지원자 관리
              </button>
              <button
                className="outline"
                disabled={t.status === "CLOSED"}
                onClick={() =>
                  action(async () => {
                    await api("/teams/" + t.id + "/close", { method: "POST" });
                    refresh();
                  })
                }
              >
                모집 마감
              </button>
            </div>
          ) : mine ? (
            <>
              <p>
                내 지원 상태:{" "}
                {
                  { PENDING: "검토 중", ACCEPTED: "승인", REJECTED: "거절" }[
                    mine.status
                  ]
                }
              </p>
              <button
                className="outline"
                onClick={() =>
                  action(async () => {
                    await api("/team-members/" + mine.id, { method: "DELETE" });
                    applications.reload();
                  })
                }
              >
                지원 취소
              </button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!user) {
                  login();
                  return;
                }
                const b = Object.fromEntries(new FormData(e.currentTarget));
                action(async () => {
                  await api("/teams/" + t.id + "/apply", {
                    method: "POST",
                    body: b,
                  });
                  applications.reload();
                  setMsg("지원이 접수됐어요.");
                });
              }}
            >
              <Field label="지원 역할">
                <select name="role">
                  {t.roles.split("|").map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </Field>
              <Field label="자기소개">
                <textarea name="introduction" maxLength={2000} rows={4} />
              </Field>
              <button className="primary" disabled={t.status === "CLOSED"}>
                지원하기
              </button>
            </form>
          )}
          <Banner text={msg} />
        </div>
        {manage && (
          <section className="panel">
            <h2>지원자 관리</h2>
            <Banner text={applicants.error} />
            {(applicants.data || []).map(({ application: m, name }) => (
              <article className="applicant" key={m.id}>
                <div>
                  <b>
                    {name} · {m.selectedRole}
                  </b>
                  <p>{m.introduction || "자기소개 없음"}</p>
                  <small>
                    {
                      {
                        PENDING: "검토 중",
                        ACCEPTED: "승인",
                        REJECTED: "거절",
                      }[m.status]
                    }
                  </small>
                </div>
                {m.status === "PENDING" && (
                  <div className="button-row">
                    {[
                      ["ACCEPTED", "승인"],
                      ["REJECTED", "거절"],
                    ].map(([status, label]) => (
                      <button
                        className="outline"
                        key={status}
                        onClick={() =>
                          action(async () => {
                            await api("/team-members/" + m.id, {
                              method: "PUT",
                              body: { status },
                            });
                            applicants.reload();
                          })
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </article>
            ))}
            {!applicants.data?.length && <Empty text="아직 지원자가 없어요." />}
          </section>
        )}
      </>
    );
  return (
    <>
      <Title
        description="함께할 팀원을 만나보세요."
        actions={
          <button
            className="primary"
            onClick={() => (user ? setCreate(true) : login())}
          >
            <Plus size={16} />팀 만들기
          </button>
        }
      >
        팀 모집
      </Title>
      <div className="cards">
        {items.map((t) => (
          <button
            className="panel activity-card"
            key={t.id}
            onClick={() => setSelected(t.id)}
          >
            <span className="badge">
              {t.status === "CLOSED" ? "마감" : "모집 중"}
            </span>
            <h3>{t.title}</h3>
            <p>{t.content.slice(0, 100)}</p>
            <small>
              {t.roles.split("|").join(" · ")} / {t.recruitCount}명
            </small>
          </button>
        ))}
      </div>
      {!items.length && <Empty />}
    </>
  );
}
export function ChatFull({ user, roomId }) {
  const [selected, setSelected] = useState(roomId || null),
    [msg, setMsg] = useState(""),
    [text, setText] = useState(""),
    [busy, setBusy] = useState(false);
  const rooms = useLoad("/rooms"),
    messages = useLoad(selected ? "/rooms/" + selected + "/messages" : null);
  const room = rooms.data?.find((x) => x.room.id === selected);
  useEffect(() => {
    const s = new EventSource("/api/events");
    const update = () => {
      rooms.reload();
      messages.reload();
    };
    s.addEventListener("update", update);
    const timer = setInterval(update, 15000);
    return () => {
      s.close();
      clearInterval(timer);
    };
  }, [selected]);
  return (
    <>
      <Title description="같은 캠퍼스에서 안전하게 이야기 나눠요.">채팅</Title>
      <Banner text={msg || rooms.error || messages.error} />
      <div className="chat-layout panel">
        <div className="room-list">
          {(rooms.data || []).map((x) => (
            <button
              className={selected === x.room.id ? "selected" : ""}
              key={x.room.id}
              onClick={() => setSelected(x.room.id)}
            >
              <span className="avatar">{x.otherName.slice(0, 1)}</span>
              <span>
                <b>{x.otherName}</b>
                <small>
                  {x.room.kind === "PRODUCT" ? "중고거래" : "분실물"} 대화
                </small>
              </span>
              {x.unread > 0 && <i className="badge">{x.unread}</i>}
            </button>
          ))}
          {!rooms.data?.length && (
            <Empty text="상품·분실물 상세에서 채팅을 시작해보세요." />
          )}
        </div>
        <div className="conversation">
          {room ? (
            <>
              <div className="chat-heading">
                <b>{room.otherName}</b>
                <button
                  className="text-button"
                  onClick={async () => {
                    if (
                      !confirm(
                        "이 사용자를 차단할까요? 설정에서 해제할 수 있어요.",
                      )
                    )
                      return;
                    try {
                      await api("/blocks/" + room.otherId, { method: "POST" });
                      setMsg("사용자를 차단했어요.");
                    } catch (e) {
                      setMsg(e.message);
                    }
                  }}
                >
                  차단
                </button>
              </div>
              <div className="messages">
                {(messages.data || []).map((m) => (
                  <div
                    key={m.id}
                    className={
                      "bubble-row " + (m.senderId === user.id ? "mine" : "")
                    }
                  >
                    <div className="bubble">
                      {m.message}
                      <small>
                        {m.sentAt?.slice(11, 16)}{" "}
                        {m.senderId === user.id &&
                          (m.readFlag ? "읽음" : "안 읽음")}
                      </small>
                      {m.senderId === user.id && (
                        <button
                          aria-label="메시지 삭제"
                          onClick={async () => {
                            try {
                              await api("/messages/" + m.id, {
                                method: "DELETE",
                              });
                              messages.reload();
                            } catch (e) {
                              setMsg(e.message);
                            }
                          }}
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <form
                className="chat-input"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!text.trim()) return;
                  setBusy(true);
                  try {
                    await api("/rooms/" + selected + "/messages", {
                      method: "POST",
                      body: { text },
                    });
                    setText("");
                    messages.reload();
                    rooms.reload();
                    setMsg("");
                  } catch (e) {
                    setMsg(e.message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="메시지를 입력하세요"
                  maxLength={2000}
                />
                <button className="primary" disabled={busy}>
                  <Send size={17} />
                  전송
                </button>
              </form>
            </>
          ) : (
            <Empty text="대화를 선택해주세요." />
          )}
        </div>
      </div>
    </>
  );
}
export function SavedFull({
  user,
  products,
  activities,
  goProduct,
  goActivity,
}) {
  const r = useLoad("/bookmarks"),
    [tab, setTab] = useState("PRODUCT");
  const options = {
    PRODUCT: "찜한 상품",
    CART: "장바구니",
    ACTIVITY: "관심 활동",
  };
  return (
    <>
      <Title>내 저장 목록</Title>
      <div className="tabs">
        {Object.entries(options).map(([k, v]) => (
          <button
            key={k}
            className={tab === k ? "selected" : ""}
            onClick={() => setTab(k)}
          >
            {v}
          </button>
        ))}
      </div>
      <Banner text={r.error} />
      <section className="panel">
        {(r.data || [])
          .filter((b) => b.kind === tab)
          .map((b) => {
            const x = (tab === "ACTIVITY" ? activities : products).find(
              (x) => x.id === b.targetId,
            );
            return (
              <div className="applicant" key={b.id}>
                <button
                  onClick={() =>
                    x &&
                    (tab === "ACTIVITY" ? goActivity(x.id) : goProduct(x.id))
                  }
                >
                  {x?.title || "삭제된 항목"}{" "}
                  <small>
                    {x?.price != null ? x.price.toLocaleString() + "원" : ""}
                  </small>
                </button>
                <button
                  onClick={async () => {
                    await api("/bookmarks/" + b.id, { method: "DELETE" });
                    r.reload();
                  }}
                >
                  삭제
                </button>
              </div>
            );
          })}
        {!r.data?.some((b) => b.kind === tab) && <Empty />}
      </section>
    </>
  );
}
export function SupportFull({ user, login, initial = "NOTICE" }) {
  const [tab, setTab] = useState(initial),
    [msg, setMsg] = useState("");
  const articles = useLoad("/support"),
    inquiries = useLoad(user ? "/inquiries" : null);
  return (
    <>
      <Title description="궁금한 점을 확인하고 문의해주세요.">지원</Title>
      <div className="tabs">
        {[
          ["NOTICE", "공지사항"],
          ["FAQ", "자주 묻는 질문"],
          ["WRITE", "문의하기"],
          ["HISTORY", "문의 내역"],
        ].map(([k, v]) => (
          <button
            key={k}
            className={tab === k ? "selected" : ""}
            onClick={() => setTab(k)}
          >
            {v}
          </button>
        ))}
      </div>
      <Banner text={msg || articles.error || inquiries.error} />
      {["NOTICE", "FAQ"].includes(tab) ? (
        <div className="panel">
          {(articles.data || [])
            .filter((x) => x.kind === tab)
            .map((x) => (
              <details className="support-item" key={x.id}>
                <summary>
                  {x.title}
                  <small>{x.createdAt.slice(0, 10)}</small>
                </summary>
                <p className="description">{x.content}</p>
              </details>
            ))}
        </div>
      ) : !user ? (
        <div className="panel">
          <p>로그인 후 이용할 수 있어요.</p>
          <button className="primary" onClick={login}>
            로그인
          </button>
        </div>
      ) : tab === "WRITE" ? (
        <form
          className="panel"
          onSubmit={async (e) => {
            e.preventDefault();
            const b = Object.fromEntries(new FormData(e.currentTarget));
            try {
              await api("/inquiries", { method: "POST", body: b });
              setMsg("문의가 접수됐어요.");
              setTab("HISTORY");
              inquiries.reload();
            } catch (e) {
              setMsg(e.message);
            }
          }}
        >
          <Field label="제목">
            <input name="title" required maxLength={100} />
          </Field>
          <Field label="문의 내용">
            <textarea name="content" rows={8} maxLength={4000} required />
          </Field>
          <button className="primary">문의 보내기</button>
        </form>
      ) : (
        <div className="panel">
          {(inquiries.data || []).map((x) => (
            <details className="support-item" key={x.id}>
              <summary>
                {x.title}
                <span className="badge">
                  {x.status === "ANSWERED" ? "답변 완료" : "답변 대기"}
                </span>
              </summary>
              <p className="description">{x.content}</p>
              {x.answer && (
                <div className="tip">
                  <b>답변</b>
                  <p className="description">{x.answer}</p>
                </div>
              )}
            </details>
          ))}
          {!inquiries.data?.length && <Empty text="문의 내역이 없어요." />}
        </div>
      )}
    </>
  );
}
export function SettingsFull({ user, onUser, logout, inquiries }) {
  const blocks = useLoad("/blocks"),
    [msg, setMsg] = useState(""),
    [mail, setMail] = useState(""),
    [prefs, setPrefs] = useState(user);
  const submit = async (path, b, update = false) => {
    setMsg("");
    try {
      const u = await api(path, { method: "PUT", body: b });
      if (update) onUser(u);
      setMsg("변경사항을 저장했어요.");
    } catch (e) {
      setMsg(e.message);
    }
  };
  return (
    <>
      <Title>설정</Title>
      <Banner text={msg} />
      <div className="profile-layout">
        <div>
          <section className="panel">
            <h3>알림 설정</h3>
            {[
              ["notifyChat", "채팅 알림"],
              ["notifyMatch", "분실물 매칭 알림"],
              ["notifyActivity", "관심 활동 · 마감 알림"],
            ].map(([k, v]) => (
              <label className="toggle-row" key={k}>
                {v}
                <input
                  type="checkbox"
                  checked={prefs[k] ?? true}
                  onChange={(e) =>
                    setPrefs({ ...prefs, [k]: e.target.checked })
                  }
                />
              </label>
            ))}
            <button
              className="primary"
              onClick={() => submit("/preferences", prefs, true)}
            >
              설정 저장
            </button>
          </section>
          <form
            className="panel"
            onSubmit={(e) => {
              e.preventDefault();
              submit(
                "/me/password",
                Object.fromEntries(new FormData(e.currentTarget)),
              );
            }}
          >
            <h3>비밀번호 변경</h3>
            <Field label="현재 비밀번호">
              <input name="currentPassword" type="password" required />
            </Field>
            <Field label="새 비밀번호">
              <input
                name="password"
                type="password"
                placeholder="영문·숫자·@!# 사용, 7~13자"
                required
              />
            </Field>
            <Field label="새 비밀번호 재확인">
              <input name="passwordConfirm" type="password" required />
            </Field>
            <button className="outline">비밀번호 변경</button>
          </form>
          <form
            className="panel"
            onSubmit={(e) => {
              e.preventDefault();
              submit(
                "/me/email",
                {
                  ...Object.fromEntries(new FormData(e.currentTarget)),
                  email: mail,
                },
                true,
              );
            }}
          >
            <h3>이메일 변경</h3>
            <p>현재 이메일: {user.email}</p>
            <Field label="변경할 이메일">
              <input
                type="email"
                value={mail}
                onChange={(e) => setMail(e.target.value)}
                required
              />
            </Field>
            <button
              className="outline"
              type="button"
              onClick={async () => {
                try {
                  const x = await api("/auth/email-code", {
                    method: "POST",
                    body: { email: mail, purpose: "CHANGE" },
                  });
                  setMsg(x.message);
                } catch (e) {
                  setMsg(e.message);
                }
              }}
            >
              인증번호 보내기
            </button>
            <Field label="인증번호">
              <input name="code" inputMode="numeric" required />
            </Field>
            <button className="primary">이메일 변경</button>
          </form>
        </div>
        <div>
          <section className="panel">
            <h3>차단 관리</h3>
            {(blocks.data || []).map((b) => (
              <div className="applicant" key={b.id}>
                <b>{b.name}</b>
                <button
                  className="outline"
                  onClick={async () => {
                    try {
                      await api("/blocks/" + b.id, { method: "DELETE" });
                      blocks.reload();
                    } catch (e) {
                      setMsg(e.message);
                    }
                  }}
                >
                  해제
                </button>
              </div>
            ))}
            {!blocks.data?.length && <p>차단한 사용자가 없어요.</p>}
          </section>
          <section className="panel">
            <h3>문의 내역</h3>
            <button className="outline" onClick={inquiries}>
              내 문의 확인
            </button>
          </section>
          <section className="panel">
            <button className="outline" onClick={logout}>
              로그아웃
            </button>
            <button
              className="danger"
              onClick={async () => {
                const password = prompt(
                  "탈퇴하려면 현재 비밀번호를 입력해주세요.",
                );
                if (!password || !confirm("회원탈퇴를 진행할까요?")) return;
                try {
                  await api("/me/withdraw", {
                    method: "POST",
                    body: { password },
                  });
                  onUser(null);
                } catch (e) {
                  setMsg(e.message);
                }
              }}
            >
              회원탈퇴
            </button>
          </section>
        </div>
      </div>
    </>
  );
}
export function Recovery({ go }) {
  const [mode, setMode] = useState("RESET"),
    [email, setEmail] = useState(""),
    [msg, setMsg] = useState("");
  return (
    <div className="auth-card">
      <h1>계정 찾기</h1>
      <div className="tabs">
        <button onClick={() => setMode("RESET")}>비밀번호 재설정</button>
        <button onClick={() => setMode("FIND")}>아이디 찾기</button>
      </div>
      <Field label="가입 이메일">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </Field>
      <button
        className="outline"
        onClick={async () => {
          try {
            setMsg(
              (
                await api("/auth/email-code", {
                  method: "POST",
                  body: { email, purpose: mode },
                })
              ).message,
            );
          } catch (e) {
            setMsg(e.message);
          }
        }}
      >
        인증번호 전송
      </button>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const b = {
            ...Object.fromEntries(new FormData(e.currentTarget)),
            email,
          };
          try {
            const d = await api(
              mode === "RESET" ? "/auth/reset-password" : "/auth/find-id",
              { method: "POST", body: b },
            );
            setMsg(
              mode === "RESET"
                ? "비밀번호를 변경했어요. 로그인해주세요."
                : "아이디: " + d.username,
            );
          } catch (e) {
            setMsg(e.message);
          }
        }}
      >
        <Field label="인증번호">
          <input name="code" required />
        </Field>
        {mode === "RESET" && (
          <>
            <Field label="새 비밀번호">
              <input name="password" type="password" required />
            </Field>
            <Field label="새 비밀번호 확인">
              <input name="passwordConfirm" type="password" required />
            </Field>
          </>
        )}
        <button className="primary full">확인</button>
      </form>
      <Banner text={msg} />
      <button onClick={() => go("login")}>로그인으로</button>
    </div>
  );
}
export function HomeExtras({ user, go }) {
  const kw = useLoad("/popular-keywords"),
    rec = useLoad(user ? "/recommendations" : null);
  return (
    <>
      {user && (
        <section className="panel">
          <h3>나에게 맞는 활동</h3>
          <small>
            {rec.data?.engine === "AI"
              ? "AI 의미 분석 추천"
              : rec.data?.engine === "RULES"
                ? "키워드 추천"
                : "관심분야를 설정해보세요"}
          </small>
          {rec.data?.items?.slice(0, 3).map((x) => (
            <button
              key={x.activity.id}
              className="activity-row"
              onClick={() => go("opps", x.activity.id)}
            >
              <b>{x.activity.title}</b>
              <small>{x.activity.deadline}</small>
            </button>
          ))}
        </section>
      )}
      <section className="panel">
        <h3>오늘 인기 검색어</h3>
        <small>오늘 실제 검색 횟수 기준 · 한국 시간</small>
        <div className="chips">
          {kw.data?.map((x, i) => (
            <button key={x.keyword} onClick={() => go("keyword", x.keyword)}>
              <b>{i + 1}</b>
              {x.keyword}
              <small>{x.count}</small>
            </button>
          ))}
        </div>
        {!kw.data?.length && (
          <p className="caption">아직 검색 기록이 없어요.</p>
        )}
      </section>
    </>
  );
}
export function LostExtras({ item, user, chat, login, open, remove }) {
  const [ai, setAi] = useState(null),
    [busy, setBusy] = useState(false),
    [msg, setMsg] = useState("");
  return (
    <>
      <div className="button-row">
        {user?.id !== item.userId && (
          <>
            <button
              className="primary"
              onClick={() => {
                if (!user) {
                  login();
                  return;
                }
                chat("LOST", item.id).catch((e) => setMsg(e.message));
              }}
            >
              <MessageCircle size={17} />
              작성자와 채팅
            </button>
            <button
              className="outline"
              onClick={async () => {
                if (!user) {
                  login();
                  return;
                }
                const reason = prompt("신고 사유");
                if (!reason) return;
                try {
                  await api("/reports", {
                    method: "POST",
                    body: { targetType: "LOST", targetId: item.id, reason },
                  });
                  setMsg("신고를 접수했어요.");
                } catch (e) {
                  setMsg(e.message);
                }
              }}
            >
              신고
            </button>
          </>
        )}
        {user?.id === item.userId && item.imageUrl && (
          <button
            className="outline"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                setAi(await api("/lost/" + item.id + "/ai-matches"));
              } catch (e) {
                setMsg(e.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "사진을 비교하고 있어요…" : "AI로 비슷한 사진 찾기"}
          </button>
        )}
      </div>
      {user?.id === item.userId && (
        <button
          className="text-button"
          onClick={async () => {
            if (confirm("이 게시글을 삭제할까요?"))
              try {
                await remove();
              } catch (e) {
                setMsg(e.message);
              }
          }}
        >
          게시글 삭제
        </button>
      )}
      <Banner text={msg || ai?.message} />
      {ai?.items?.length > 0 && (
        <section className="panel">
          <h3>AI 사진 유사도 순위</h3>
          <div className="cards">
            {ai.items.map((x) => (
              <button
                className="activity-card"
                key={x.item.id}
                onClick={() => open(x.item)}
              >
                <img
                  className="product-photo"
                  src={x.item.imageUrl}
                  alt={x.item.title}
                />
                <h3>{x.item.title}</h3>
                <small>유사도 {x.score.toFixed(3)}</small>
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
export function AdminFull({ refresh }) {
  const [tab, setTab] = useState("inquiries"),
    [msg, setMsg] = useState(""),
    [image, setImage] = useState("");
  const inquiries = useLoad("/admin/inquiries"),
    reports = useLoad("/admin/reports");
  const submit = async (path, body) => {
    try {
      await api(path, { method: "POST", body });
      setMsg("등록했어요.");
      refresh();
    } catch (e) {
      setMsg(e.message);
    }
  };
  return (
    <>
      <Title>운영 관리</Title>
      <div className="tabs">
        {[
          ["inquiries", "문의 답변"],
          ["activity", "활동 등록"],
          ["support", "공지·FAQ"],
          ["reports", "신고 관리"],
        ].map(([k, v]) => (
          <button
            className={tab === k ? "selected" : ""}
            key={k}
            onClick={() => setTab(k)}
          >
            {v}
          </button>
        ))}
      </div>
      <Banner text={msg || inquiries.error || reports.error} />
      {tab === "inquiries" && (
        <section className="panel">
          {inquiries.data?.map((x) => (
            <form
              className="support-item"
              key={x.id}
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await api("/admin/inquiries/" + x.id, {
                    method: "PUT",
                    body: Object.fromEntries(new FormData(e.currentTarget)),
                  });
                  inquiries.reload();
                } catch (e) {
                  setMsg(e.message);
                }
              }}
            >
              <h3>{x.title}</h3>
              <p>{x.content}</p>
              <textarea name="answer" required defaultValue={x.answer || ""} />
              <button className="primary">답변 저장</button>
            </form>
          ))}
        </section>
      )}
      {tab === "activity" && (
        <section className="panel">
          <h3>외부 공고 가져오기</h3>
          <p className="muted">
            연결된 공급처에서 국내 공고를 수집하거나 JSON 파일을 가져올 수
            있어요.
          </p>
          <div className="button-row">
            <button
              className="outline"
              onClick={async () => {
                try {
                  const r = await api("/admin/feed/sync", { method: "POST" });
                  setMsg(
                    `새 공고 ${r.added}개, 갱신 ${r.updated}개, 제외 ${r.skipped}개`,
                  );
                  refresh();
                } catch (e) {
                  setMsg(e.message);
                }
              }}
            >
              공고 수집
            </button>
            <label className="outline">
              JSON 파일 가져오기
              <input
                type="file"
                accept="application/json,.json"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    if (f.size > 2000000)
                      throw new Error("2MB 이하 파일을 선택해주세요.");
                    const r = await api("/admin/feed/import", {
                      method: "POST",
                      body: JSON.parse(await f.text()),
                    });
                    setMsg(
                      `새 공고 ${r.added}개, 갱신 ${r.updated}개, 제외 ${r.skipped}개`,
                    );
                    refresh();
                  } catch (err) {
                    setMsg(err.message);
                  }
                }}
              />
            </label>
          </div>
        </section>
      )}
      {tab === "activity" && (
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            submit("/admin/opportunities", {
              ...Object.fromEntries(new FormData(e.currentTarget)),
              imageUrl: image,
            });
          }}
        >
          <Photo value={image} onChange={setImage} />
          <Field label="활동명">
            <input name="title" required maxLength={100} />
          </Field>
          <div className="two">
            <Field label="종류">
              <select name="type">
                {["공모전", "대외활동", "이벤트"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </Field>
            <Field label="마감일">
              <input type="date" name="deadline" required />
            </Field>
          </div>
          <div className="two">
            <Field label="대분류">
              <select name="field">
                {Object.keys(fields).map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </Field>
            <Field label="소분류">
              <input name="subfield" />
            </Field>
          </div>
          {[
            ["target", "참여 대상"],
            ["relatedDepartment", "관련 학과 (전체 가능)"],
            ["region", "국내 지역"],
            ["host", "주최"],
            ["skills", "관련 키워드"],
            ["sourceUrl", "공식 HTTPS 링크"],
          ].map(([k, v]) => (
            <Field key={k} label={v}>
              <input name={k} />
            </Field>
          ))}
          <Field label="상세 내용">
            <textarea name="summary" rows={7} required maxLength={3000} />
          </Field>
          <button className="primary">국내 활동 등록</button>
        </form>
      )}
      {tab === "support" && (
        <form
          className="panel"
          onSubmit={(e) => {
            e.preventDefault();
            submit(
              "/admin/support",
              Object.fromEntries(new FormData(e.currentTarget)),
            );
          }}
        >
          <Field label="종류">
            <select name="kind">
              <option value="NOTICE">공지사항</option>
              <option value="FAQ">FAQ</option>
            </select>
          </Field>
          <Field label="제목">
            <input name="title" required maxLength={100} />
          </Field>
          <Field label="내용">
            <textarea name="content" rows={8} required maxLength={6000} />
          </Field>
          <button className="primary">등록</button>
        </form>
      )}
      {tab === "reports" && (
        <section className="panel">
          {reports.data?.map((r) => (
            <div className="support-item" key={r.id}>
              <b>
                {r.targetType} #{r.targetId}
              </b>
              <p>{r.reason}</p>
              <small>{r.status}</small>
              <div className="button-row">
                {[
                  ["RESOLVED", "처리 완료"],
                  ["DISMISSED", "기각"],
                ].map(([status, label]) => (
                  <button
                    key={status}
                    className="outline"
                    onClick={async () => {
                      try {
                        await api("/admin/reports/" + r.id, {
                          method: "PUT",
                          body: { status },
                        });
                        reports.reload();
                      } catch (e) {
                        setMsg(e.message);
                      }
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

export function SearchFull({ query, data, visit, open }) {
  const text = query.trim().toLowerCase();
  const groups = [
    ["중고거래", "market", data.products],
    ["분실·습득물", "lost", data.lost],
    ["공모전·이벤트", "opps", data.opps],
    ["팀 모집", "teams", data.teams],
  ];
  return (
    <>
      <Title description={`“${query}” 검색 결과`}>통합 검색</Title>
      {!text ? (
        <Empty text="검색어를 입력해주세요." />
      ) : (
        groups.map(([name, page, items]) => {
          const found = items.filter((x) =>
            [x.title, x.description, x.summary, x.content, x.category, x.field]
              .join(" ")
              .toLowerCase()
              .includes(text),
          );
          return (
            <section className="panel search-group" key={page}>
              <h3>
                {name} <span className="badge">{found.length}</span>
              </h3>
              {found.map((x) => (
                <button
                  className="activity-row"
                  key={x.id}
                  onClick={() =>
                    page === "lost" ? open(x) : visit(page, x.id)
                  }
                >
                  <b>{x.title}</b>
                  <small>
                    {x.price != null
                      ? x.price.toLocaleString() + "원"
                      : x.deadline || x.category || ""}
                  </small>
                </button>
              ))}
              {!found.length && <p className="muted">검색 결과가 없어요.</p>}
            </section>
          );
        })
      )}
    </>
  );
}
export function CampusMap({ university }) {
  const config = useLoad("/public-config");
  if (!university) return null;
  return (
    <section className="panel">
      <h3>캠퍼스 지도</h3>
      <p>{university}</p>
      {config.data?.mapsEmbedKey ? (
        <iframe
          title={university + " 캠퍼스 지도"}
          className="campus-map"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
          src={
            "https://www.google.com/maps/embed/v1/place?key=" +
            encodeURIComponent(config.data.mapsEmbedKey) +
            "&q=" +
            encodeURIComponent(university) +
            "&language=ko"
          }
        />
      ) : (
        <div className="map-card">
          <p>학교 위치를 확인해보세요.</p>
          <a
            href={
              "https://map.naver.com/p/search/" + encodeURIComponent(university)
            }
            target="_blank"
            rel="noreferrer"
          >
            {university} 지도 열기
          </a>
        </div>
      )}
    </section>
  );
}
