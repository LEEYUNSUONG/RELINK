import React, { useEffect, useRef, useState } from "react";
import { api } from "./client";
import {
  CalendarClock, Check, ChevronLeft, ChevronRight, ImagePlus, LogOut,
  MapPin, MessageCircle, Send, Sparkles, Trash2, UserRound, X, Plus, Smile,
} from "lucide-react";

const PICKER_EMOJIS = ["😀","😃","😄","😁","😆","😅","😂","🤣","😊","😇","🙂","🙃","😉","😍","🥰","😘","😎","🤔","🤗","😴","😭","🥹","😮","😅","😤","👍","👎","👏","🙌","🙏","💪","❤️","🧡","💛","💚","💙","💜","✨","🎉","🎁","🔥","☕","📚","📸","✅","💕","🌸","🐣"];
const QUICK_REPLIES = ["안녕하세요!", "아직 거래 가능한가요?", "언제 편하실까요?", "감사합니다."];
const appointmentLabel = { PENDING: "응답 대기", ACCEPTED: "약속 확정", REJECTED: "제안 거절" };
const clock = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value).slice(11, 16) : date.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" });
};
const appointmentTime = (value) => {
  if (!value) return "일정 미정";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value).replace("T", " ") : date.toLocaleString("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit" });
};

export default function ChatEnhanced({ user, roomId }) {
  const [rooms, setRooms] = useState([]);
  const [id, setId] = useState(roomId || null);
  const [messages, setMessages] = useState([]);
  const [links, setLinks] = useState([]);
  const [linkIndex, setLinkIndex] = useState(0);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("연결 중");
  const [suggestions, setSuggestions] = useState(null);
  const [busy, setBusy] = useState(false);
  const [date, setDate] = useState("");
  const [place, setPlace] = useState("");
  const [showAppointment, setShowAppointment] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showPlusMenu, setShowPlusMenu] = useState(false);
  const endRef = useRef(null);
  const version = useRef(0);
  const lock = useRef(false);
  const fileRef = useRef(null);

  useEffect(() => { if (roomId != null) setId(roomId); }, [roomId]);

  const refresh = async () => {
    if (lock.current) return;
    lock.current = true;
    const current = version.current;
    try {
      const nextRooms = await api("/rooms");
      if (current !== version.current) return;
      setRooms(Array.isArray(nextRooms) ? nextRooms : []);
      if (id) {
        const [nextMessages, nextLinks] = await Promise.all([
          api("/rooms/" + id + "/messages"),
          api("/rooms/" + id + "/links"),
        ]);
        if (current !== version.current) return;
        setMessages(Array.isArray(nextMessages) ? nextMessages : []);
        setLinks(Array.isArray(nextLinks) ? nextLinks : []);
      }
    } catch (e) {
      if (current === version.current) setError(e.message || "채팅을 불러오지 못했어요.");
    } finally {
      lock.current = false;
    }
  };

  useEffect(() => {
    version.current += 1;
    lock.current = false;
    setMessages([]); setLinks([]); setSuggestions(null); setLinkIndex(0); setError(""); setShowEmojiPicker(false); setShowPlusMenu(false); setShowAppointment(false);
    refresh();
    const events = new EventSource("/api/events");
    events.onopen = () => setStatus("실시간 연결됨");
    events.onerror = () => setStatus("재연결 중 · 새 메시지는 자동으로 동기화돼요");
    events.addEventListener("update", refresh);
    const poll = window.setInterval(refresh, 10000);
    const online = () => refresh();
    window.addEventListener("online", online);
    return () => {
      version.current += 1; events.close(); window.clearInterval(poll);
      window.removeEventListener("online", online);
    };
    // The selected room is the only state that should recreate the stream.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => { endRef.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" }); }, [messages.length]);

  const send = async (body) => {
    if (!id || busy) return;
    setBusy(true);
    try {
      await api("/rooms/" + id + "/messages", { method: "POST", body });
      setText(""); setDate(""); setPlace(""); setShowAppointment(false); setShowEmojiPicker(false); setShowPlusMenu(false); setSuggestions(null); setError("");
      await refresh();
    } catch (e) { setError(e.message || "메시지를 보내지 못했어요."); }
    finally { setBusy(false); }
  };

  const selectedRoom = rooms.find((entry) => entry.room?.id === id);
  const linkedPost = links.length ? links[linkIndex % links.length] : null;
  const chooseFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file || !id) return;
    setBusy(true); setError("");
    try {
      const body = new FormData(); body.append("file", file);
      const uploaded = await api("/uploads", { method: "POST", body });
      await api("/rooms/" + id + "/messages", { method: "POST", body: { imageUrl: uploaded.url } });
      await refresh();
    } catch (e) { setError(e.message || "사진을 전송하지 못했어요."); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ""; }
  };

  return (
    <section className="chat-page">
      <div className="chat-page-heading">
        <div><span className="chat-kicker">CAMPUS LINK MESSAGE</span><h2>채팅</h2><p>거래와 약속을 편하게 이야기해 보세요.</p></div>
        <span className={"chat-connection " + (status === "실시간 연결됨" ? "connected" : "") }><i />{status}</span>
      </div>
      {error && <div className="chat-alert" role="alert"><span>{error}</span><button type="button" aria-label="알림 닫기" onClick={() => setError("")}><X size={16}/></button></div>}
      <div className="chat-layout panel">
        <aside className="room-list" aria-label="채팅방 목록">
          <div className="room-list-heading"><div><b>메시지</b><small>{rooms.length}개의 대화</small></div><MessageCircle size={19}/></div>
          <div className="room-list-items">
            {rooms.map((entry) => {
              const active = id === entry.room.id;
              const otherName = entry.otherName || "캠퍼스 사용자";
              return <button type="button" key={entry.room.id} onClick={() => setId(entry.room.id)} className={"room-item " + (active ? "selected" : "")} aria-current={active ? "page" : undefined}>
                <span className="room-avatar"><UserRound size={20}/></span>
                <span className="room-item-copy"><b>{otherName}</b><small>{entry.room?.lastMessage || "대화를 시작해 보세요."}</small></span>
                <span className="room-item-meta">{entry.unread > 0 && <i>{entry.unread > 99 ? "99+" : entry.unread}</i>}</span>
              </button>;
            })}
            {!rooms.length && <div className="chat-empty-rooms"><MessageCircle size={28}/><b>아직 대화가 없어요</b><p>게시글 상세에서 대화를 시작하면 여기에 표시돼요.</p></div>}
          </div>
        </aside>

        <div className="conversation" role="region" aria-label="선택한 대화">
          {id ? <>
            <header className="chat-heading">
              <div className="chat-person"><span className="room-avatar"><UserRound size={20}/></span><div><b>{selectedRoom?.otherName || "대화"}</b><small>Campus Link 메시지</small></div></div>
              <button type="button" className="chat-leave" onClick={async () => { try { await api("/rooms/" + id, { method: "DELETE" }); setId(null); setMessages([]); await refresh(); } catch (e) { setError(e.message); } }}><LogOut size={15}/> 나가기</button>
            </header>
            {linkedPost && <div className="chat-linked-post">
              {linkedPost.image ? <img src={linkedPost.image} alt="연결된 게시글 사진"/> : <span className="chat-linked-placeholder"><MessageCircle size={19}/></span>}
              <div><small>연결된 게시글</small><a href={linkedPost.url}>{linkedPost.title}</a></div>
              {links.length > 1 && <div className="chat-linked-nav"><button type="button" aria-label="이전 게시글" onClick={() => setLinkIndex((i) => (i + links.length - 1) % links.length)}><ChevronLeft size={16}/></button><small>{linkIndex + 1}/{links.length}</small><button type="button" aria-label="다음 게시글" onClick={() => setLinkIndex((i) => (i + 1) % links.length)}><ChevronRight size={16}/></button></div>}
            </div>}
            <div className="messages" aria-live="polite">
              {!messages.length && <div className="chat-empty-messages"><MessageCircle size={30}/><b>첫 메시지를 보내보세요</b><p>궁금한 점이나 거래 약속을 편하게 이야기해요.</p></div>}
              {messages.map((message) => {
                const mine = message.senderId === user?.id;
                return <div key={message.id} className={"bubble-row " + (mine ? "mine" : "theirs")}>
                  <div className="bubble-wrap">
                    {!mine && <small className="bubble-sender">{selectedRoom?.otherName || "상대방"}</small>}
                    <article className={"bubble " + (mine ? "mine" : "theirs")}>
                      {message.message && <p className="bubble-text">{message.message}</p>}
                      {message.imageUrl && <a className="bubble-image-link" href={message.imageUrl} target="_blank" rel="noreferrer"><img src={message.imageUrl} alt="전송한 사진"/></a>}
                      {message.proposedAt && <div className="appointment-card">
                        <div className="appointment-card-title"><CalendarClock size={18}/><b>만남 약속 제안</b><span className={"appointment-state " + (message.appointmentStatus || "PENDING").toLowerCase()}>{appointmentLabel[message.appointmentStatus] || "응답 대기"}</span></div>
                        <p>{appointmentTime(message.proposedAt)}</p>
                        {message.place && <small><MapPin size={13}/>{message.place}</small>}
                        {message.receiverId === user?.id && message.appointmentStatus === "PENDING" && <div className="appointment-actions">
                          <button type="button" className="appointment-accept" onClick={async () => { try { await api("/messages/" + message.id + "/appointment", { method: "PUT", body: { status: "ACCEPTED" } }); await refresh(); } catch (e) { setError(e.message); } }}><Check size={15}/> 수락</button>
                          <button type="button" className="appointment-reject" onClick={async () => { try { await api("/messages/" + message.id + "/appointment", { method: "PUT", body: { status: "REJECTED" } }); await refresh(); } catch (e) { setError(e.message); } }}><X size={15}/> 거절</button>
                        </div>}
                      </div>}
                    </article>
                    <div className="bubble-meta"><time>{clock(message.sentAt)}</time>{mine && <><span>{message.readFlag ? "읽음" : "전송됨"}</span><button type="button" aria-label="메시지 삭제" title="메시지 삭제" onClick={async () => { try { await api("/messages/" + message.id, { method: "DELETE" }); await refresh(); } catch (e) { setError(e.message); } }}><Trash2 size={12}/></button></>}</div>
                  </div>
                </div>;
              })}
              <div ref={endRef}/>
            </div>

            <div className="chat-composer-area">
              <div className="chat-quick-tools">
                <button type="button" className="chat-tool-button" disabled={busy} onClick={async () => { setBusy(true); try { setSuggestions(await api("/rooms/" + id + "/suggestions")); } catch (e) { setError(e.message); } finally { setBusy(false); } }}><Sparkles size={15}/> AI 문구 추천</button>
              </div>
              {suggestions?.items?.length > 0 && <div className="chat-suggestions"><small>{suggestions.engine === "AI" ? "AI 추천 문구" : "빠른 답장"}</small>{suggestions.items.map((item) => <button type="button" key={item} onClick={() => setText(item)}>{item}</button>)}</div>}
              {!suggestions && <div className="chat-quick-replies">{QUICK_REPLIES.map((reply) => <button type="button" key={reply} onClick={() => setText(reply)}>{reply}</button>)}</div>}
              {showEmojiPicker && <section className="chat-emoji-picker" aria-label="이모티콘 선택 창">
                <div className="chat-emoji-picker-heading"><div><Smile size={16}/><b>이모티콘</b></div><button type="button" aria-label="이모티콘 창 닫기" onClick={() => setShowEmojiPicker(false)}><X size={16}/></button></div>
                <div className="chat-emoji-grid">{PICKER_EMOJIS.map((emoji, index) => <button type="button" key={`${emoji}-${index}`} aria-label={`${emoji} 보내기`} onClick={() => { setText((value) => value + emoji); setShowEmojiPicker(false); }}>{emoji}</button>)}</div>
              </section>}
              {showAppointment && <form className="chat-appointment-form" onSubmit={(event) => { event.preventDefault(); if (date) send({ text: "만남을 제안합니다.", proposedAt: date, place }); }}>
                <div className="chat-appointment-form-title"><b>만날 일정 제안하기</b><button type="button" aria-label="약속 제안 닫기" onClick={() => setShowAppointment(false)}><X size={16}/></button></div>
                <label>날짜와 시간<input type="datetime-local" required value={date} onChange={(event) => setDate(event.target.value)}/></label>
                <label>만날 장소 <span>(선택)</span><input maxLength={100} placeholder="예: 학생회관 정문" value={place} onChange={(event) => setPlace(event.target.value)}/></label>
                <button type="submit" className="primary" disabled={busy || !date}>약속 제안 보내기</button>
              </form>}
              <div className="chat-input-shell">
                <div className="chat-attachment-wrap">
                  <button type="button" className="chat-add-button" aria-label="추가 메뉴" aria-expanded={showPlusMenu} disabled={busy} onClick={() => { setShowPlusMenu((value) => !value); setShowEmojiPicker(false); }}><Plus size={20}/></button>
                  {showPlusMenu && <div className="chat-plus-menu" role="menu" aria-label="채팅 추가 기능">
                    <button type="button" role="menuitem" onClick={() => { setShowPlusMenu(false); fileRef.current?.click(); }}><ImagePlus size={18}/><span><b>사진 보내기</b><small>사진을 선택해 채팅으로 전송해요</small></span></button>
                    <button type="button" role="menuitem" onClick={() => { setShowPlusMenu(false); setShowAppointment(true); }}><CalendarClock size={18}/><span><b>약속 제안</b><small>만날 날짜와 장소를 제안해요</small></span></button>
                  </div>}
                </div>
                <form className="chat-input" onSubmit={(event) => { event.preventDefault(); if (text.trim()) send({ text: text.trim() }); }}>
                  <textarea aria-label="메시지 입력" placeholder="메시지를 입력하세요…" maxLength={2000} rows={1} value={text} onChange={(event) => setText(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); if (text.trim() && !busy) send({ text: text.trim() }); } }}/>
                  <button type="button" className="chat-emoji-toggle" aria-label="이모티콘 선택" aria-expanded={showEmojiPicker} onClick={() => { setShowEmojiPicker((value) => !value); setShowPlusMenu(false); }}><Smile size={20}/></button>
                  <button type="submit" className="chat-send-button" disabled={busy || !text.trim()} aria-label="메시지 전송"><Send size={18}/></button>
                </form>
              </div>
              <input ref={fileRef} className="chat-file-input" type="file" accept="image/*" disabled={busy} onChange={chooseFile}/>
              <small className="chat-input-hint">Enter 전송 · Shift + Enter 줄바꿈</small>
            </div>
          </> : <div className="chat-no-selection"><span><MessageCircle size={34}/></span><h3>채팅방을 선택하세요.</h3><p>왼쪽 목록에서 대화를 고르면 메시지가 여기에 표시됩니다.</p></div>}
        </div>
      </div>
    </section>
  );
}
