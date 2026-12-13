/** Coach inbox: conversation list + chat with the selected client (?client=). */
import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MessageSquare, Search, Image as ImageIcon, Mic } from 'lucide-react';
import api from '../../services/api';
import Chat from './Chat';
import { useL, Skeleton, Empty } from './shared';

const MessagesCenter = () => {
  const L = useL();
  const [params, setParams] = useSearchParams();
  const active = params.get('client');
  const [threads, setThreads] = useState(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');

  const load = () => api.get('/api/messages/threads').then((r) => setThreads(r.data.threads)).catch(() => setThreads([]));
  useEffect(() => {
    load();
    const id = setInterval(() => !document.hidden && load(), 15000);
    return () => clearInterval(id);
  }, []);

  const list = useMemo(() => (threads || [])
    .filter((t) => (filter === 'unread' ? t.unread > 0 : filter === 'active' ? !!t.last : true))
    .filter((t) => !q || t.name.toLowerCase().includes(q.toLowerCase()) || (t.email || '').toLowerCase().includes(q.toLowerCase())), [threads, q, filter]);
  const current = threads?.find((t) => String(t.client_id) === String(active));
  const unreadTotal = (threads || []).reduce((n, t) => n + t.unread, 0);

  const preview = (t) => {
    if (!t.last) return L('No messages yet — say hi 👋', 'لا توجد رسائل بعد — ابدأ المحادثة 👋');
    const me = t.last.sender_role === 'coach' ? `${L('You', 'أنت')}: ` : '';
    if (t.last.type === 'image') return <>{me}<ImageIcon size={12} style={{ verticalAlign: '-2px' }} /> {L('Photo', 'صورة')}</>;
    if (t.last.type === 'audio') return <>{me}<Mic size={12} style={{ verticalAlign: '-2px' }} /> {L('Voice note', 'رسالة صوتية')}</>;
    return `${me}${t.last.body || ''}`;
  };

  return (
    <div className="co">
      <div className="co-head">
        <div>
          <h2><span className="co-head-ico"><MessageSquare size={20} /></span>{L('Messages', 'الرسائل')}</h2>
          <p>{unreadTotal ? L(`${unreadTotal} unread message${unreadTotal > 1 ? 's' : ''}`, `${unreadTotal} رسالة غير مقروءة`) : L('Chat with your clients — text, photos and voice notes.', 'تواصل مع عملائك — نصوص وصور ورسائل صوتية.')}</p>
        </div>
      </div>
      <div className={`co-threads-layout ${active ? 'has-active' : ''}`}>
        <div className="co-threads">
          <div style={{ padding: '0.35rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <div style={{ position: 'relative' }}>
              <Search size={15} style={{ position: 'absolute', top: '50%', insetInlineStart: 10, transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input className="aic-input" style={{ paddingInlineStart: '2rem' }} placeholder={L('Search clients…', 'ابحث عن عميل…')} value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <div className="co-filter">
              {[['all', L('All', 'الكل')], ['unread', L('Unread', 'غير مقروءة')], ['active', L('With messages', 'بها رسائل')]].map(([k, label]) => (
                <button key={k} type="button" className={filter === k ? 'active' : ''} onClick={() => setFilter(k)}>{label}</button>
              ))}
            </div>
          </div>
          {!threads ? <Skeleton lines={5} /> : !list.length ? <p className="co-muted" style={{ padding: '1rem', textAlign: 'center' }}>{L('No conversations.', 'لا توجد محادثات.')}</p> : list.map((t) => (
            <button key={t.client_id} type="button" className={`co-row ${String(t.client_id) === String(active) ? 'active' : ''}`}
              style={{ width: '100%', background: String(t.client_id) === String(active) ? 'rgba(37, 99, 235, 0.12)' : 'none', border: 0, font: 'inherit', color: 'inherit', textAlign: 'start', cursor: 'pointer' }}
              onClick={() => setParams({ client: String(t.client_id) })}>
              <span className="co-avatar">{(t.name || '?').slice(0, 1).toUpperCase()}</span>
              <span className="co-row-main">
                <strong style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.name}</span>
                  {t.last && <small className="co-small" style={{ fontWeight: 500, flex: 'none' }}>{L.ago(t.last.created_at)}</small>}
                </strong>
                <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: t.unread ? 700 : 400, color: t.unread ? 'var(--text-primary)' : undefined }}>{preview(t)}</span>
              </span>
              {t.unread > 0 && <span className="co-unread">{t.unread}</span>}
            </button>
          ))}
        </div>
        {active ? (
          <Chat key={active} role="coach" clientId={active} title={current?.name} subtitle={current?.email}
            onBack={() => setParams({})} onRead={load} />
        ) : (
          <div className="co-chat" style={{ display: 'grid', placeItems: 'center' }}>
            <Empty icon={MessageSquare} title={L('Select a conversation', 'اختر محادثة')} text={L('Pick a client on the left to start chatting.', 'اختر عميلًا لبدء المحادثة.')} />
          </div>
        )}
      </div>
    </div>
  );
};

export default MessagesCenter;
