import { FormEvent, useEffect, useRef, useState } from 'react';
import { api, errorText, json } from '../services/api';
import { Message, Recommendation } from '../types';
import { Icon } from './Icon';
import { Notice } from './Modal';

export function Assistant({ selected, onApply }: { selected: string[]; onApply: (ids: string[], style: string) => void }) {
  const [mode, setMode] = useState<'recommend' | 'chat'>('recommend');
  const [messages, setMessages] = useState<Message[]>([]);
  const [session, setSession] = useState(() => localStorage.getItem('yishan-stylist-session'));
  const [text, setText] = useState('');
  const [result, setResult] = useState<Recommendation | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const bottom = useRef<HTMLDivElement>(null);
  async function load() {
    if (!session) return;
    try { const data = await api<{ messages: Message[] }>(`/stylist/sessions/${session}`); setMessages(data.messages); setError(''); }
    catch (e) { if ((e as { status?: number }).status === 404) { localStorage.removeItem('yishan-stylist-session'); setSession(null); } else setError(errorText(e)); }
  }
  useEffect(() => { void load(); }, []);
  useEffect(() => { const list = bottom.current?.parentElement; if (list) list.scrollTop = list.scrollHeight; }, [messages]);
  async function send(e: FormEvent) {
    e.preventDefault(); if (!text.trim() || busy) return;
    setBusy(true); setError('');
    try {
      const data = await api<Recommendation>(`/stylist/${mode}`, json('POST', { text: text.trim(), selected_ids: selected, session_id: session }));
      setMessages(m => [...m, { role: 'user', content: text.trim() }, { role: 'assistant', content: data.content }]);
      setResult(data); setSession(data.session_id); localStorage.setItem('yishan-stylist-session', data.session_id); setText('');
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }
  async function clear() {
    if (!window.confirm('清空聊天记录？已选衣物会保留。')) return;
    setBusy(true); setError('');
    try { if (session) await api(`/stylist/sessions/${session}/messages`, json('DELETE')); setMessages([]); setResult(null); }
    catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }
  return <aside className="assistant"><div className="assistant-heading"><div className="assistant-avatar"><Icon name="stars" /></div><div><h3>搭配小助手</h3><span className="muted">陪你发现衣橱的新可能</span></div></div>
    <div className="mock-note compact"><span className="badge">Mock 模拟</span><p>规则演示 · 未接入真实 AI 或知乎内容</p></div>
    <div className="segmented"><button className={mode === 'recommend' ? 'active' : ''} onClick={() => setMode('recommend')}>AI 主导</button><button className={mode === 'chat' ? 'active' : ''} onClick={() => setMode('chat')}>用户主导</button></div>
    <p className="fine-print">{mode === 'recommend' ? '描述场景，看看模拟搭配建议。' : `围绕当前 ${selected.length} 件衣物提问，选择由你决定。`}</p>
    {error && <Notice retry={() => void load()}>{error}</Notice>}
    <div className="messages" aria-live="polite">{messages.length === 0 && <div className="chat-welcome"><Icon name="chat" size={30} /><p>今天想怎样出发？</p><button className="prompt" onClick={() => setText('周末去逛展，想穿得轻松一点')}>周末逛展，轻松一点</button><button className="prompt" onClick={() => setText('帮我看看当前这套搭配')}>看看当前这套搭配</button></div>}{messages.map((m, i) => <div key={i} className={`message ${m.role}`}><span>{m.role === 'assistant' ? '模拟助手' : '我'}</span><p>{m.content}</p></div>)}<div ref={bottom} /></div>
    {result && result.clothing_ids.length > 0 && <div className="recommendation"><p>{result.reason}</p><button className="secondary full" onClick={() => onApply(result.clothing_ids, result.style)} disabled={busy}>应用这 {result.clothing_ids.length} 件建议</button></div>}
    <form onSubmit={send} className="chat-form"><label className="sr-only" htmlFor="chat-text">想对助手说什么</label><textarea id="chat-text" value={text} onChange={e => setText(e.target.value)} maxLength={2000} rows={2} placeholder="说说今天的场景或心情…" /><button className="primary" disabled={busy || !text.trim()}>{busy ? '回复中…' : '发送'}</button></form>
    <button className="text-button clear-chat" disabled={busy || !messages.length} onClick={() => void clear()}>清空聊天，保留选择</button>
  </aside>;
}
