import React, { useEffect, useRef, useState } from "react";

/** Free-text field with an optional searchable list opened by the arrow. */
export default function EditablePicker({
  value = "", onChange, options = [], placeholder = "입력하거나 선택해주세요",
  label = "항목", required = false, maxLength = 100
}) {
  const [open, setOpen] = useState(false);
  const [filtering, setFiltering] = useState(false);
  const [active, setActive] = useState(0);
  const wrapper = useRef(null);
  const input = useRef(null);
  const unique = [...new Set(options.filter(Boolean))];
  const keyword = value.trim().toLocaleLowerCase("ko-KR");
  const matches = filtering && keyword
    ? unique.filter((x) => x.toLocaleLowerCase("ko-KR").includes(keyword))
      .sort((a, b) => Number(!a.toLocaleLowerCase("ko-KR").startsWith(keyword)) - Number(!b.toLocaleLowerCase("ko-KR").startsWith(keyword)))
    : unique;

  useEffect(() => {
    const outside = (event) => {
      if (!wrapper.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);

  const pick = (choice) => {
    onChange(choice);
    setOpen(false);
    setFiltering(false);
    setActive(0);
    input.current?.focus();
  };
  return (
    <div className="editable-picker" ref={wrapper}>
      <div className="editable-picker-input">
        <input ref={input} type="text" aria-label={label} aria-autocomplete="list"
          aria-expanded={open} role="combobox" required={required} maxLength={maxLength}
          placeholder={placeholder} value={value}
          onChange={(event) => { onChange(event.target.value); setFiltering(true); setOpen(true); setActive(0); }}
          onKeyDown={(event) => {
            if (event.key === "Escape") { setOpen(false); return; }
            if (event.key === "ArrowDown") { event.preventDefault(); setOpen(true); setActive((n) => Math.min(n + 1, matches.length - 1)); }
            if (event.key === "ArrowUp") { event.preventDefault(); setActive((n) => Math.max(0, n - 1)); }
            if (event.key === "Enter" && open && matches[active]) { event.preventDefault(); pick(matches[active]); }
          }}
        />
        <button type="button" className="editable-picker-arrow"
          aria-label={label + " 목록 열기"} aria-expanded={open}
          onClick={() => { setFiltering(false); setActive(0); setOpen((v) => !v); input.current?.focus(); }}>
          <span aria-hidden="true">›</span>
        </button>
      </div>
      {open && <div className="editable-picker-list" role="listbox" aria-label={label + " 선택 목록"}>
        {matches.length ? matches.map((name, index) => (
          <button type="button" role="option" key={name} aria-selected={value === name}
            className={(value === name || index === active ? "selected" : "")}
            onMouseDown={(e) => e.preventDefault()} onClick={() => pick(name)}>{name}</button>
        )) : <p className="editable-picker-hint">목록에 없으면 입력한 값을 그대로 사용할 수 있어요.</p>}
      </div>}
    </div>
  );
}
