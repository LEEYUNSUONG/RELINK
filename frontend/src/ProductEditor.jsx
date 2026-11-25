import React, { useState, useRef, useEffect } from "react";
import { api } from "./client";
import EditablePicker from "./EditablePicker";
import { Sparkles, X, Check } from "lucide-react";

const MODEL_NUMBER_TO_NAME = {
  ...Object.fromEntries(["A3531","A3532","A3533","A3439","A3440","A3441"].map(code => [code,"애플 에어팟 5"])),
  ...Object.fromEntries(["A3053","A3050","A3054","A3058"].map(code => [code,"애플 에어팟 4"])),
  ...Object.fromEntries(["A3056","A3055","A3057","A3059"].map(code => [code,"애플 에어팟 4 ANC"])),
  ...Object.fromEntries(["A3063","A3064","A3065","A3122"].map(code => [code,"애플 에어팟 프로 3"])),
  ...Object.fromEntries(["A3047","A3048","A3049","A2931","A2699","A2698"].map(code => [code,"애플 에어팟 프로 2"])),
  ...Object.fromEntries(["A2084","A2083"].map(code => [code,"애플 에어팟 프로 1"])),
  ...Object.fromEntries(["A2565","A2564"].map(code => [code,"애플 에어팟 3"])),
  ...Object.fromEntries(["A2032","A2031"].map(code => [code,"애플 에어팟 2"]))
};

const emptyFees = { shippingFee: "", cuShippingFee: "", gsShippingFee: "" };
const feeLabels = { shippingFee: "일반택배", cuShippingFee: "CU 반값택배", gsShippingFee: "GS 반값택배" };

// Only suggest names grounded in the classification's category/color labels.
function suggestedTitles(result, selectedModel = "") {
  if (!result?.available || typeof result.subcategory !== "string") return [];
  const item = selectedModel || result.subcategory.trim();
  if (!item || item === "기타" || item.startsWith("기타 ")) return [];
  const color = typeof result.color === "string" ? result.color.trim() : "";
  const hasColor = Boolean(color && !["기타", "미확인", "없음"].includes(color));
  return [...new Set(selectedModel
    ? [hasColor ? `${selectedModel} ${color}` : selectedModel, `${selectedModel} 판매`]
    : [hasColor ? `${color} ${item}` : item, `${item} 판매`])].slice(0, 2);
}
function formatWon(value) {
  const digits = String(value ?? "").replace(/[^0-9]/g, "").replace(/^0+(?=\d)/, "");
  return digits ? Number(digits.slice(0, 12)).toLocaleString("ko-KR") : "";
}

export default function ProductEditor({ initial, cancel, done, Photo, fallbackCategories }) {
  const [catalog, setCatalog] = useState(fallbackCategories);
  const initialParts = initial?.category?.split(/\s*\/\s*/) || [];
  const initialTop = initialParts.length > 1 ? initialParts[0] : Object.keys(catalog).find(k => catalog[k].includes(initialParts[0]));
  const [top, setTop] = useState(initialTop || Object.keys(catalog)[0]);
  const [sub, setSub] = useState(initialParts.at(-1) || catalog[initialTop || Object.keys(catalog)[0]][0]);
  const [images, setImages] = useState(initial?.imageUrls?.length ? initial.imageUrls : initial?.imageUrl ? [initial.imageUrl] : []);
  const [aiOn, setAiOn] = useState(true), [analyzing, setAnalyzing] = useState(false);
  const [aiStatus, setAiStatus] = useState(null);
  const [suggestion, setSuggestion] = useState(null), [selectedModel, setSelectedModel] = useState("");
  const [modelCode, setModelCode] = useState("");
  const modelCodeMatch = MODEL_NUMBER_TO_NAME[modelCode.trim().toUpperCase()] || "";
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false), [uploading, setUploading] = useState(false);
  const [shipping, setShipping] = useState(initial?.shipping ?? false);
  const [direct, setDirect] = useState(initial?.directTrade ?? true);
  const [included, setIncluded] = useState(initial?.shippingIncluded ?? true);
  const [fees, setFees] = useState(Object.fromEntries(Object.keys(emptyFees).map(k => [k, initial?.[k] ?? ""])));
  const [drawer, setDrawer] = useState(false), [draftFees, setDraftFees] = useState(emptyFees), [feeError, setFeeError] = useState("");
  const [condition, setCondition] = useState(initial?.conditionText || "사용감 적음");
  const [anonymous, setAnonymous] = useState(Boolean(initial?.anonymous));
  const [title, setTitle] = useState(initial?.title || "");
  const [price, setPrice] = useState(formatWon(initial?.price));
  const titleManuallyEdited = useRef(Boolean(initial?.title));
  const autoTitle = useRef("");
  const request = useRef(0), manual = useRef(0), form = useRef(null);
  useEffect(() => { let active = true; api("/ai/status").then(result => { if (active) setAiStatus(result); }).catch(() => { if (active) setAiStatus({ available: false, message: "AI 서버 상태를 확인할 수 없어요." }); }); return () => { active = false; }; }, []);
  useEffect(() => { let active = true; api("/market-codes").then(c => { if (active && c && !Array.isArray(c) && Object.keys(c).length && Object.values(c).every(v => Array.isArray(v) && v.length)) setCatalog(c); }).catch(() => {}); return () => { active = false; request.current++; }; }, []);
  useEffect(() => {
    if (!drawer) return;
    const handleKey = e => { if (e.key === "Escape") setDrawer(false); };
    document.addEventListener("keydown", handleKey);
    const before = document.activeElement;
    const dialog = document.getElementById("shipping-drawer");
    dialog?.querySelector("button")?.focus();
    const trap = e => {
      if (e.key !== "Tab") return;
      const nodes = [...dialog.querySelectorAll('button, input')].filter(n => !n.disabled);
      const first = nodes[0], last = nodes.at(-1);
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    dialog?.addEventListener("keydown", trap);
    return () => { document.removeEventListener("keydown", handleKey); dialog?.removeEventListener("keydown", trap); before?.focus(); };
  }, [drawer]);
  const analyze = async urls => {
    const analyzedImages = (Array.isArray(urls) ? urls : [urls, ...images.filter(u => u !== urls)]).filter(Boolean).slice(0, 3);
    const url = analyzedImages[0];
    if (!url) return;
    const id = ++request.current, edit = manual.current;
    setAnalyzing(true); setSuggestion(null); setSelectedModel("");
    try {
      const d = await api("/ai/classify-product", { method: "POST", body: { imageUrl: url, imageUrls: analyzedImages } });
      if (id !== request.current) return;
      setSuggestion(d);
      if (!d.available) setAiStatus({ available: false, message: d.message || "AI 서버가 꺼져 있어요." });
      if (d.available && edit === manual.current) {
        if (catalog[d.category]?.includes(d.subcategory)) { setTop(d.category); setSub(d.subcategory); }
        const titles = suggestedTitles(d);
        if (!titleManuallyEdited.current && titles.length) {
          setTitle(previous => !previous || previous === autoTitle.current ? titles[0] : previous);
          autoTitle.current = titles[0];
        }
      }
    } catch (e) { if (id === request.current) setSuggestion({ available: false, message: e.message }); }
    finally { if (id === request.current) setAnalyzing(false); }
  };
  const photoChanged = (index, url) => {
    request.current++; setAnalyzing(false); setSuggestion(null); setSelectedModel(""); setModelCode("");
    const next = [...images]; if (url) next[index] = url; else next.splice(index, 1);
    setImages(next);
    if (!url && index === 0 && !titleManuallyEdited.current && autoTitle.current) {
      setTitle("");
      autoTitle.current = "";
    }
    if (aiOn && next[0]) void analyze(next);
  };
  const selectCategory = (a, b) => { manual.current++; setSelectedModel(""); setTop(a); setSub(b); };
  const chooseModel = name => {
    const next = selectedModel === name ? "" : name;
    setSelectedModel(next);
    const titles = suggestedTitles(suggestion, next);
    if (titles.length) {
      // A specific model is inserted only after the seller explicitly selects it.
      titleManuallyEdited.current = true;
      setTitle(titles[0]);
    }
  };
  const save = async e => {
    e.preventDefault(); setMsg("");
    if (!top.trim() || !sub.trim()) { setMsg("카테고리와 상세 분류를 입력하거나 선택해주세요."); return; }
    if (!shipping && !direct) { setMsg("택배 또는 직거래를 선택해주세요."); return; }
    if (shipping && !included && !Object.values(fees).some(v => v !== "")) { setMsg("배송비 입력에서 가능한 배송 방법의 금액을 입력해주세요."); return; }
    const numericPrice = Number(price.replaceAll(",", ""));
    if (price === "" || !Number.isSafeInteger(numericPrice) || numericPrice < 0 || numericPrice > 100000000) { setMsg("가격은 0~100,000,000원 사이의 금액으로 입력해주세요."); return; }
    setBusy(true);
    try {
      const b = Object.fromEntries(new FormData(form.current));
      const body = { ...b, price: numericPrice, category: `${top} / ${sub}`, conditionText: condition,
        imageUrl: images[0] || "", imageUrls: images, shipping, directTrade: direct, shippingIncluded: shipping && included,
        ...Object.fromEntries(Object.entries(fees).map(([k, v]) => [k, shipping && !included && v !== "" ? Number(v) : null])),
        meetingPlace: direct ? b.meetingPlace : null, anonymous };
      done(await api(initial ? "/products/" + initial.id : "/products", { method: initial ? "PUT" : "POST", body }));
    } catch (e) { setMsg(e.message); } finally { setBusy(false); }
  };
  return <>
    <div className="section-title"><h2>{initial ? "상품 수정" : "상품 등록"}</h2></div>
    <form ref={form} className="panel market-editor" onSubmit={save}>
      <div className="market-ai-banner"><div><b><Sparkles size={19}/> AI로 상품 등록하기</b><p>사진을 분석해 카테고리를 추천하고 제목 초안도 제안해요. 선택과 입력은 언제든 직접 수정할 수 있어요.</p></div>
        <label className="ai-toggle"><span>자동 분석 {aiOn ? "켜짐" : "꺼짐"}</span><input type="checkbox" role="switch" aria-label="AI 자동 분석" checked={aiOn} onChange={e => { setAiOn(e.target.checked); request.current++; setAnalyzing(false); setSuggestion(null); setSelectedModel(""); if (e.target.checked && images[0]) void analyze(images); }}/></label>
      </div>
      <div className={"market-ai-service " + (aiStatus?.available ? "ready" : "inactive")} role="status">
        <span className="market-ai-service-dot" />
        <span>{!aiStatus ? "AI 서버 연결 상태 확인 중…" : aiStatus.available ? "AI 분석 서버 연결됨 · 사진을 올리면 분석할 수 있어요." : (aiStatus.message || "AI 분석 서버가 꺼져 있어요.")}</span>
        <button type="button" onClick={() => api("/ai/status").then(setAiStatus).catch(() => setAiStatus({ available: false, message: "AI 서버 상태를 확인할 수 없어요." }))}>새로 확인</button>
      </div>
      {aiStatus && !aiStatus.available && <p className="market-ai-service-tip">화면의 자동 분석 토글과 실제 AI 서버 실행은 별개예요. 서버 설정에서 AI_ENABLED=true로 켜고 Python AI 서버를 실행해야 분석할 수 있어요.</p>}
      <div className="market-form-row"><b>상품 이미지</b><div><div className="market-photo-list">
        {images.map((url, i) => <div className="market-photo-slot" key={`${i}-${url}`}><Photo value={url} onChange={v => photoChanged(i, v)} onBusyChange={setUploading} disabled={uploading || busy} deleteMode="corner"/>{i === 0 && <small className="market-primary-photo-label">대표 사진</small>}</div>)}
        {images.length < 5 && <div className="market-photo-slot"><Photo value="" onChange={v => photoChanged(images.length, v)} onBusyChange={setUploading} disabled={uploading || busy}/></div>}
      </div><small>최대 5장 · JPG/PNG · 장당 5MB · AI는 대표 사진과 추가 사진 최대 2장을 함께 분석해요.</small>
      {aiOn && images.length > 0 && <button type="button" className="text-button" disabled={analyzing || uploading} onClick={() => analyze(images)}>{analyzing ? "AI가 사진을 분석하고 있어요…" : "AI 카테고리 다시 분석"}</button>}
      {suggestion && <div className="ai-suggestion" role="status">{suggestion.available ? <><b>AI 추천 카테고리</b><div className="button-row">{[{category: suggestion.category, subcategory: suggestion.subcategory}, ...(suggestion.categoryAlternatives || [])].filter(x => catalog[x.category]?.includes(x.subcategory)).map(x => <button type="button" key={`${x.category}/${x.subcategory}`} className={top === x.category && sub === x.subcategory ? "selected" : "outline"} onClick={() => selectCategory(x.category, x.subcategory)}>{top === x.category && sub === x.subcategory && <Check size={14}/>} {x.category} &gt; {x.subcategory}</button>)}</div><small>사진의 배경이나 여러 물건 때문에 잘못 인식할 수 있어요. 확인 후 수정해주세요.</small></> : suggestion.message}</div>}
      </div></div>
      {aiOn && suggestion?.available && (suggestion.modelCandidates || []).length > 0 && top === suggestion.category && sub === suggestion.subcategory && <div className="market-model-suggestions">
        <div className="market-model-heading"><b>AI 브랜드·모델 후보</b><small>사진과 비슷한 제품을 비교한 결과예요. 모델명을 확인하고 선택해주세요.</small></div>
        <div className="button-row">{suggestion.modelCandidates.map((candidate, i) => <button type="button" key={candidate.name} className={selectedModel === candidate.name ? "selected" : "outline"} onClick={() => chooseModel(candidate.name)} aria-pressed={selectedModel === candidate.name}>
          {selectedModel === candidate.name && <Check size={14}/>} {i === 0 ? "1순위 후보 · " : ""}{candidate.name}
        </button>)}</div>
        <small>AI가 제품명이나 세대를 확인한 것은 아니에요. 상자·모델 번호와 비교해주세요. 목록에 없으면 상품명을 직접 입력하면 돼요.</small>
      </div>}
      {aiOn && suggestion?.available && <div className="market-model-check">
        <div><b>모델 번호로 제품 확인</b><small>사진만으로 제품 세대를 구분하기 어렵다면 상자 또는 기기 설정에서 A로 시작하는 모델 번호를 확인해 주세요.</small></div>
        {suggestion.imagesAnalyzed > 1 && <small>사진 {suggestion.imagesAnalyzed}장을 함께 비교했어요.</small>}
        {suggestion.detectedModel && <div className="market-model-detected"><span>사진의 글자에서 감지한 후보: {suggestion.detectedModel.code} · {suggestion.detectedModel.name}</span><button type="button" className="outline" onClick={() => chooseModel(suggestion.detectedModel.name)}>이 모델 사용</button></div>}
        <div className="market-model-number-row">
          <input aria-label="제품 모델 번호" value={modelCode} onChange={e => setModelCode(e.target.value.toUpperCase().slice(0, 12))} placeholder="예: A3053 (에어팟 4)" maxLength={12}/>
          <button type="button" className="outline" disabled={!modelCodeMatch} onClick={() => chooseModel(modelCodeMatch)}>확인한 모델로 제목 설정</button>
        </div>
        {modelCodeMatch ? <small className="market-model-confirmed">{modelCode.trim().toUpperCase()} · {modelCodeMatch}에 해당해요. 제품에 적힌 번호인지 확인해주세요.</small> : modelCode && <small>등록된 모델 번호가 아니에요. 모델명은 직접 입력할 수 있어요.</small>}
      </div>}
      <div className="market-form-row"><b>상품명 *</b><div>
        <input name="title" aria-label="상품명" value={title} onChange={e => { titleManuallyEdited.current = true; setTitle(e.target.value); }} required maxLength={100} placeholder="상품명을 입력해주세요"/>
        {aiOn && suggestion?.available && suggestedTitles(suggestion, selectedModel).length > 0 && <div className="market-title-suggestions">
          <span>추천 제목 <small>사진 분석 결과를 바탕으로 만든 초안입니다.</small></span>
          <div>{suggestedTitles(suggestion, selectedModel).map(candidate => <button key={candidate} type="button" className={title === candidate ? "selected" : "outline"} onClick={() => { titleManuallyEdited.current = true; setTitle(candidate); }}>{candidate}</button>)}</div>
        </div>}
      </div></div>
      <label className="anonymous-option market-anonymous-option">
        <input type="checkbox" checked={anonymous} onChange={(event) => setAnonymous(event.target.checked)} />
        <span><b>익명으로 등록하기</b><small>선택하면 상품 게시글과 상세 화면에 판매자 이름 대신 ‘익명’으로 표시돼요.</small></span>
      </label>
      <div className="market-form-row">
        <b>카테고리 *</b>
        <div className="market-category-editors">
          <label><span>대분류</span><EditablePicker label="상품 대분류" value={top} required maxLength={45}
            options={Object.keys(catalog)} placeholder="직접 입력하거나 목록에서 선택"
            onChange={(value) => { manual.current++; setSelectedModel(""); setTop(value); setSub(""); }}/></label>
          <label><span>상세 분류</span><EditablePicker label="상품 상세 분류" value={sub} required maxLength={45}
            options={catalog[top] || []} placeholder="예: 청바지, 후드티"
            onChange={(value) => { manual.current++; setSelectedModel(""); setSub(value); }}/></label>
        </div>
      </div>
      <div className="market-form-row"><b>가격 (원) *</b><input name="price" aria-label="가격 (원)" type="text" inputMode="numeric" pattern="[0-9,]*" autoComplete="off" maxLength={15} value={price} onChange={e => setPrice(formatWon(e.target.value))} required placeholder="0"/></div>
      <div className="market-form-row"><b>상품 상태</b><div className="button-row">{[...new Set(["새 상품", "사용감 적음", "사용감 있음", condition])].map(c => <button type="button" key={c} className={condition === c ? "selected" : "outline"} onClick={() => setCondition(c)}>{condition === c && <Check size={16}/>} {c}</button>)}</div></div>
      <label className="market-form-row"><b>사이즈</b><input name="sizeText" defaultValue={initial?.sizeText} maxLength={50} placeholder="예: 250mm, M (선택)"/></label>
      <label className="market-form-row"><b>상품 설명 *</b><span className="market-description-editor-field"><textarea name="description" defaultValue={initial?.description} required rows={6} maxLength={3000} placeholder={"예) 약 6개월 사용했고 정상 작동합니다.\n모서리에 작은 사용 흔적이 있으며, 박스와 충전 케이블을 함께 드립니다.\n사진에 보이는 구성품이 전부예요."}/><small>사용 기간 · 작동 상태 · 흠집이나 하자 · 구성품 · 거래 시 참고사항을 실제 상태에 맞게 적어주세요.</small></span></label>
      <div className="market-fulfillment">
        <b>거래 방법 *</b>
        <div className="market-delivery-methods">
          <label className="inline-check"><input type="checkbox" checked={shipping} onChange={e => setShipping(e.target.checked)}/><span>택배</span></label>
          <label className="inline-check"><input type="checkbox" checked={direct} onChange={e => setDirect(e.target.checked)}/><span>직거래</span></label>
        </div>
        {shipping && <div className="shipping-settings">
          <b>배송비 설정</b>
          <p>상품에 표시할 배송비 정보를 설정해주세요.</p>
          <label className="shipping-choice">
            <input type="radio" name="deliveryMode" checked={included} onChange={() => setIncluded(true)}/>
            <span><strong>배송비 포함</strong><small>상품에 무료배송으로 표시돼요.</small></span>
          </label>
          <label className="shipping-choice">
            <input type="radio" name="deliveryMode" checked={!included} onChange={() => setIncluded(false)}/>
            <span><strong>배송비 별도</strong><small>상품 가격과 별도로 배송비를 설정해요.</small></span>
          </label>
          {!included && <div className="shipping-fee-trigger">
            <button type="button" className="outline" onClick={() => { setDraftFees({...fees}); setFeeError(""); setDrawer(true); }}>배송비 입력</button>
            <p>{Object.entries(fees).filter(([,v]) => v !== "").map(([k,v]) => `${feeLabels[k]} ${Number(v).toLocaleString()}원`).join(" · ") || "배송비를 입력해주세요."}</p>
          </div>}
        </div>}
        {direct && <label className="field market-meeting-place"><span>직거래 장소 *</span><input name="meetingPlace" required maxLength={100} defaultValue={initial?.meetingPlace} placeholder="예: 연성대학교 정문"/></label>}
      </div>
      {msg && <p className="status-banner" role="alert">{msg}</p>}
      <div className="form-actions"><button type="button" onClick={cancel}>취소</button><button className="primary" disabled={busy || uploading || analyzing}>{busy ? "저장 중…" : initial ? "수정 저장" : "상품 등록"}</button></div>
    </form>
    {drawer && <div className="shipping-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setDrawer(false); }}><section id="shipping-drawer" className="shipping-drawer" role="dialog" aria-modal="true" aria-labelledby="shipping-title"><header><h2 id="shipping-title">배송비 입력</h2><button type="button" aria-label="배송비 창 닫기" onClick={() => setDrawer(false)}><X/></button></header><p>가능한 배송 방법만 입력해주세요.</p><div className="shipping-drawer-fields"><h3>일반택배</h3><p>택배사나 편의점에서 접수해 문 앞까지 배송해요.</p><label className="field"><span>일반택배 배송비 (원)</span><input autoFocus type="number" min={0} max={1000000} step={1} value={draftFees.shippingFee} onChange={e => setDraftFees({...draftFees, shippingFee: e.target.value})} placeholder="배송비 입력"/></label><h3>편의점 택배</h3><p>편의점에서 보내고 지정한 편의점에서 찾아가요.</p>{["cuShippingFee", "gsShippingFee"].map(k => <label className="field" key={k}><span>{feeLabels[k]} (원)</span><input type="number" min={0} max={1000000} step={1} value={draftFees[k]} onChange={e => setDraftFees({...draftFees, [k]: e.target.value})} placeholder="배송비 입력"/></label>)}</div>{feeError && <p role="alert" className="status-banner">{feeError}</p>}<small>배송비는 무게와 규격에 따라 달라질 수 있어요.</small><footer><button type="button" className="outline" onClick={() => setDrawer(false)}>취소</button><button type="button" className="primary" onClick={() => { if (!Object.values(draftFees).some(v => v !== "") || Object.values(draftFees).some(v => v !== "" && (!Number.isInteger(Number(v)) || Number(v) < 0 || Number(v) > 1000000))) { setFeeError("가능한 배송 방법의 금액을 0~1,000,000원의 정수로 입력해주세요."); return; } setFees({...draftFees}); setDrawer(false); }}>적용하기</button></footer></section></div>}
  </>;
}
