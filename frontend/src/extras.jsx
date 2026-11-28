import React, { useState, useEffect, useCallback } from "react";
import { api } from "./client";
import ProductEditor from "./ProductEditor";
import ChatEnhanced from "./ChatEnhanced";
import {
  Plus,
  X,
  Search,
  MessageCircle,
  Heart,
  ShoppingCart,
  ShoppingBag,
  Bookmark,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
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
  UserRound,
  KeyRound,
  Mail,
  CheckCircle2,
  CalendarDays,
  LifeBuoy,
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
    "티셔츠",
    "후드티",
    "맨투맨",
    "셔츠",
    "니트",
    "청바지",
    "슬랙스",
    "반바지",
    "트레이닝 바지",
    "자켓",
    "코트",
    "패딩",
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
export function Photo({ value, onChange, onBusyChange, disabled = false, deleteMode = "below" }) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const picker = (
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
        disabled={busy || disabled}
        aria-label="사진 추가"
        onChange={async (e) => {
          if (!e.target.files[0]) return;
          setBusy(true);
          onBusyChange?.(true);
          setError("");
          try {
            const b = new FormData();
            b.append("file", e.target.files[0]);
            onChange((await api("/uploads", { method: "POST", body: b })).url);
          } catch (e) {
            setError(e.message);
          } finally {
            e.target.value = "";
            setBusy(false);
            onBusyChange?.(false);
          }
        }}
      />
    </div>
  );
  return (
    <>
      {value && deleteMode === "corner" ? (
        <div className="photo-corner-wrap">
          {picker}
          <button className="photo-remove-corner" type="button" aria-label="사진 삭제" title="사진 삭제" disabled={busy || disabled} onClick={() => onChange("")}>
            <X size={15} />
          </button>
        </div>
      ) : picker}
      {value && deleteMode !== "corner" && (
        <button type="button" disabled={busy || disabled} onClick={() => onChange("")}>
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
export function MarketFull({ items, user, refresh, login, chat, initialId, startCreate = false }) {
  const [selected, setSelected] = useState(initialId || null),
    [edit, setEdit] = useState(false),
    [create, setCreate] = useState(startCreate),
    [q, setQ] = useState(""),
    [cat, setCat] = useState(""),
    [sort, setSort] = useState("recent"),
    [message, setMessage] = useState("");
  const [photoIndex, setPhotoIndex] = useState(0);
  const [buyOpen, setBuyOpen] = useState(false);
  const [checkoutShipping, setCheckoutShipping] = useState("");
  const [checkoutRecipient, setCheckoutRecipient] = useState("");
  const [checkoutPhone, setCheckoutPhone] = useState("");
  const [checkoutAddress, setCheckoutAddress] = useState("");
  const [checkoutDetailAddress, setCheckoutDetailAddress] = useState("");
  const [checkoutAgreed, setCheckoutAgreed] = useState(false);
  useEffect(() => {
    setPhotoIndex(0);
    setBuyOpen(false);
    setCheckoutShipping("");
    setCheckoutRecipient("");
    setCheckoutPhone("");
    setCheckoutAddress("");
    setCheckoutDetailAddress("");
    setCheckoutAgreed(false);
  }, [selected]);
  useEffect(() => {
    if (!buyOpen) return;
    const onEscape = (event) => { if (event.key === "Escape") setBuyOpen(false); };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [buyOpen]);
  const detail = useLoad(selected ? "/products/" + selected : null, [items]),
    saves = useSaves(user);
  const p = detail.data?.product;
  const photos = p?.imageUrls?.length ? p.imageUrls : p?.imageUrl ? [p.imageUrl] : [];
  const checkoutOptions = !p ? [] : [
    ...(p.directTrade ? [{ id: "direct", name: "직거래", fee: 0, hint: p.meetingPlace || "판매자와 장소 협의" }] : []),
    ...(p.shipping ? (
      p.shippingIncluded ? [{ id: "included", name: "일반 택배", fee: 0, hint: "배송비 포함 · 무료배송" }] :
      [
        ["regular", "일반 택배", p.shippingFee],
        ["cu", "CU 반값택배", p.cuShippingFee],
        ["gs", "GS 반값택배", p.gsShippingFee],
      ].filter(([, fee]) => fee != null).map(([id, name, fee]) => ({ id, name, fee, hint: "배송비 " + Number(fee).toLocaleString() + "원" }))
    ) : []),
  ];
  const selectedCheckout = checkoutOptions.find((option) => option.id === checkoutShipping) || checkoutOptions[0];
  const checkoutTotal = Number(p?.price || 0) + Number(selectedCheckout?.fee || 0);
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
            <div className="panel detail-grid post-detail-shell market-post-detail">
              <div className="detail-image">
                <div
                  className="market-gallery-main"
                  role="group"
                  aria-label="상품 사진 갤러리"
                  tabIndex={photos.length > 1 ? 0 : undefined}
                  onKeyDown={(event) => {
                    if (photos.length < 2) return;
                    if (event.key === "ArrowLeft") {
                      event.preventDefault();
                      setPhotoIndex((index) => (index - 1 + photos.length) % photos.length);
                    } else if (event.key === "ArrowRight") {
                      event.preventDefault();
                      setPhotoIndex((index) => (index + 1) % photos.length);
                    }
                  }}
                >
                  {photos.length ? (
                    <img
                      src={photos[photoIndex] || photos[0]}
                      className="thumb"
                      alt={`${p.title} 상품 사진 ${photoIndex + 1} / ${photos.length}`}
                    />
                  ) : (
                    <div className="thumb placeholder">
                      <ShoppingCart size={60} />
                    </div>
                  )}
                  {p.status === "SOLD" && <span className="marketplace-sold-overlay" aria-label="판매완료">판매완료</span>}
                  {photos.length > 1 && (
                    <>
                      <button
                        type="button"
                        className="market-gallery-arrow prev"
                        aria-label="이전 상품 사진"
                        onClick={() => setPhotoIndex((index) => (index - 1 + photos.length) % photos.length)}
                      >
                        <ChevronLeft size={22} />
                      </button>
                      <button
                        type="button"
                        className="market-gallery-arrow next"
                        aria-label="다음 상품 사진"
                        onClick={() => setPhotoIndex((index) => (index + 1) % photos.length)}
                      >
                        <ChevronRight size={22} />
                      </button>
                      <span className="market-gallery-count" aria-live="polite">
                        {photoIndex + 1} / {photos.length}
                      </span>
                    </>
                  )}
                </div>
                {photos.length > 1 && (
                  <div className="market-thumbnails" aria-label="상품 사진 미리보기">
                    {photos.map((url, i) => (
                      <button
                        key={`${url}-${i}`}
                        type="button"
                        aria-label={`상품 사진 ${i + 1} 보기`}
                        aria-pressed={photoIndex === i}
                        className={photoIndex === i ? "selected" : ""}
                        onClick={() => setPhotoIndex(i)}
                      >
                        <img src={url} alt={`${p.title} 미리보기 ${i + 1}`} />
                      </button>
                    ))}
                  </div>
                )}
                <section className="market-seller-card" aria-label="판매자 프로필">
                  <div className="market-seller-avatar">
                    {detail.data.sellerImage
                      ? <img src={detail.data.sellerImage} alt="판매자 프로필 사진" />
                      : <UserRound size={25} aria-hidden="true" />}
                  </div>
                  <div className="market-seller-details">
                    <strong>{detail.data.sellerName || "판매자"}</strong>
                    {p.anonymous && <span className="badge muted">익명 게시글</span>}
                    <small>{p.anonymous ? "익명으로 등록된 게시글" : "판매자 프로필"} · 거래 후기 {detail.data.reviews?.length || 0}개</small>
                  </div>
                </section>
              </div>
              <div>
                <span className="badge">{p.category}</span>
                <span className={"marketplace-item-status detail-status " + (p.status === "SOLD" ? "sold" : p.status === "RESERVED" ? "reserved" : "")}>{p.status === "SOLD" ? "판매완료" : p.status === "RESERVED" ? "예약중" : "판매중"}</span>
                <h1>{p.title}</h1>
                <h2>{p.price.toLocaleString()}원</h2>
                <section className="market-product-overview" aria-label="상품 설명">
                  <h3>상품 설명</h3>
                  <div className="market-product-description">
                    <p>{p.description?.trim() || "아직 작성된 상품 설명이 없어요."}</p>
                  </div>
                </section>
                <div className="product-trade-info"><b>거래 방법</b>
                  {p.shipping && <div><strong>택배</strong>{p.shippingIncluded ? <span>배송비 포함 · 무료배송</span> : <div>{[["일반택배", p.shippingFee], ["CU 반값택배", p.cuShippingFee], ["GS 반값택배", p.gsShippingFee]].filter(([,fee]) => fee != null).map(([name,fee]) => <p key={name}>{name} · 배송비 {fee.toLocaleString()}원</p>)}</div>}</div>}
                  {p.directTrade && <div><strong>직거래</strong><span>직거래 장소 · {p.meetingPlace || "채팅으로 협의"}</span></div>}
                  {p.shipping == null && p.directTrade == null && <p>거래 방법은 판매자와 채팅으로 확인해주세요.</p>}
                </div>
                <div className="market-product-facts-section">
                  <h4>상품 상세 정보</h4>
                  <dl className="market-product-facts">
                    <div>
                      <dt>상품 상태</dt>
                      <dd>{p.conditionText || "미입력"}</dd>
                    </div>
                    <div>
                      <dt>카테고리</dt>
                      <dd>{p.category || "미입력"}</dd>
                    </div>
                    {p.sizeText && (
                      <div>
                        <dt>사이즈</dt>
                        <dd>{p.sizeText}</dd>
                      </div>
                    )}
                    <div>
                      <dt>거래 가능 방식</dt>
                      <dd>{p.shipping && p.directTrade ? "택배 · 직거래" : p.shipping ? "택배" : p.directTrade ? "직거래" : "판매자에게 확인"}</dd>
                    </div>
                  </dl>
                </div>
                <span className={"badge " + (p.status === "SOLD" ? "muted" : p.status === "RESERVED" ? "gold" : "")}>
                  {p.status === "SOLD" ? "판매완료" : p.status === "RESERVED" ? "예약중" : "판매중"}
                </span>
                {user?.id === p.sellerId && p.status !== "SOLD" && (
                  <button
                    className="text-button"
                    onClick={() =>
                      safe(async () => {
                        await api("/products/" + p.id + "/status", {
                          method: "PUT",
                          body: { status: p.status === "RESERVED" ? "SELLING" : "RESERVED" },
                        });
                        detail.reload();
                        refresh();
                      })
                    }
                  >
                    {p.status === "RESERVED" ? "판매중으로 변경" : "예약중으로 변경"}
                  </button>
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
                        className="outline"
                        type="button"
                        onClick={() =>
                          user ? safe(() => chat("PRODUCT", p.id)) : login()
                        }
                      >
                        <MessageCircle size={17} />
                        채팅하기
                      </button>
                      <button
                        type="button"
                        className="primary market-buy-button"
                        disabled={p.status !== "SELLING"}
                        onClick={() => user ? setBuyOpen(true) : login()}
                      >
                        <ShoppingBag size={18} />
                        {p.status === "SOLD" ? "판매 완료" : p.status === "RESERVED" ? "예약 중" : "구매하기"}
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
                  <div className="market-complete-action">
                    <p>판매가 끝났다면 구매자를 지정하지 않고 완료 처리할 수 있어요.</p>
                    <button type="button" className="primary" onClick={() => safe(async () => {
                      if (!confirm("이 상품을 판매 완료로 변경할까요? 완료 후에는 판매중으로 되돌릴 수 없어요.")) return;
                      await api("/products/" + p.id + "/complete", { method: "POST", body: {} });
                      detail.reload();
                      refresh();
                    })}>판매 완료로 표시</button>
                    <small>구매자 정보 없이 완료하면 거래 후기는 작성할 수 없어요.</small>
                  </div>
                )}
              </div>
            </div>
            {buyOpen && user && user.id !== p.sellerId && p.status === "SELLING" && (
              <div className="market-purchase-overlay" onClick={() => setBuyOpen(false)}>
                <section
                  className="market-purchase-dialog market-checkout-dialog"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="market-purchase-title"
                  onClick={(event) => event.stopPropagation()}
                >
                  <div className="market-checkout-heading">
                    <div>
                      <span className="market-checkout-eyebrow"><ShoppingBag size={15} /> CAMPUS LINK CHECKOUT</span>
                      <h2 id="market-purchase-title">구매 정보 확인</h2>
                      <p>상품과 거래 방식을 확인하는 구매창이에요.</p>
                    </div>
                    <button type="button" className="market-purchase-close" aria-label="구매창 닫기" onClick={() => setBuyOpen(false)}>
                      <X size={21} />
                    </button>
                  </div>

                  <div className="market-checkout-content">
                    <div className="market-checkout-section">
                      <h3>상품 정보</h3>
                      <div className="market-purchase-summary">
                        {photos.length ? <img src={photos[0]} alt={p.title + " 상품 사진"} /> :
                          <div className="market-purchase-placeholder"><ShoppingCart size={25} /></div>}
                        <div>
                          <strong>{p.title}</strong>
                          <b>{Number(p.price).toLocaleString()}원</b>
                          <span>상품 상태 · {p.conditionText || "상태 미입력"}</span>
                        </div>
                      </div>
                    </div>

                    <div className="market-checkout-section">
                      <h3>거래 방식</h3>
                      {checkoutOptions.length ? (
                        <div className="market-checkout-shipping-list">
                          {checkoutOptions.map((option) => (
                            <label className={"market-checkout-shipping " + (selectedCheckout?.id === option.id ? "selected" : "")} key={option.id}>
                              <input
                                type="radio"
                                name="checkoutShipping"
                                checked={selectedCheckout?.id === option.id}
                                onChange={() => setCheckoutShipping(option.id)}
                              />
                              <span>
                                <strong>{option.name}</strong>
                                <small>{option.hint}</small>
                              </span>
                              <b>{option.fee === 0 ? "무료" : Number(option.fee).toLocaleString() + "원"}</b>
                            </label>
                          ))}
                        </div>
                      ) : (
                        <div className="market-checkout-unavailable">등록된 거래 방식이 없어요. 판매자에게 배송·직거래 가능 여부를 먼저 확인해 주세요.</div>
                      )}
                    </div>

                    {selectedCheckout && selectedCheckout.id !== "direct" && (
                      <div className="market-checkout-section">
                        <h3>배송지 정보</h3>
                        <p className="market-checkout-helper">결제 기능 준비 중에는 입력하신 정보가 저장되거나 판매자에게 전송되지 않아요.</p>
                        <div className="market-checkout-address">
                          <div className="market-checkout-input-row">
                            <label>받는 사람
                              <input value={checkoutRecipient} onChange={(e) => setCheckoutRecipient(e.target.value)} placeholder="수령인 이름" maxLength={40} />
                            </label>
                            <label>연락처
                              <input value={checkoutPhone} onChange={(e) => setCheckoutPhone(e.target.value)} placeholder="010-0000-0000" inputMode="tel" maxLength={20} />
                            </label>
                          </div>
                          <label>배송 주소
                            <input value={checkoutAddress} onChange={(e) => setCheckoutAddress(e.target.value)} placeholder={selectedCheckout.id === "cu" || selectedCheckout.id === "gs" ? "수령할 편의점 지점 또는 주소" : "도로명 주소"} maxLength={200} />
                          </label>
                          <label>상세 주소
                            <input value={checkoutDetailAddress} onChange={(e) => setCheckoutDetailAddress(e.target.value)} placeholder="동·호수, 배송 요청사항 등" maxLength={200} />
                          </label>
                        </div>
                      </div>
                    )}

                    <div className="market-checkout-section">
                      <h3>할인</h3>
                      <div className="market-checkout-simple-row">
                        <span>쿠폰</span>
                        <small>현재 적용할 수 있는 쿠폰이 없어요.</small>
                      </div>
                    </div>

                    <div className="market-checkout-section">
                      <div className="market-checkout-payment-title">
                        <h3>결제 수단</h3>
                        <span>서비스 연동 준비 중</span>
                      </div>
                      <div className="market-checkout-payments">
                        {["네이버페이", "카드 결제", "토스페이", "카카오페이"].map((name) => (
                          <label key={name} className="market-checkout-payment-option">
                            <input type="radio" disabled name="paymentMethod" />
                            <span>{name}</span>
                            <small>준비 중</small>
                          </label>
                        ))}
                      </div>
                      <div className="market-purchase-notice">
                        <Shield size={18} />
                        <p>아직 Campus Link는 온라인 결제·주문 기능이 연결되지 않았어요. 결제 정보는 입력받지 않으며, 이 화면에서는 실제 결제나 구매 확정이 진행되지 않습니다.</p>
                      </div>
                    </div>
                  </div>

                  <div className="market-checkout-footer">
                    <div className="market-checkout-price">
                      <span>상품 금액 <b>{Number(p.price).toLocaleString()}원</b></span>
                      <span>배송비 <b>{selectedCheckout ? (Number(selectedCheckout.fee) ? Number(selectedCheckout.fee).toLocaleString() + "원" : "무료") : "확인 필요"}</b></span>
                      <strong>예상 합계 <em>{checkoutOptions.length ? checkoutTotal.toLocaleString() + "원" : "확인 필요"}</em></strong>
                    </div>
                    <label className="market-checkout-agree">
                      <input type="checkbox" checked={checkoutAgreed} onChange={(e) => setCheckoutAgreed(e.target.checked)} />
                      <span>상품 정보와 거래 조건을 확인했어요.</span>
                    </label>
                    <button type="button" className="primary market-checkout-submit" disabled>
                      결제 기능 준비 중
                    </button>
                    <small>안전한 결제 서비스가 연결되면 이곳에서 구매를 진행할 수 있어요.</small>
                  </div>
                </section>
              </div>
            )}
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
        {!p && <Empty />}
      </>
    );
  const keyword = q.trim().toLocaleLowerCase("ko-KR");
  const shown = items.filter((product) => {
    const parts = (product.category || "").split(/\s*\/\s*/);
    const matchesCategory = !cat || product.category === cat || parts[0] === cat || parts.at(-1) === cat;
    const text = [product.title, product.description, product.category].join(" ").toLocaleLowerCase("ko-KR");
    return matchesCategory && text.includes(keyword);
  }).sort((a, b) => sort === "price-low"
    ? a.price - b.price
    : sort === "price-high"
      ? b.price - a.price
      : (b.id || 0) - (a.id || 0));
  const resetFilters = () => { setQ(""); setCat(""); setSort("recent"); };
  return (
    <div className="marketplace-page">
      <Title
        actions={
          <button className="primary marketplace-register" onClick={() => (user ? setCreate(true) : login())}>
            <Plus size={17} /> 상품 등록
          </button>
        }
        description="필요한 물건을 사고, 나누는 캠퍼스 장터"
      >
        중고거래
      </Title>
      <section className="marketplace-hero" aria-label="중고거래 소개">
        <div className="marketplace-hero-copy">
          <span className="marketplace-eyebrow"><ShoppingCart size={15} /> CAMPUS LINK MARKET</span>
          <h3>필요한 물건을 더 가까이, <br/>캠퍼스에서 가볍게 거래해요.</h3>
          <p>전공책부터 생활용품까지. 물건을 찾아보고 채팅으로 거래 방법을 확인하세요.</p>
        </div>
        <div className="marketplace-hero-features">
          <div><Shield size={20} /><span><b>거래 전 확인</b><small>가격·상태·사진 꼼꼼히 살펴보기</small></span></div>
          <div><MessageCircle size={20} /><span><b>채팅으로 소통</b><small>직거래 위치와 배송 방식 협의하기</small></span></div>
        </div>
      </section>
      <section className="marketplace-discover" aria-label="상품 찾기">
        <div className="marketplace-section-label"><b>카테고리 둘러보기</b><small>원하는 분야를 골라보세요</small></div>
        <div className="marketplace-quick-categories">
          <button type="button" className={!cat ? "selected" : ""} aria-pressed={!cat} onClick={() => setCat("")}>
            전체 <span>{items.length}</span>
          </button>
          {Object.keys(categories).map((name) => {
            const count = items.filter((item) => (item.category || "").split(/\s*\/\s*/)[0] === name).length;
            return <button type="button" key={name} className={cat === name ? "selected" : ""} aria-pressed={cat === name} onClick={() => setCat(name)}>
              {name}<span>{count}</span>
            </button>;
          })}
        </div>
        <div className="filterbar marketplace-filterbar">
          <Filter options={categories} value={cat} onChange={setCat} />
          <form className="searchbox marketplace-search" onSubmit={(event) => {
            event.preventDefault();
            if (keyword) api("/search-log", { method: "POST", body: { keyword: q.trim() } }).catch(() => {});
          }}>
            <Search size={18} aria-hidden="true" />
            <input aria-label="중고거래 상품 검색" value={q} onChange={(event) => setQ(event.target.value)} placeholder="상품명, 카테고리, 키워드 검색" />
            <button type="submit" className="marketplace-search-button">검색</button>
          </form>
        </div>
      </section>
      <div className="marketplace-results">
        <div className="marketplace-results-heading">
          <b>{keyword || cat ? "검색 결과" : "전체 상품"} <span>{shown.length}</span></b>
          {Boolean(keyword || cat) && <button type="button" className="marketplace-clear" onClick={resetFilters}>필터 초기화</button>}
        </div>
        <label className="marketplace-sort"><span>정렬</span>
          <select aria-label="상품 정렬" value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="recent">최신순</option>
            <option value="price-low">낮은 가격순</option>
            <option value="price-high">높은 가격순</option>
          </select>
        </label>
      </div>
      {shown.length ? (
        <div className="cards marketplace-cards">
          {shown.map((product) => (
            <button className="panel product product-click marketplace-card" key={product.id} onClick={() => setSelected(product.id)}>
              <div className="marketplace-card-media">
                {product.imageUrl ? <img className="product-photo" src={product.imageUrl} alt={product.title} /> :
                  <div className="product-art"><ShoppingCart size={37} /></div>}
                {product.status !== "SOLD" && <span className={"marketplace-item-status " + (product.status === "RESERVED" ? "reserved" : "")}>
                  {product.status === "RESERVED" ? "예약중" : "판매중"}
                </span>}
                {product.status === "SOLD" && <span className="marketplace-sold-overlay" aria-label="판매완료"><span>판매완료</span><small>거래가 완료된 상품입니다</small></span>}
              </div>
              <div className="marketplace-card-content">
                <small className="marketplace-item-category">{product.category}</small>
                <h3>{product.title}</h3>
                {product.anonymous && <span className="badge muted marketplace-anonymous-badge">익명 게시글</span>}
                <strong>{product.price.toLocaleString()}원</strong>
                <div className="marketplace-card-meta">
                  <span>{product.shipping && product.directTrade ? "택배 · 직거래" : product.shipping ? "택배" : product.directTrade ? "직거래" : "거래 방식 협의"}</span>
                  <span>{product.createdAt?.slice(0, 10) || ""}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <section className="marketplace-empty">
          <div className="marketplace-empty-icon"><ShoppingCart size={31} /></div>
          <span className="marketplace-empty-tag">{keyword || cat ? "검색 결과가 없어요" : "첫 거래를 기다리고 있어요"}</span>
          <h3>{keyword || cat ? "조건에 맞는 상품이 없어요" : "아직 등록된 중고거래 상품이 없어요"}</h3>
          <p>{keyword || cat
            ? "다른 검색어를 입력하거나 카테고리 필터를 해제해보세요."
            : "사용하지 않는 물건을 올려 캠퍼스의 첫 거래를 시작해보세요."}</p>
          <button type="button" className="primary" onClick={keyword || cat ? resetFilters : () => (user ? setCreate(true) : login())}>
            {keyword || cat ? "전체 상품 보기" : <><Plus size={16} /> 첫 상품 등록하기</>}
          </button>
          <div className="marketplace-empty-tips">
            <span><Shield size={16}/> 거래 전 상품 상태 확인</span>
            <span><MessageCircle size={16}/> 채팅으로 거래 장소 협의</span>
          </div>
        </section>
      )}
    </div>
  );
}
function ProductForm(props) {
  return <ProductEditor {...props} Photo={Photo} fallbackCategories={categories}/>;
}
function summarizeActivityContent(value, maxChars = 165) {
  const plain = String(value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return "자세한 모집 내용은 공식 공고에서 확인해 주세요.";
  const sentences = (plain.match(/[^.!?。]+[.!?。]?/g) || [plain])
    .map((part) => part.trim())
    .filter(Boolean);
  const selected = sentences.slice(0, 3).join(" ");
  if (selected.length <= maxChars) return selected;
  const clipped = selected.slice(0, maxChars);
  const lastSpace = clipped.lastIndexOf(" ");
  return (lastSpace > maxChars * 0.7 ? clipped.slice(0, lastSpace) : clipped).trimEnd() + "…";
}

function parseActivitySections(value) {
  if (!value) return [];
  try {
    const sections = JSON.parse(value);
    if (!Array.isArray(sections)) return [];
    return sections.filter((section) =>
      typeof section?.label === "string" && typeof section?.text === "string" &&
      section.label.trim() && section.text.trim()).slice(0, 12);
  } catch {
    return [];
  }
}

export function ActivitiesFull({ items, teams = [], user, login, createTeam, viewTeam, initialId }) {
  const [detail, setDetail] = useState(
      items.find((x) => x.id === initialId) || null,
    ),
    [q, setQ] = useState(""),
    [selectedField, setSelectedField] = useState(""),
    [cat, setCat] = useState(""),
    [type, setType] = useState("전체"),
    [recommended, setRecommended] = useState(false),
    [msg, setMsg] = useState("");
  const [registrationPreview, setRegistrationPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  const [detailTab, setDetailTab] = useState("details");
  const [inquiryText, setInquiryText] = useState("");
  const [inquiryBusy, setInquiryBusy] = useState(false);
  useEffect(() => {
    setDetailTab("details");
    setInquiryText("");
    setMsg("");
  }, [detail?.id]);
  useEffect(() => {
    if (!detail?.id) return;
    let cancelled = false;
    setRegistrationPreview(null);
    setPreviewLoading(true);
    api("/opportunities/" + detail.id + "/registration-preview")
      .then((data) => { if (!cancelled) setRegistrationPreview(data); })
      .catch(() => { if (!cancelled) setRegistrationPreview(null); })
      .finally(() => { if (!cancelled) setPreviewLoading(false); });
    return () => { cancelled = true; };
  }, [detail?.id]);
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
  const searched = list.filter(
    (i) =>
      (type === "전체" || i.type === type) &&
      [i.title, i.summary].join(" ").includes(q),
  );
  const categoryCount = (field = "", subfield = "") =>
    searched.filter((i) => (!field || i.field === field) && (!subfield || i.subfield === subfield)).length;
  const filtered = searched.filter((i) =>
    (!selectedField || i.field === selectedField) && (!cat || i.subfield === cat),
  );
  const detailSections = registrationPreview?.available && registrationPreview.sections?.length
    ? registrationPreview.sections : parseActivitySections(detail?.detailsJson);
  const detailPoster = registrationPreview?.posterUrl
    ? "/api/opportunities/" + detail.id + "/poster"
    : detail?.imageUrl;
  useEffect(() => { setPosterFailed(false); }, [detail?.id, detailPoster]);
  const registrationUrl = registrationPreview?.formUrl || detail?.applicationUrl;
  const relatedTeams = detail
    ? teams.filter((team) => Number(team.opportunityId) === Number(detail.id))
    : [];
  return (
    <>
      {detail ? (
        <>
          <button onClick={() => setDetail(null)}>
            <ArrowLeft size={16} />
            목록으로
          </button>
          <section className="panel activity-detail post-detail-shell activity-post-detail">
            <div className="activity-detail-topline">
              <span className="badge purple">{detail.type}</span>
              {detail.sourceKey?.startsWith("kstartup:") && (
                <span className="activity-provider">K-Startup · 공공데이터포털</span>
              )}
              {detail.deadline && <span className="activity-detail-deadline">{detail.deadline} 접수 마감</span>}
            </div>
            <h1>{detail.title}</h1>
            <p className="activity-detail-subtitle">모집 정보와 지원 조건을 확인하고, 함께할 팀원을 찾아보세요.</p>
            <div className="activity-detail-hero">
              <div className="activity-detail-hero-poster">
                {detailPoster && !posterFailed ? (
                  <img
                    src={detailPoster}
                    alt={detail.title + " 모집 포스터"}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() => setPosterFailed(true)}
                  />
                ) : (
                  <div className="activity-detail-poster-placeholder">
                    <Trophy size={40} />
                    <span>{posterFailed ? "포스터를 불러오지 못했어요" : "공식 포스터가 등록되지 않았어요"}</span>
                  </div>
                )}
                <small>포스터가 보이지 않으면 아래 공식 안내에서 원문을 확인해 주세요.</small>
              </div>
              <div className="activity-detail-hero-copy">
                <div className="activity-detail-overview-label">모집 정보</div>
                <dl className="activity-detail-info-list">
                  <div><dt>주최·주관</dt><dd>{detail.host || "주최기관 확인 필요"}</dd></div>
                  <div><dt>접수 기간</dt><dd>{detail.startDate || "시작일 확인"} ~ {detail.deadline || "마감일 확인"}</dd></div>
                  <div><dt>모집 대상</dt><dd>{detail.target || "공식 공고 확인"}</dd></div>
                  {detail.region && <div><dt>활동 지역</dt><dd>{detail.region}</dd></div>}
                  {(detail.field || detail.subfield) && (
                    <div><dt>활동 분야</dt><dd>{[detail.field, detail.subfield].filter(Boolean).join(" · ")}</dd></div>
                  )}
                  {detail.skills && <div><dt>관련 역량</dt><dd>{detail.skills}</dd></div>}
                </dl>
                <div className="activity-detail-team-actions">
                  <button className="outline" onClick={() => (user ? createTeam(detail) : login())}>
                    <Plus size={17} />팀 등록
                  </button>
                  <button className="outline" onClick={() => setDetailTab("teams")}>
                    <Users size={17} />팀 모집 목록
                  </button>
                  <button className="outline" onClick={() => setDetailTab("inquiry")}>
                    <MessageCircle size={17} />운영자 문의
                  </button>
                </div>
                <p className="activity-detail-team-hint">팀 등록은 Campus Link 팀 모집 게시판에 연결돼요. 운영자 문의는 공모전 주최기관으로 전송되지 않아요.</p>
              </div>
            </div>

            <div className="activity-detail-tabs" role="tablist" aria-label="공모전 상세 메뉴">
              {[
                ["details", "상세 내용"],
                ["teams", "팀 모집" + (relatedTeams.length ? " (" + relatedTeams.length + ")" : "")],
                ["inquiry", "운영자 문의"],
              ].map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={detailTab === tab}
                  className={detailTab === tab ? "selected" : ""}
                  onClick={() => setDetailTab(tab)}
                >
                  {label}
                </button>
              ))}
            </div>

            {detailTab === "details" ? (
              <div className="activity-detail-tab-panel" role="tabpanel">
                <div className="activity-summary-panel">
                  <span className="activity-summary-eyebrow">공고 한눈에 보기</span>
                  <p>{summarizeActivityContent(detail.summary, 450)}</p>
                  <small>공식 자료를 요약한 내용으로, 상세 조건과 일정은 원문을 확인해 주세요.</small>
                </div>
                <div className="activity-detail-section-heading">
                  <h2>상세 모집 안내</h2>
                  <span>주최기관 제공 정보</span>
                </div>
                {previewLoading && <p className="activity-preview-loading">공개 접수 페이지의 상세 안내를 불러오는 중…</p>}
                {registrationPreview?.available && (
                  <div className="activity-registration-intro">
                    <span>접수 페이지에서 확인한 내용</span>
                    {registrationPreview.lead && <p>{registrationPreview.lead}</p>}
                  </div>
                )}
                {detailSections.length > 0 ? (
                  <div className="activity-sections">
                    {detailSections.map((section, index) => (
                      <article className="activity-section" key={section.label + index}>
                        <h3>{section.label}</h3>
                        <p>{section.text}</p>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="activity-no-details">
                    <p className="description activity-full-description">{detail.summary}</p>
                    <small>공개 접수 페이지에서 추가 상세 정보를 가져오지 못했어요. 일정·혜택·자격은 공식 공고에서 확인해 주세요.</small>
                  </div>
                )}
                <div className="activity-source-notice">
                  <Shield size={18} />
                  <p>공고 내용과 접수 일정은 변경될 수 있어요. 신청하기 전에 공식 안내에서 최종 확인해 주세요.</p>
                </div>
                <div className="activity-detail-footer-actions">
                  <button
                    className="outline"
                    onClick={async () => {
                      if (!user) { login(); return; }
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
                    <a className="primary link-button" href={detail.sourceUrl} target="_blank" rel="noopener noreferrer">
                      공식 안내 · 지원 <ChevronRight size={16} />
                    </a>
                  )}
                  {registrationUrl?.startsWith("https://") && registrationUrl !== detail.sourceUrl && (
                    <a className="outline link-button" href={registrationUrl} target="_blank" rel="noopener noreferrer">
                      접수하러 가기 <ChevronRight size={16} />
                    </a>
                  )}
                </div>
              </div>
            ) : detailTab === "teams" ? (
              <div className="activity-detail-tab-panel" role="tabpanel">
                <div className="activity-detail-section-heading">
                  <div>
                    <h2>이 공고의 팀 모집</h2>
                    <p>같은 활동에 참여할 팀원을 찾고 있어요.</p>
                  </div>
                  <button className="primary" onClick={() => (user ? createTeam(detail) : login())}>
                    <Plus size={16} />팀 등록
                  </button>
                </div>
                {relatedTeams.length ? (
                  <div className="activity-related-team-list">
                    {relatedTeams.map((team) => (
                      <button className="activity-related-team-card" key={team.id} onClick={() => viewTeam?.(team.id)}>
                        <div className="activity-related-team-head">
                          <span className={team.status === "CLOSED" ? "badge" : "badge purple"}>
                            {team.status === "CLOSED" ? "모집 마감" : "모집 중"}
                          </span>
                          <small>모집 {team.recruitCount || 0}명{team.deadline ? " · " + team.deadline + " 마감" : ""}</small>
                        </div>
                        <h3>{team.title}</h3>
                        <p>{team.content}</p>
                        <div className="activity-related-team-bottom">
                          <span>{team.roles ? team.roles.split("|").filter(Boolean).join(" · ") : "모집 역할 미정"}</span>
                          <span>팀 정보 보기 <ChevronRight size={15} /></span>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="activity-teams-empty">
                    <Users size={32} />
                    <h3>아직 이 공고에 등록된 팀이 없어요.</h3>
                    <p>첫 번째 팀을 등록하고 함께할 팀원을 모집해 보세요.</p>
                    <button className="primary" onClick={() => (user ? createTeam(detail) : login())}>팀 등록하기</button>
                  </div>
                )}
              </div>
            ) : (
              <div className="activity-detail-tab-panel" role="tabpanel">
                <div className="activity-detail-section-heading">
                  <h2>공고 정보 문의</h2>
                </div>
                <div className="activity-inquiry-notice">
                  <LifeBuoy size={20} />
                  <p><strong>문의 수신: Campus Link 운영자</strong>
                    <span>공고 정보의 오류·누락 등 서비스 관련 문의를 접수해요. 공모전 참가 자격이나 심사 문의는 공식 주최기관에 직접 연락해 주세요. 이메일이 자동 발송되는 기능은 아니에요.</span>
                  </p>
                </div>
                {!user ? (
                  <div className="activity-inquiry-login">
                    <p>문의 접수와 답변 확인은 로그인 후 이용할 수 있어요.</p>
                    <button className="primary" onClick={login}>로그인 후 문의하기</button>
                  </div>
                ) : (
                  <form className="activity-inquiry-form" onSubmit={async (e) => {
                    e.preventDefault();
                    if (inquiryBusy || !inquiryText.trim()) return;
                    setInquiryBusy(true);
                    setMsg("");
                    try {
                      await api("/inquiries", {
                        method: "POST",
                        body: {
                          category: "이용 문의",
                          title: ("[공모전 정보 문의] " + detail.title).slice(0, 100),
                          content: inquiryText.trim() + "\n\n관련 공고: " + detail.title.slice(0, 120) + "\n" + (detail.sourceUrl || ""),
                        },
                      });
                      setInquiryText("");
                      setMsg("Campus Link 운영자에게 문의가 접수됐어요. 답변은 지원 > 문의 내역에서 확인할 수 있어요.");
                    } catch (e) {
                      setMsg(e.message);
                    } finally {
                      setInquiryBusy(false);
                    }
                  }}>
                    <Field label="관련 공고">
                      <input value={detail.title} readOnly />
                    </Field>
                    <Field label="문의 내용">
                      <textarea
                        value={inquiryText}
                        onChange={(e) => setInquiryText(e.target.value)}
                        maxLength={3500}
                        rows={6}
                        placeholder="공고 정보에서 확인이 필요한 내용을 적어주세요."
                        required
                      />
                    </Field>
                    <button className="primary" disabled={inquiryBusy || !inquiryText.trim()}>
                      <Send size={16} />{inquiryBusy ? "접수 중…" : "Campus Link 운영자에게 문의"}
                    </button>
                  </form>
                )}
              </div>
            )}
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
          <section className="activity-category-panel" aria-label="공모전·이벤트 분야 필터">
            <div className="activity-category-heading">
              <div>
                <strong>분야별로 찾아보기</strong>
                <p>관심 있는 분야를 선택하면 해당 공고만 볼 수 있어요.</p>
              </div>
              {(selectedField || cat || q) && (
                <button className="activity-category-reset" type="button" onClick={() => { setSelectedField(""); setCat(""); setQ(""); }}>
                  <RefreshCw size={14} /> 필터 초기화
                </button>
              )}
            </div>
            <div className="activity-main-categories" role="group" aria-label="대분류 선택">
              <button type="button" className={!selectedField ? "selected" : ""} aria-pressed={!selectedField} onClick={() => { setSelectedField(""); setCat(""); }}>
                전체 분야 <small>{searched.length}</small>
              </button>
              {Object.keys(fields).map((field) => (
                <button key={field} type="button" className={selectedField === field ? "selected" : ""} aria-pressed={selectedField === field} onClick={() => { setSelectedField(field); setCat(""); }}>
                  {field} <small>{categoryCount(field)}</small>
                </button>
              ))}
            </div>
            {selectedField && (
              <div className="activity-sub-categories" role="group" aria-label={`${selectedField} 세부 분야 선택`}>
                <span>세부 분야</span>
                <button type="button" className={!cat ? "selected" : ""} aria-pressed={!cat} onClick={() => setCat("")}>
                  전체 <small>{categoryCount(selectedField)}</small>
                </button>
                {fields[selectedField].map((subfield) => (
                  <button key={subfield} type="button" className={cat === subfield ? "selected" : ""} aria-pressed={cat === subfield} onClick={() => setCat(subfield)}>
                    {subfield} <small>{categoryCount(selectedField, subfield)}</small>
                  </button>
                ))}
              </div>
            )}
            <div className="activity-category-search">
              <label className="activity-category-search-input">
                <Search size={17} aria-hidden="true" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="활동명, 키워드 검색" aria-label="공모전·이벤트 검색" />
              </label>
              <span role="status">검색 결과 <strong>{filtered.length}</strong>개</span>
            </div>
          </section>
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
                {i.sourceKey?.startsWith("kstartup:") && <span className="activity-provider">K-Startup · 공공데이터포털</span>}
                {(i.field || i.subfield) && <span className="activity-card-category">{[i.field, i.subfield].filter(Boolean).join(" · ")}</span>}
                <h3>{i.title}</h3>
                <span className="activity-card-eyebrow">핵심 내용</span>
                <p className="activity-card-summary">{summarizeActivityContent(i.summary)}</p>
                <div className="activity-card-footer">
                  <span>{i.host || "주최기관 확인 필요"}</span>
                  <small>{i.deadline ? i.deadline + " 마감" : "마감일 확인"}</small>
                </div>
                {recommended && (
                  <p className="caption">
                    {i.reason} · {Number(i.matchScore).toFixed(3)}
                  </p>
                )}
              </button>
            ))}
          </div>
          {!filtered.length && <Empty text={items.length
            ? (selectedField ? "선택한 분야의 공고가 아직 없어요. 다른 분야를 선택해 보세요." : "검색 조건에 맞는 공모전·이벤트가 없어요.")
            : "아직 수집된 공모전·이벤트가 없어요. 공식 공고 데이터를 연동하면 이곳에 표시됩니다."} />}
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
  startCreate = false,
  chat,
}) {
  const [create, setCreate] = useState(!!activity || startCreate),
    [selected, setSelected] = useState(initialId || null),
    [roles, setRoles] = useState([""]),
    [msg, setMsg] = useState(""),
    [manage, setManage] = useState(false),
    [applyOpen, setApplyOpen] = useState(false);
  useEffect(() => { setApplyOpen(false); }, [selected]);
  const saves = useSaves(user);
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
                  anonymous: b.anonymous === "on",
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
          <label className="anonymous-option">
            <input type="checkbox" name="anonymous" />
            <span><b>익명으로 작성하기</b><small>팀 게시글에 내 이름과 프로필 사진 대신 ‘익명’으로 표시돼요.</small></span>
          </label>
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
        <button type="button" className="team-market-back" onClick={() => { setSelected(null); setManage(false); setApplyOpen(false); }}>
          <ArrowLeft size={17} />팀 목록
        </button>
        <article className="panel team-unified-detail">
          <div className="team-unified-header">
            <div className="team-unified-heading">
              <div className="team-market-badges">
                <span className={t.status === "CLOSED" ? "team-market-status closed" : "team-market-status"}>
                  {t.status === "CLOSED" ? "모집 마감" : "팀원 모집 중"}
                </span>
                {t.opportunityId && <span className="team-market-event"><Trophy size={13} />공모전·이벤트 연계</span>}
              </div>
              <h1>{t.title}</h1>
              <div className="team-unified-author">
                <span className="team-post-author-avatar">
                  {t.leaderImage && !t.anonymous ? <img src={t.leaderImage} alt="팀장 프로필" /> : <UserRound size={20} />}
                </span>
                <span><small>팀장</small><strong>{t.anonymous ? "익명" : t.leaderName || "팀장"}</strong></span>
              </div>
            </div>
            <div className="team-unified-stats" role="group" aria-label="팀 모집 요약">
              <div><span className="team-unified-stat-label"><Users size={17} /> 모집 인원</span><strong className="team-unified-stat-value">{t.recruitCount}명</strong></div>
              <div><span className="team-unified-stat-label"><CalendarDays size={17} /> 모집 마감</span><strong className="team-unified-stat-value">{t.deadline || "일정 미정"}</strong></div>
              <div><span className="team-unified-stat-label"><CheckCircle2 size={17} /> 진행 상태</span><strong className="team-unified-stat-value">{t.status === "CLOSED" ? "마감" : "접수 중"}</strong></div>
            </div>
          </div>
          <div className="team-unified-content">
            <section className="team-unified-about" aria-labelledby="team-unified-about-title">
              <h2 id="team-unified-about-title">팀 소개</h2>
              <p>{t.content}</p>
            </section>
            <section className="team-unified-roles" aria-labelledby="team-unified-roles-title">
              <div className="team-unified-section-heading">
                <h2 id="team-unified-roles-title">모집 역할</h2>
                <span>{t.roles.split("|").filter(Boolean).length}개 분야</span>
              </div>
              <div className="team-market-role-tags">
                {t.roles.split("|").filter(Boolean).map((role) => (
                  <span key={role} className="team-market-role"><Check size={14} />{role}</span>
                ))}
              </div>
            </section>
          </div>
          <div className="team-unified-action-zone">
            <div className="team-unified-action-caption">
              <strong>{user?.id === t.leaderId ? "팀 관리" : "팀 참여하기"}</strong>
              <small>{user?.id === t.leaderId ? "지원자를 확인하고 모집을 관리하세요." : "찜하거나 채팅하고, 지원서를 제출할 수 있어요."}</small>
            </div>
            {user?.id === t.leaderId ? (
              <div className="team-market-actions">
                <button className="primary team-market-primary" onClick={() => setManage(true)}><Users size={17} />지원자 관리</button>
                <button className="outline" disabled={t.status === "CLOSED"} onClick={() =>
                  action(async () => { await api("/teams/" + t.id + "/close", { method: "POST" }); refresh(); })
                }>모집 마감</button>
              </div>
            ) : (
              <>
                <div className="team-market-actions">
                  <button type="button" className="outline" onClick={() => user ? action(() => saves.toggle("TEAM", t.id)) : login()}>
                    <Heart size={17} fill={saves.has("TEAM", t.id) ? "currentColor" : "none"}/>{saves.has("TEAM", t.id) ? "찜 해제" : "찜"}
                  </button>
                  <button type="button" className="outline" onClick={() => user ? action(() => chat("TEAM", t.id)) : login()}>
                    <MessageCircle size={17} />채팅하기
                  </button>
                  {!mine && <button type="button" className="primary team-market-primary" disabled={t.status === "CLOSED"}
                    onClick={() => user ? setApplyOpen((open) => !open) : login()}>
                    <Users size={17} />{applyOpen ? "지원서 닫기" : "팀 지원하기"}
                  </button>}
                </div>
                {mine ? (
                  <div className="team-market-apply-status">
                    <p><CheckCircle2 size={18} />내 지원 상태: <strong>{
                      { PENDING: "검토 중", ACCEPTED: "승인", REJECTED: "거절" }[mine.status]
                    }</strong></p>
                    <button className="outline" onClick={() => action(async () => {
                      await api("/team-members/" + mine.id, { method: "DELETE" }); applications.reload();
                    })}>지원 취소</button>
                  </div>
                ) : t.status === "CLOSED" ? (
                  <p className="team-market-closed-note">이 팀은 모집이 마감되어 지금은 지원할 수 없어요.</p>
                ) : applyOpen && (
                  <form className="team-market-apply-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!user) { login(); return; }
                      const body = Object.fromEntries(new FormData(e.currentTarget));
                      action(async () => {
                        await api("/teams/" + t.id + "/apply", { method: "POST", body });
                        applications.reload();
                        setApplyOpen(false);
                        setMsg("지원이 접수됐어요.");
                      });
                    }}>
                    <h3>팀 지원서 작성</h3>
                    <Field label="지원 역할">
                      <select name="role">{t.roles.split("|").filter(Boolean).map((role) => <option key={role}>{role}</option>)}</select>
                    </Field>
                    <Field label="자기소개">
                      <textarea name="introduction" maxLength={2000} rows={4} placeholder="경험이나 참여하고 싶은 이유를 적어주세요." />
                    </Field>
                    <button className="primary"><Check size={16} />지원서 제출</button>
                  </form>
                )}
              </>
            )}
          </div>
          <Banner text={msg} />
        {manage && (
          <section className="team-unified-manage">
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
        </article>
      </>
    );
  return (
    <>
      <Title
        description="함께할 팀원을 만나보세요."
        actions={
          <button className="primary" onClick={() => (user ? setCreate(true) : login())}>
            <Plus size={16} />팀 만들기
          </button>
        }
      >팀 모집</Title>
      <div className="cards team-market-list">
        {items.map((team) => (
          <button type="button" className="panel team-market-card" key={team.id}
            onClick={() => { setSelected(team.id); setManage(false); setApplyOpen(false); }}>
            <span className={team.status === "CLOSED" ? "team-market-card-status closed" : "team-market-card-status"}>
              {team.status === "CLOSED" ? "마감" : "모집 중"}
            </span>
            <h3>{team.title}</h3>
            <small className="team-market-card-author">작성자 · {team.anonymous ? "익명" : team.leaderName || "팀장"}</small>
            <p>{team.content.slice(0, 100)}</p>
            <small className="team-market-card-meta">{team.roles.split("|").filter(Boolean).join(" · ")} / {team.recruitCount}명</small>
          </button>
        ))}
      </div>
      <Banner text={msg} />
      {!items.length && <Empty />}
    </>
  );
}
export function ChatFull(props) { return <ChatEnhanced {...props} />; }
export function SavedFull({
  user,
  products,
  activities,
  teams = [],
  goProduct,
  goActivity,
  goTeam,
}) {
  const r = useLoad("/bookmarks"),
    [tab, setTab] = useState("PRODUCT");
  const options = {
    PRODUCT: "찜한 상품",
    CART: "장바구니",
    ACTIVITY: "관심 활동",
    TEAM: "찜한 팀 모집",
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
            const source = tab === "ACTIVITY" ? activities : tab === "TEAM" ? teams : products;
            const x = source.find((x) => x.id === b.targetId);
            return (
              <div className="applicant" key={b.id}>
                <button
                  onClick={() =>
                    x && (tab === "ACTIVITY" ? goActivity(x.id) : tab === "TEAM" ? goTeam(x.id) : goProduct(x.id))
                  }
                >
                  {x?.title || "삭제된 항목"}{" "}
                  <small>
                    {x?.price != null ? x.price.toLocaleString() + "원" : tab === "TEAM" ? (x?.anonymous ? "익명 팀 모집" : "팀 모집") : ""}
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
          <Field label="문의 유형">
            <select name="category" defaultValue="" required>
              <option value="" disabled>문의 유형을 선택해주세요</option>
              {["오류", "신고", "로그인 문제", "이용 문의", "기능 제안", "기타"].map((name) => (
                <option value={name} key={name}>{name}</option>
              ))}
            </select>
          </Field>
          <Field label="제목">
            <input name="title" required maxLength={100} placeholder="문의 내용을 한 줄로 요약해주세요" />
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
                <span className="support-inquiry-title"><span className="support-category">{x.category || "이용 문의"}</span>{x.title}</span>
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
            <div className="settings-privacy">
              <h3>프로필 공개 설정</h3>
              <label className="toggle-row">
                프로필 숨기기
                <input type="checkbox" checked={prefs.profileHidden ?? false}
                  onChange={(e) => setPrefs({ ...prefs, profileHidden: e.target.checked })} />
              </label>
              <p className="caption">켜면 다른 사용자에게 보이는 중고거래 판매자 이름과 프로필 사진을 숨겨요. 내 계정 화면은 그대로 표시됩니다.</p>
            </div>
            <button
              className="primary"
              onClick={() => submit("/preferences", prefs, true)}
            >
              설정 저장
            </button>
          </section>
          {user?.socialProvider ? (
            <section className="panel">
              <h3>간편 로그인 계정</h3>
              <p>{user.socialProvider === "kakao" ? "카카오" : "Google"} 계정으로 로그인하고 있어요. 해당 계정의 비밀번호는 제공사에서 관리합니다.</p>
            </section>
          ) : (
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
  
            )}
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
                const password = user?.socialProvider ? "" : prompt("탈퇴하려면 현재 비밀번호를 입력해주세요.");
                if (!user?.socialProvider && !password) return;
                if (!confirm("회원탈퇴를 진행할까요? 탈퇴 후 계정은 복구할 수 없습니다.")) return;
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
export function Recovery({ go, initialMode = "RESET" }) {
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [msgKind, setMsgKind] = useState("info");
  const [codeSent, setCodeSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [pending, setPending] = useState(false);

  const changeMode = (value) => {
    setMode(value);
    setMsg("");
    setCodeSent(false);
  };
  const sendCode = async () => {
    const address = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setMsg("가입한 이메일 주소를 올바르게 입력해주세요.");
      setMsgKind("error");
      return;
    }
    setSending(true);
    setMsg("");
    try {
      const response = await api("/auth/email-code", {
        method: "POST",
        body: { email: address, purpose: mode },
      });
      setCodeSent(true);
      setMsgKind("info");
      setMsg(response.message || "인증번호를 보냈어요. 이메일을 확인해주세요.");
    } catch (error) {
      setCodeSent(false);
      setMsgKind("error");
      setMsg(error.message || "인증번호 전송에 실패했어요.");
    } finally {
      setSending(false);
    }
  };
  const submit = async (event) => {
    event.preventDefault();
    const data = { ...Object.fromEntries(new FormData(event.currentTarget)), email: email.trim() };
    if (mode === "RESET" && data.password !== data.passwordConfirm) {
      setMsgKind("error");
      setMsg("새 비밀번호와 확인 값이 일치하지 않아요.");
      return;
    }
    setPending(true);
    setMsg("");
    try {
      const result = await api(mode === "RESET" ? "/auth/reset-password" : "/auth/find-id", {
        method: "POST",
        body: data,
      });
      setMsgKind("success");
      setMsg(mode === "RESET" ? "비밀번호가 변경됐어요. 새 비밀번호로 로그인해주세요." : "확인된 아이디: " + result.username);
    } catch (error) {
      setMsgKind("error");
      setMsg(error.message || "확인에 실패했어요. 입력한 정보를 확인해주세요.");
    } finally {
      setPending(false);
    }
  };
  return (
    <div className="auth-card recovery-card">
      <div className="recovery-hero">
        <div className="recovery-hero-icon"><Shield size={25} /></div>
        <span className="recovery-eyebrow">RELINK 계정 지원</span>
        <h1>{mode === "RESET" ? "비밀번호 재설정" : "아이디 찾기"}</h1>
        <p>{mode === "RESET"
          ? "가입할 때 사용한 이메일로 본인 확인 후 비밀번호를 변경할 수 있어요."
          : "가입할 때 등록한 이메일로 본인 확인 후 아이디를 안내해 드려요."}</p>
      </div>
      <div className="recovery-modes" role="tablist" aria-label="계정 찾기 유형">
        <button type="button" role="tab" aria-selected={mode === "FIND"} className={mode === "FIND" ? "selected" : ""} onClick={() => changeMode("FIND")}><UserRound size={16} /> 아이디 찾기</button>
        <button type="button" role="tab" aria-selected={mode === "RESET"} className={mode === "RESET" ? "selected" : ""} onClick={() => changeMode("RESET")}><KeyRound size={16} /> 비밀번호 재설정</button>
      </div>
      <div className="recovery-steps" aria-label="진행 단계">
        <span><b>1</b> 이메일 인증</span>
        <span className="recovery-steps-divider" aria-hidden="true">›</span>
        <span><b>2</b> {mode === "RESET" ? "비밀번호 변경" : "아이디 확인"}</span>
      </div>
      <form onSubmit={submit} className="recovery-form">
        <label className="field" htmlFor="recovery-email">
          <span>가입 이메일</span>
          <div className="recovery-input-wrap"><Mail size={17} aria-hidden="true" /><input id="recovery-email" type="email" autoComplete="email" required placeholder="example@email.com"
            value={email} onChange={(event) => { setEmail(event.target.value); setCodeSent(false); setMsg(""); }} /></div>
          <small className="recovery-hint">RELINK에 가입할 때 사용한 이메일 주소를 입력해주세요.</small>
        </label>
        <button className="outline recovery-send-button" type="button" onClick={sendCode} disabled={sending || pending}>
          <Mail size={16} /> {sending ? "전송 중…" : codeSent ? "인증번호 다시 보내기" : "인증번호 보내기"}
        </button>
        <div className="recovery-section-divider" />
        <Field label="이메일 인증번호">
          <input name="code" inputMode="numeric" autoComplete="one-time-code" required maxLength={6} placeholder="이메일로 받은 6자리 인증번호" />
        </Field>
        {mode === "RESET" && (
          <>
            <Field label="새 비밀번호">
              <input name="password" type="password" autoComplete="new-password" minLength={7} maxLength={13} required placeholder="새 비밀번호를 입력해주세요" />
            </Field>
            <Field label="새 비밀번호 확인">
              <input name="passwordConfirm" type="password" autoComplete="new-password" minLength={7} maxLength={13} required placeholder="비밀번호를 한 번 더 입력해주세요" />
            </Field>
          </>
        )}
        <button className="primary full recovery-confirm" type="submit" disabled={pending || sending}>
          {pending ? "확인 중…" : mode === "RESET" ? "비밀번호 변경하기" : "아이디 확인하기"}
        </button>
      </form>
      {msg && (
        <div className={"recovery-message " + msgKind} role="status">
          {msgKind === "success" ? <CheckCircle2 size={17} /> : <Shield size={17} />}
          <span>{msg}</span>
        </div>
      )}
      <button type="button" className="recovery-back" onClick={() => go("login")}><ArrowLeft size={16} /> 로그인 화면으로 돌아가기</button>
      <p className="recovery-security-note"><Shield size={15} /> 계정 보호를 위해 본인 이메일 인증 후 진행할 수 있어요.</p>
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
  const foundByOther = item.type === "FOUND" && user?.id !== item.userId;
  return (
    <>
      {foundByOther && <ClaimPanel item={item} user={user} login={login} chat={chat} />}
      {item.type === "FOUND" && user?.id === item.userId && <ClaimReview item={item} />}
      <div className="button-row">
        {user?.id !== item.userId && (
          <>
            {!foundByOther && (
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
            )}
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
                {x.item.imageUrl ? (
                  <img
                    className="product-photo"
                    src={x.item.imageUrl}
                    alt={x.item.title}
                  />
                ) : (
                  <div className="product-photo locked-photo">
                    <Shield size={24} />
                    <small>사진은 소유 확인 후 공개</small>
                  </div>
                )}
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
const claimStatus = { PENDING: "확인 대기", APPROVED: "승인", REJECTED: "거절" };
// Both sides press "전달 완료" after meeting; when both have, the item becomes 반환 완료.
function Handover({ claim, me, reload }) {
  const [msg, setMsg] = useState("");
  const mineDone = me === "finder" ? claim.finderConfirmed : claim.claimantConfirmed;
  const otherDone = me === "finder" ? claim.claimantConfirmed : claim.finderConfirmed;
  if (claim.finderConfirmed && claim.claimantConfirmed)
    return <p className="status-banner">전달 완료! 물건이 주인에게 전달됐어요.</p>;
  return (
    <div className="handover">
      {mineDone ? (
        <span className="caption">전달 완료를 눌렀어요. 상대방 확인을 기다리고 있어요.</span>
      ) : (
        <button
          className="primary"
          onClick={async () => {
            if (!confirm(me === "finder" ? "주인에게 물건을 전달했나요?" : "물건을 돌려받았나요?")) return;
            try {
              await api("/claims/" + claim.id + "/handover", { method: "POST" });
              reload();
            } catch (e) {
              setMsg(e.message);
            }
          }}
        >
          <Check size={16} /> {me === "finder" ? "주인에게 전달 완료" : "물건 돌려받음"}
        </button>
      )}
      {otherDone && !mineDone && <span className="caption">상대방은 이미 전달 완료를 눌렀어요.</span>}
      {msg && <small className="field-error">{msg}</small>}
    </div>
  );
}
const when = (t) => (t ? String(t).replace("T", " ").slice(0, 16) : "");
// Claimant side: answer the finder's question; photo and chat open only after approval.
function ClaimPanel({ item, user, login, chat }) {
  const [data, setData] = useState(null),
    [answer, setAnswer] = useState(""),
    [busy, setBusy] = useState(false),
    [msg, setMsg] = useState(""),
    [photo, setPhoto] = useState(null);
  const load = useCallback(() => {
    if (!user) return;
    api("/lost/" + item.id + "/claims")
      .then(setData)
      .catch((e) => setMsg(e.message));
  }, [item.id, user?.id]);
  useEffect(load, [load]);
  const claims = data?.claims || [];
  const approved = claims.some((c) => c.status === "APPROVED");
  const pending = claims.some((c) => c.status === "PENDING");
  useEffect(() => {
    if (!approved) return;
    api("/lost/" + item.id)
      .then((x) => setPhoto(x.imageUrl))
      .catch(() => {});
  }, [approved, item.id]);
  const canAsk =
    data && !approved && !pending && item.status === "ACTIVE" && data.remainingAttempts > 0;
  return (
    <section className="panel claim-panel">
      <h3>
        <Shield size={17} /> 내 물건인가요? 소유 확인
      </h3>
      <p className="caption">
        습득물의 사진과 세부 특징은 주인 확인 전까지 공개되지 않아요. 습득자의
        질문에 답하면 습득자가 확인 후 승인하고, 승인되면 사진과 채팅이 열려요.
      </p>
      {!user && (
        <button className="primary" onClick={login}>
          로그인하고 소유 확인 요청하기
        </button>
      )}
      {approved && (
        <>
          <p className="status-banner">소유 확인이 승인됐어요. 만나서 물건을 최종 확인한 뒤 전달 완료를 눌러주세요.</p>
          {photo && <img className="claim-photo" src={photo} alt={item.title} />}
          <button
            className="primary"
            onClick={() => chat("LOST", item.id).catch((e) => setMsg(e.message))}
          >
            <MessageCircle size={17} />
            습득자와 채팅
          </button>
          <Handover claim={claims.find((c) => c.status === "APPROVED")} me="claimant" reload={load} />
        </>
      )}
      {pending && <p className="status-banner">습득자가 답변을 확인하고 있어요. 결과는 알림으로 알려드려요.</p>}
      {canAsk && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!answer.trim()) {
              setMsg("답변을 입력해주세요.");
              return;
            }
            setBusy(true);
            setMsg("");
            try {
              await api("/lost/" + item.id + "/claims", { method: "POST", body: { answer } });
              setAnswer("");
              load();
            } catch (x) {
              setMsg(x.message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <Field label={"질문: " + data.question}>
            <textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="주인만 알 수 있는 내용을 구체적으로 적어주세요."
            />
          </Field>
          <p className="caption">남은 요청 횟수 {data.remainingAttempts}회 · 거절되면 1회씩 차감돼요.</p>
          <button className="primary" disabled={busy}>
            {busy ? "보내는 중…" : "소유 확인 요청"}
          </button>
        </form>
      )}
      {data && !approved && !pending && data.remainingAttempts === 0 && (
        <p className="field-error">확인 요청 횟수를 모두 사용했어요.</p>
      )}
      {data && !approved && !pending && item.status !== "ACTIVE" && (
        <p className="caption">이미 주인을 찾은 습득물이에요.</p>
      )}
      {claims.length > 0 && (
        <ul className="claim-history">
          {claims.map((c) => (
            <li key={c.id}>
              <span className={"badge " + (c.status === "APPROVED" ? "gold" : c.status === "REJECTED" ? "muted" : "")}>
                {claimStatus[c.status]}
              </span>{" "}
              <small>{when(c.createdAt)}</small>
            </li>
          ))}
        </ul>
      )}
      <Banner text={msg} />
    </section>
  );
}
// Finder side: compare each answer with the private features and decide.
function ClaimReview({ item }) {
  const [data, setData] = useState(null),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(null);
  const load = useCallback(() => {
    api("/lost/" + item.id + "/claims")
      .then(setData)
      .catch((e) => setMsg(e.message));
  }, [item.id]);
  useEffect(load, [load]);
  const decide = async (c, approve) => {
    if (
      !confirm(
        approve
          ? c.claimantName + "님을 주인으로 승인할까요? 사진이 공개되고 채팅이 열려요."
          : "이 요청을 거절할까요?",
      )
    )
      return;
    setBusy(c.id);
    setMsg("");
    try {
      await api("/claims/" + c.id + (approve ? "/approve" : "/reject"), { method: "POST" });
      load();
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(null);
    }
  };
  const claims = data?.claims || [];
  return (
    <section className="panel claim-panel">
      <h3>
        <Shield size={17} /> 소유 확인 요청 {claims.length ? claims.length + "건" : ""}
        <button className="text-button" onClick={load}>
          <RefreshCw size={14} /> 새로고침
        </button>
      </h3>
      <p className="caption">
        질문: {data?.question} · 내가 적은 확인용 특징:{" "}
        <b>{item.hiddenFeatures || "입력하지 않음"}</b>
      </p>
      <p className="caption">
        AI 유사도는 답변과 확인용 특징이 얼마나 비슷한지 보여주는 참고값이에요.
        최종 판단은 직접 해주세요.
      </p>
      {data && !claims.length && <p className="caption">아직 요청이 없어요.</p>}
      {claims.map((c) => (
        <div className="claim-card" key={c.id}>
          <div className="claim-head">
            <b>{c.claimantName}</b>
            <span className={"badge " + (c.status === "APPROVED" ? "gold" : c.status === "REJECTED" ? "muted" : "")}>
              {claimStatus[c.status]}
            </span>
            <small>{when(c.createdAt)}</small>
          </div>
          <p className="claim-answer">“{c.answer}”</p>
          <div className="claim-evidence">
            <span>
              AI 참고 유사도{" "}
              <b>{c.aiScore != null ? Math.round(c.aiScore * 100) + " / 100" : "계산 안 됨"}</b>
            </span>
            {c.claimantPost ? (
              <span>
                요청자의 분실글 “{c.claimantPost.title}”
                {c.claimantPost.matchScore != null && <> · 매칭 {c.claimantPost.matchScore.toFixed(1)}점</>}
                {c.claimantPost.postedBeforeFound ? (
                  <span className="badge gold">습득물 등록 전에 작성됨</span>
                ) : (
                  <span className="badge muted">습득물 등록 후 작성됨</span>
                )}
              </span>
            ) : (
              <span>요청자의 같은 분류 분실글 없음</span>
            )}
          </div>
          {c.status === "PENDING" && (
            <div className="button-row">
              <button className="primary" disabled={busy === c.id} onClick={() => decide(c, true)}>
                <Check size={16} /> 주인이 맞아요
              </button>
              <button className="outline" disabled={busy === c.id} onClick={() => decide(c, false)}>
                거절
              </button>
            </div>
          )}
          {c.status === "APPROVED" && (
            <>
              <p className="caption">승인한 분이 채팅을 시작하면 채팅 목록에 표시돼요. 만나서 물건을 최종 확인해주세요.</p>
              <Handover claim={c} me="finder" reload={load} />
            </>
          )}
        </div>
      ))}
      <Banner text={msg} />
    </section>
  );
}
// match_config editor and feedback-based accuracy (report: 가중치를 코드 수정 없이 조정).
const weightFields = [
  ["nameWeight", "물품명"],
  ["placeWeight", "장소"],
  ["dateWeight", "날짜"],
  ["categoryWeight", "카테고리"],
  ["colorWeight", "색상"],
  ["descriptionWeight", "설명"],
];
function AdminMatching() {
  const config = useLoad("/admin/match-config"),
    stats = useLoad("/admin/match-stats");
  const [form, setForm] = useState(null),
    [msg, setMsg] = useState("");
  useEffect(() => {
    if (config.data) setForm(config.data);
  }, [config.data]);
  if (!form) return <Banner text={config.error || "불러오는 중…"} />;
  const sum = weightFields.reduce((t, [k]) => t + Number(form[k] || 0), 0);
  const num = (k) => (e) => setForm({ ...form, [k]: Number(e.target.value) });
  const st = stats.data;
  const pct = (v) => (v == null ? "피드백 없음" : v + "%");
  return (
    <>
      <section className="panel">
        <h3>매칭 가중치 (match_config)</h3>
        <p className="caption">합계가 100이어야 저장돼요. 바꾼 값은 이후 계산부터 적용되고, 매일 새벽 4시에 진행 중인 게시글이 다시 계산돼요. AI 보정 기준은 물건명·설명의 의미 유사도에서 "관련 없음"으로 볼 값이에요 (평가 결과 0.3 권장, EVAL_RESULTS.md 참고).</p>
        <div className="weight-grid">
          {weightFields.map(([k, label]) => (
            <label key={k} className="field">
              <span>{label}</span>
              <input type="number" min={0} max={100} value={form[k]} onChange={num(k)} />
            </label>
          ))}
          <label className="field">
            <span>최대 기간(일)</span>
            <input type="number" min={1} max={365} value={form.maxDays} onChange={num("maxDays")} />
          </label>
          <label className="field">
            <span>저장 기준(점)</span>
            <input type="number" min={0} max={100} value={form.saveThreshold} onChange={num("saveThreshold")} />
          </label>
          <label className="field">
            <span>알림 기준(점)</span>
            <input type="number" min={0} max={100} value={form.notifyThreshold} onChange={num("notifyThreshold")} />
          </label>
          <label className="field">
            <span>AI 보정 기준</span>
            <input type="number" value={form.aiTextFloor ?? 0.3} readOnly title="서버 설정 app.match.ai-text-floor" />
          </label>
        </div>
        <p className={sum === 100 ? "caption" : "field-error"}>가중치 합계 {sum} / 100 · 현재 버전 v{form.version} (저장하면 새 버전으로 기록돼요)</p>
        <button
          className="primary"
          disabled={sum !== 100}
          onClick={async () => {
            try {
              setForm(await api("/admin/match-config", { method: "PUT", body: form }));
              setMsg("저장했어요.");
            } catch (e) {
              setMsg(e.message);
            }
          }}
        >
          저장
        </button>
        <Banner text={msg} />
      </section>
      <section className="panel">
        <h3>
          매칭 정확도 (사용자 피드백 기준)
          <button className="text-button" onClick={stats.reload}>
            <RefreshCw size={14} /> 새로고침
          </button>
        </h3>
        {st && (
          <>
            <div className="stat-row">
              <div><small>저장된 매칭</small><b>{st.total}</b></div>
              <div><small>알림 보낸 매칭</small><b>{st.notified}</b></div>
              <div><small>알림 정확도 ({st.notifyThreshold}점 이상)</small><b>{pct(st.all.notifyPrecision)}</b></div>
              <div><small>전체 정확도</small><b>{pct(st.all.precision)}</b></div>
            </div>
            <table className="stat-table">
              <thead>
                <tr><th>엔진</th><th>매칭 수</th><th>맞아요</th><th>아니에요</th><th>정확도</th><th>알림 정확도</th></tr>
              </thead>
              <tbody>
                {[["AI (의미 비교)", st.ai], ["규칙 (표 5-7)", st.rule]].map(([n, r]) => (
                  <tr key={n}><td>{n}</td><td>{r.count}</td><td>{r.correct}</td><td>{r.wrong}</td><td>{pct(r.precision)}</td><td>{pct(r.notifyPrecision)}</td></tr>
                ))}
              </tbody>
            </table>
            <table className="stat-table">
              <thead>
                <tr><th>점수 구간</th><th>매칭 수</th><th>맞아요</th><th>아니에요</th></tr>
              </thead>
              <tbody>
                {st.bands.map((b) => (
                  <tr key={b.band}><td>{b.band}점</td><td>{b.count}</td><td>{b.correct}</td><td>{b.wrong}</td></tr>
                ))}
              </tbody>
            </table>
            <p className="caption">"맞아요"는 분실자가 "내 물건 맞아요"를 누르거나 소유 확인이 승인된 매칭이에요.</p>
          </>
        )}
      </section>
    </>
  );
}
export function AdminFull({ refresh }) {
  const [tab, setTab] = useState("inquiries"),
    [msg, setMsg] = useState(""),
    [image, setImage] = useState(""),
    [adminField, setAdminField] = useState(Object.keys(fields)[0]),
    [adminSubfield, setAdminSubfield] = useState(fields[Object.keys(fields)[0]][0]);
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
          ["matching", "매칭 설정·정확도"],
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
      {tab === "matching" && <AdminMatching />}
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
              <h3><span className="support-category">{x.category || "이용 문의"}</span> {x.title}</h3>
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
              <select name="field" value={adminField} onChange={(e) => {
                const field = e.target.value;
                setAdminField(field);
                setAdminSubfield(fields[field][0]);
              }}>
                {Object.keys(fields).map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </Field>
            <Field label="세부 분야">
              <select name="subfield" value={adminSubfield} onChange={(e) => setAdminSubfield(e.target.value)}>
                {fields[adminField].map((v) => <option key={v}>{v}</option>)}
              </select>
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
  if (!university) return null;
  const mapQuery = encodeURIComponent(university);
  return (
    <section className="panel campus-map-panel">
      <div className="campus-map-heading">
        <div><h3>캠퍼스 지도</h3><p>{university} 주변 위치를 확인해보세요.</p></div>
        <a href={"https://map.naver.com/p/search/" + mapQuery} target="_blank" rel="noreferrer">네이버 지도 열기</a>
      </div>
      <iframe title={university + " 캠퍼스 지도"} className="campus-map" loading="lazy"
        referrerPolicy="no-referrer-when-downgrade" allowFullScreen
        src={"https://maps.google.com/maps?q=" + mapQuery + "&output=embed"} />
    </section>
  );
}

