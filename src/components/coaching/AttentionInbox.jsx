/** Coach overview: "Needs attention" inbox built from /api/insights/attention. */
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, UserPlus, MessageSquare, CalendarX, CalendarClock, Moon, ClipboardX, TrendingUp, ClipboardCheck, ClipboardList, ChevronRight, PartyPopper } from 'lucide-react';
import api from '../../services/api';
import { useL, Skeleton, Chip } from './shared';

const ICONS = {
  pending_approval: UserPlus, unread_messages: MessageSquare, expired: CalendarX, expiring: CalendarClock,
  inactive: Moon, missed_checkin: ClipboardX, weight_trend: TrendingUp, checkin_review: ClipboardCheck, new_intake: ClipboardList
};

const AttentionInbox = ({ limit = 8 }) => {
  const L = useL();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState('all');
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    api.get('/api/insights/attention').then((r) => setData(r.data)).catch(() => setData({ items: [], error: true }));
  }, []);

  const text = (it) => {
    const d = it.detail || {};
    switch (it.type) {
      case 'pending_approval': return [L('New sign-up waiting for approval', 'تسجيل جديد بانتظار الموافقة'), d.hasIntake ? L('Questionnaire completed', 'أكمل الاستمارة') : L('No questionnaire yet', 'لم يملأ الاستمارة بعد')];
      case 'unread_messages': return [L(`${d.count} unread message${d.count > 1 ? 's' : ''}`, `${d.count} رسالة غير مقروءة`), L('since', 'منذ') + ' ' + L.ago(it.since)];
      case 'expired': return [L(`Subscription expired ${d.days} day${d.days === 1 ? '' : 's'} ago`, `الاشتراك انتهى منذ ${d.days} يوم`), L('Follow up for renewal', 'تابع معه للتجديد')];
      case 'expiring': return [d.days === 0 ? L('Subscription ends today', 'الاشتراك ينتهي اليوم') : L(`Subscription ends in ${d.days} day${d.days === 1 ? '' : 's'}`, `الاشتراك ينتهي خلال ${d.days} يوم`), L('Renewal reminder sent automatically', 'تم إرسال تذكير التجديد تلقائيًا')];
      case 'inactive': return [d.never ? L('Has not logged any activity yet', 'لم يسجل أي نشاط بعد') : L(`No activity for ${d.days} days`, `لا يوجد نشاط منذ ${d.days} يوم`), L('Send a quick check-in message', 'ابعت له رسالة متابعة')];
      case 'missed_checkin': return [L('Missed the weekly check-in', 'فاتته المتابعة الأسبوعية'), d.lastCheckIn ? `${L('Last', 'آخر واحدة')}: ${L.date(d.lastCheckIn)}` : L('Never checked in', 'لم يرسل أي متابعة')];
      case 'weight_trend': return [L(`Weight ${d.change > 0 ? '+' : ''}${d.change} kg in ${d.days} days`, `الوزن ${d.change > 0 ? '+' : ''}${d.change} كجم خلال ${d.days} يوم`), d.goal === 'lose_fat' ? L('Moving against a fat-loss goal', 'عكس هدف خسارة الدهون') : L('Moving against a muscle-gain goal', 'عكس هدف زيادة العضل')];
      case 'checkin_review': return [L('Check-in waiting for your review', 'متابعة بانتظار مراجعتك'), `${L('Week of', 'أسبوع')} ${L.date(d.week)}`];
      case 'new_intake': return [L('Submitted the onboarding questionnaire', 'أرسل استمارة البداية'), L.ago(it.since)];
      default: return [it.type, ''];
    }
  };
  const go = (it) => {
    switch (it.type) {
      case 'pending_approval': return navigate('/coach-dashboard/clients');
      case 'unread_messages':
      case 'inactive': return navigate(`/coach-dashboard/messages?client=${it.clientId}`);
      case 'checkin_review': return navigate(`/coach-dashboard/checkins?id=${it.detail.checkInId}`);
      case 'new_intake': return navigate(`/coach-client-manage?clientId=${it.clientId}&tab=intake`);
      case 'weight_trend':
      case 'missed_checkin': return navigate(`/coach-client-manage?clientId=${it.clientId}&tab=progress`);
      case 'expired':
      case 'expiring': return navigate(`/coach-dashboard/payments?client=${it.clientId}`);
      default: return navigate(`/coach-client-manage?clientId=${it.clientId}`);
    }
  };

  if (!data) return <Skeleton lines={4} />;
  const groups = [
    ['all', L('All', 'الكل')],
    ['high', L('Urgent', 'عاجل')],
    ['medium', L('Soon', 'قريبًا')],
    ['low', L('FYI', 'للعلم')]
  ];
  const items = data.items.filter((i) => filter === 'all' || i.severity === filter);
  const shown = showAll ? items : items.slice(0, limit);

  return (
    <div className="co-card co">
      <div className="co-card-head" style={{ marginBottom: 0 }}>
        <div>
          <h3><AlertCircle size={18} /> {L('Needs your attention', 'يحتاج انتباهك')}</h3>
          <p>{data.items.length ? L(`${data.clientsNeedingAttention} of ${data.activeClients} active clients need something from you`, `${data.clientsNeedingAttention} من ${data.activeClients} عميل نشط يحتاجون منك متابعة`) : L('Everything is under control.', 'كل شيء تحت السيطرة.')}</p>
        </div>
        {data.items.length > 0 && (
          <div className="co-filter">
            {groups.map(([k, label]) => {
              const n = k === 'all' ? data.items.length : data.items.filter((i) => i.severity === k).length;
              return <button key={k} type="button" className={filter === k ? 'active' : ''} onClick={() => setFilter(k)}>{label} <b>{n}</b></button>;
            })}
          </div>
        )}
      </div>
      {!data.items.length ? (
        <div className="co-empty" style={{ padding: '1.25rem' }}><div className="ico"><PartyPopper size={22} /></div><h4>{L('Inbox zero', 'لا يوجد شيء معلق')}</h4><p>{L('No overdue check-ins, unread messages or expiring plans.', 'لا متابعات متأخرة ولا رسائل غير مقروءة ولا اشتراكات قاربت على الانتهاء.')}</p></div>
      ) : (
        <div className="co-attn">
          {shown.map((it, i) => {
            const Icon = ICONS[it.type] || AlertCircle;
            const [title, sub] = text(it);
            return (
              <button key={`${it.type}-${it.clientId}-${i}`} type="button" className="co-attn-item" style={{ font: 'inherit', textAlign: 'start', cursor: 'pointer', color: 'inherit', width: '100%' }} onClick={() => go(it)}>
                <span className={`sev ${it.severity}`} />
                <span className="co-attn-ico"><Icon size={17} /></span>
                <span className="co-row-main">
                  <strong>{it.name}</strong>
                  <span>{title}{sub ? ` · ${sub}` : ''}</span>
                </span>
                {it.severity === 'high' && <Chip tone="red">{L('Urgent', 'عاجل')}</Chip>}
                <ChevronRight size={16} className="rtl-flip" style={{ flex: 'none', color: 'var(--text-muted)' }} />
              </button>
            );
          })}
          {items.length > limit && (
            <button type="button" className="aic-btn aic-btn-ghost aic-btn-sm" style={{ alignSelf: 'center' }} onClick={() => setShowAll((s) => !s)}>
              {showAll ? L('Show less', 'عرض أقل') : L(`Show all ${items.length}`, `عرض الكل (${items.length})`)}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default AttentionInbox;
