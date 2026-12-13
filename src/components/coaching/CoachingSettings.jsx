/** Coach settings for the coaching workflow: check-in day + phone notifications. */
import React, { useEffect, useState } from 'react';
import { CalendarCheck, BellRing } from 'lucide-react';
import api from '../../services/api';
import { useL, errorText } from './shared';
import { PushToggle } from './NotificationBell';

const CoachingSettings = () => {
  const L = useL();
  const [day, setDay] = useState(null);
  const [msg, setMsg] = useState('');
  useEffect(() => { api.get('/api/checkins/settings').then((r) => setDay(r.data.checkinDay)).catch(() => setDay(5)); }, []);

  const days = [L('Sunday', 'الأحد'), L('Monday', 'الإثنين'), L('Tuesday', 'الثلاثاء'), L('Wednesday', 'الأربعاء'), L('Thursday', 'الخميس'), L('Friday', 'الجمعة'), L('Saturday', 'السبت')];
  const save = async (d) => {
    const prev = day;
    setDay(d);
    setMsg('');
    try {
      await api.put('/api/checkins/settings', { checkinDay: d });
      setMsg(L('Saved ✓', 'تم الحفظ ✓'));
    } catch (e) {
      setDay(prev);
      setMsg(errorText(e, L('Could not save.', 'تعذر الحفظ.')));
    }
  };

  return (
    <div className="co co-grid-2" style={{ marginTop: '1.25rem' }}>
      <div className="co-card stack">
        <h3 className="co-section-title"><CalendarCheck size={16} /> {L('Weekly check-in day', 'يوم المتابعة الأسبوعية')}</h3>
        <p className="co-small" style={{ margin: 0 }}>{L('Clients are reminded on this day and flagged if they miss it.', 'يتم تذكير العملاء في هذا اليوم وتنبيهك إذا فاتتهم المتابعة.')}</p>
        <div className="co-choice">
          {days.map((label, i) => <button key={i} type="button" className={`co-choice-btn ${day === i ? 'active' : ''}`} disabled={day === null} onClick={() => save(i)}>{label}</button>)}
        </div>
        {msg && <span className="co-small">{msg}</span>}
      </div>
      <div className="co-card stack">
        <h3 className="co-section-title"><BellRing size={16} /> {L('Phone notifications', 'إشعارات الموبايل')}</h3>
        <p className="co-small" style={{ margin: 0 }}>{L('Get new messages, check-ins and payments on this device.', 'استقبل الرسائل والمتابعات والمدفوعات الجديدة على هذا الجهاز.')}</p>
        <PushToggle />
      </div>
    </div>
  );
};

export default CoachingSettings;
