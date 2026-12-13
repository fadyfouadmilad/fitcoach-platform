/**
 * Header bell: in-app notifications (polling) + opt-in for web push.
 * Push needs the production service worker (npm run build / HTTPS).
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellRing, CheckCheck } from 'lucide-react';
import api from '../../services/api';
import { useL } from './shared';

const b64ToUint8 = (b64) => {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
};

/** Current push state: 'unsupported' | 'no-sw' | 'denied' | 'off' | 'on' | 'disabled' */
export const usePush = () => {
  const L = useL();
  const [state, setState] = useState('off');
  const [busy, setBusy] = useState(false);

  const check = useCallback(async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return setState('unsupported');
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return setState('no-sw');
    if (Notification.permission === 'denied') return setState('denied');
    const sub = await reg.pushManager.getSubscription();
    setState(sub ? 'on' : 'off');
  }, []);
  useEffect(() => { check().catch(() => setState('unsupported')); }, [check]);

  const enable = async () => {
    setBusy(true);
    try {
      const key = await api.get('/api/push/public-key');
      if (!key.data.enabled) return setState('disabled');
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') return setState(perm === 'denied' ? 'denied' : 'off');
      const reg = await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(key.data.publicKey) });
      await api.post('/api/push/subscribe', { subscription: sub.toJSON(), lang: L.ar ? 'ar' : 'en' });
      setState('on');
      api.post('/api/push/test').catch(() => {});
    } catch {
      setState('off');
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        await api.post('/api/push/unsubscribe', { endpoint: sub.endpoint }).catch(() => {});
        await sub.unsubscribe();
      }
      setState('off');
    } finally {
      setBusy(false);
    }
  };
  return { state, busy, enable, disable };
};

export const PushToggle = ({ compact = false }) => {
  const L = useL();
  const { state, busy, enable, disable } = usePush();
  const text = {
    unsupported: L('This browser does not support notifications.', 'هذا المتصفح لا يدعم الإشعارات.'),
    'no-sw': L('Install the app (or open the live site) to get phone notifications.', 'ثبّت التطبيق (أو افتح الموقع الفعلي) لتصلك الإشعارات على الموبايل.'),
    denied: L('Notifications are blocked — allow them in your browser settings.', 'الإشعارات محظورة — اسمح بها من إعدادات المتصفح.'),
    disabled: L('Notifications are not configured on the server yet.', 'الإشعارات غير مفعلة على السيرفر بعد.'),
    off: L('Get reminders and coach messages on your phone.', 'استقبل التذكيرات ورسائل الكوتش على موبايلك.'),
    on: L('Phone notifications are on.', 'إشعارات الموبايل مفعّلة.')
  }[state];
  return (
    <div className="co-push-card" style={compact ? undefined : { margin: 0 }}>
      <span style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}><BellRing size={16} style={{ flex: 'none' }} /> {text}</span>
      {state === 'off' && <button type="button" className="aic-btn aic-btn-primary aic-btn-sm" disabled={busy} onClick={enable}>{L('Enable', 'تفعيل')}</button>}
      {state === 'on' && <button type="button" className="aic-btn aic-btn-ghost aic-btn-sm" disabled={busy} onClick={disable}>{L('Turn off', 'إيقاف')}</button>}
    </div>
  );
};

const NotificationBell = ({ className = '' }) => {
  const L = useL();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const ref = useRef(null);

  const load = useCallback(() => {
    if (document.hidden) return;
    api.get('/api/v1/notifications').then((r) => setItems(r.data.data || [])).catch(() => {});
  }, []);
  useEffect(() => {
    load();
    const id = setInterval(load, 60000);
    return () => clearInterval(id);
  }, [load]);
  useEffect(() => {
    if (!open) return undefined;
    load();
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open, load]);

  const unread = items.filter((n) => !n.is_read).length;
  const openItem = (n) => {
    if (!n.is_read) {
      api.put(`/api/v1/notifications/${n.id}/read`).catch(() => {});
      setItems((list) => list.map((x) => (x.id === n.id ? { ...x, is_read: 1 } : x)));
    }
    if (n.link_url) {
      setOpen(false);
      navigate(n.link_url);
    }
  };
  const readAll = () => {
    api.put('/api/v1/notifications/read-all').catch(() => {});
    setItems((list) => list.map((x) => ({ ...x, is_read: 1 })));
  };

  return (
    <div className={`co-bell ${className}`} ref={ref}>
      <button type="button" className="co-icon-btn co-bell-btn" aria-label={L('Notifications', 'الإشعارات')} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Bell size={19} />
        {unread > 0 && <span className="dot">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="co-bell-panel" role="dialog" aria-label={L('Notifications', 'الإشعارات')}>
          <header>
            <strong>{L('Notifications', 'الإشعارات')}</strong>
            {unread > 0 && <button type="button" className="aic-btn aic-btn-ghost aic-btn-sm" onClick={readAll}><CheckCheck size={14} /> {L('Mark all read', 'تعليم الكل كمقروء')}</button>}
          </header>
          <PushToggle compact />
          {!items.length && <p className="co-muted" style={{ padding: '1.5rem 1rem', textAlign: 'center', margin: 0 }}>{L("You're all caught up.", 'لا توجد إشعارات جديدة.')}</p>}
          {items.slice(0, 40).map((n) => (
            <div key={n.id} className={`co-notif ${n.is_read ? '' : 'unread'}`} role="button" tabIndex={0} onClick={() => openItem(n)} onKeyDown={(e) => e.key === 'Enter' && openItem(n)}>
              {!n.is_read ? <span className="dotc" /> : <span style={{ width: 8, flex: 'none' }} />}
              <div style={{ minWidth: 0 }}>
                <strong>{L(n.title_en || n.title_ar, n.title_ar || n.title_en)}</strong>
                {(n.message_en || n.message_ar) && <p>{L(n.message_en || n.message_ar, n.message_ar || n.message_en)}</p>}
                <small>{L.ago(n.created_at)}</small>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
