import React, { useEffect, useRef, useState } from "react";
import { api } from "./client";

/** Search-only picker: typing is allowed but only a confirmed school can be saved. */
export default function UniversityPicker({ value, onChange }) {
  const [schools, setSchools] = useState([]);
  const [status, setStatus] = useState("학교 목록을 불러오는 중…");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef(null);
  useEffect(() => {
    let live = true;
    api("/universities").then((names) => {
      if (!live) return;
      setSchools(Array.isArray(names) ? names : []);
      setStatus("");
    }).catch(() => { if (live) setStatus("대학 목록을 불러오지 못했어요. 새로고침해주세요."); });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    const outside = (event) => { if (!root.current?.contains(event.target)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);

  const q = (value || "").trim().toLocaleLowerCase("ko-KR");
  const matches = q
    ? schools.filter((name) => name.toLocaleLowerCase("ko-KR").includes(q))
      .sort((a, b) => Number(!a.toLocaleLowerCase("ko-KR").startsWith(q)) - Number(!b.toLocaleLowerCase("ko-KR").startsWith(q)))
      .slice(0, 12)
    : schools.slice(0, 12);
  const valid = !value?.trim() || schools.includes(value.trim());
  const choose = (name) => { onChange(name); setOpen(false); setActive(0); };
  return (
    <div className="university-picker" ref={root}>
      <div className="editable-picker-input">
        <input name="university" type="text" value={value || ""}
          role="combobox" aria-label="대학교 검색" aria-autocomplete="list" aria-expanded={open}
          autoComplete="off" placeholder="대학명을 입력해 검색하세요 (예: 연)"
          maxLength={100}
          onFocus={() => setOpen(true)}
          onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(0); }}
          onKeyDown={(e) => {
            if (e.key === "Escape") { setOpen(false); return; }
            if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setActive((i) => Math.min(matches.length - 1, i + 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
            if (e.key === "Enter" && open && matches[active]) { e.preventDefault(); choose(matches[active]); }
          }}
        />
        <button type="button" className="editable-picker-arrow" aria-label="대학교 목록 열기" onClick={() => setOpen((v) => !v)}>›</button>
      </div>
      {open && <div className="editable-picker-list" role="listbox" aria-label="대학교 검색 결과">
        {matches.length ? matches.map((name, index) => (
          <button key={name} type="button" role="option" aria-selected={name === value}
            className={index === active ? "selected" : ""}
            onMouseDown={(e) => e.preventDefault()} onClick={() => choose(name)}>{name}</button>
        )) : <p className="editable-picker-hint">검색 결과가 없어요. 등록된 대학만 선택할 수 있어요.</p>}
      </div>}
      {status && <small className="university-feedback">{status}</small>}
      {!valid && schools.length > 0 && <small className="field-error">검색 결과에서 실제 학교명을 선택해주세요.</small>}
    </div>
  );
}
