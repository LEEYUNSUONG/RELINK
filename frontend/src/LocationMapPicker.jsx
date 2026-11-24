import React, { useEffect, useRef, useState } from "react";

// Load Leaflet only on the lost/found registration screen. No map API key is required.
let leafletPromise;
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (leafletPromise) return leafletPromise;
  leafletPromise = new Promise((resolve, reject) => {
    if (!document.querySelector('link[data-relink-leaflet]')) {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      css.dataset.relinkLeaflet = "true";
      document.head.appendChild(css);
    }
    const script = document.createElement("script");
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.onload = () => resolve(window.L);
    script.onerror = () => reject(new Error("지도를 불러오지 못했어요. 인터넷 연결을 확인해주세요."));
    document.head.appendChild(script);
  }).catch((error) => { leafletPromise = null; throw error; });
  return leafletPromise;
}

/** Click a map pin or search for a place; coordinates are persisted separately from the address. */
export default function LocationMapPicker({ latitude, longitude, onChange }) {
  const container = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);
  const onChangeRef = useRef(onChange);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  onChangeRef.current = onChange;

  useEffect(() => {
    let active = true;
    loadLeaflet().then((L) => {
      if (!active || !container.current) return;
      const selected = Number.isFinite(latitude) && Number.isFinite(longitude);
      const center = selected ? [latitude, longitude] : [37.5665, 126.9780];
      const instance = L.map(container.current).setView(center, selected ? 17 : 12);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      }).addTo(instance);
      instance.on("click", ({ latlng }) => {
        onChangeRef.current({ latitude: Number(latlng.lat.toFixed(6)), longitude: Number(latlng.lng.toFixed(6)) });
      });
      map.current = instance;
      if (selected) marker.current = L.marker(center).addTo(instance);
      setTimeout(() => { if (active) instance.invalidateSize(); }, 0);
    }).catch((e) => { if (active) setError(e.message); });
    return () => { active = false; map.current?.remove(); map.current = null; marker.current = null; };
  }, []);

  useEffect(() => {
    const instance = map.current;
    if (!instance || !window.L) return;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      if (marker.current) { marker.current.remove(); marker.current = null; }
      return;
    }
    const point = [latitude, longitude];
    if (marker.current) marker.current.setLatLng(point);
    else marker.current = window.L.marker(point).addTo(instance);
  }, [latitude, longitude]);

  async function search() {
    if (!query.trim() || !map.current || busy) return;
    setBusy(true); setError("");
    try {
      const res = await fetch("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=ko&q=" + encodeURIComponent(query.trim()));
      if (!res.ok) throw new Error("장소 검색을 사용할 수 없어요. 지도에서 직접 선택해주세요.");
      const found = await res.json();
      if (!found.length) throw new Error("검색 결과가 없어요. 다른 이름으로 검색하거나 지도를 눌러주세요.");
      const point = { latitude: Number(found[0].lat), longitude: Number(found[0].lon) };
      map.current.setView([point.latitude, point.longitude], 17);
      onChangeRef.current(point);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  return (
    <div className="location-picker">
      <div className="location-search">
        <input aria-label="지도에서 장소 검색" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void search(); } }} placeholder="장소 검색 (예: 연성대학교, 안양역)" />
        <button type="button" className="outline" onClick={search} disabled={busy}>{busy ? "검색 중…" : "검색"}</button>
      </div>
      <div ref={container} className="location-picker-map" role="application" aria-label="위치를 클릭하여 좌표 지정" />
      {error && <p role="status" className="field-error">{error}</p>}
      <div className="location-picker-selected">
        {Number.isFinite(latitude) && Number.isFinite(longitude) ? (
          <><span>선택 좌표: {latitude.toFixed(6)}, {longitude.toFixed(6)}</span><button type="button" className="text-button" onClick={() => onChangeRef.current(null)}>선택 해제</button></>
        ) : <span>검색하거나 지도에서 장소를 클릭해 핀을 지정해주세요.</span>}
      </div>
      <small className="caption">지도 데이터 © OpenStreetMap · 핀 간 직선거리를 기준으로 최대 20점</small>
    </div>
  );
}
