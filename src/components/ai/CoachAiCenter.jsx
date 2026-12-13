import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Sparkles, RefreshCw, Activity, ChefHat, ArrowLeftRight, Cpu, Info } from 'lucide-react';
import api from '../../services/api';
import './ai-coach.css';

const CoachAiCenter = () => {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'ar' ? 'ar-EG' : 'en-GB';
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState({});

  const load = useCallback(async (force = false) => {
    setRefreshing(true);
    try {
      const res = await api.get('/api/ai/coach/overview', { params: force ? { refresh: 1 } : {} });
      setData(res.data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load');
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggle = async (client) => {
    const enabled = !client.ai_enabled;
    setBusy((b) => ({ ...b, [client.id]: true }));
    setData((d) => ({ ...d, clients: d.clients.map((c) => (c.id === client.id ? { ...c, ai_enabled: enabled } : c)) }));
    try {
      await api.put(`/api/ai/coach/clients/${client.id}/toggle`, { enabled });
    } catch {
      setData((d) => ({ ...d, clients: d.clients.map((c) => (c.id === client.id ? { ...c, ai_enabled: !enabled } : c)) }));
      setError(t('coachAi.toggleError'));
    } finally {
      setBusy((b) => ({ ...b, [client.id]: false }));
    }
  };

  const fmt = (d) => (d ? new Date(d).toLocaleDateString(locale, { day: 'numeric', month: 'short' }) : t('coachAi.never'));
  const ai = data?.ai;
  const days = data?.usage?.last7Days || [];
  const maxDay = Math.max(1, ...days.map((d) => d.count));
  const u30 = data?.usage?.last30Days || { recipes: 0, swaps: 0, ai: 0 };
  const week = days.reduce((s, d) => s + d.count, 0);

  return (
    <div className="aic cd-animate-in">
      <div className="aic-hero">
        <div className="aic-hero-main">
          <div className="aic-hero-icon"><Sparkles size={24} /></div>
          <div style={{ minWidth: 0 }}>
            <h2>{t('coachAi.title')}</h2>
            <p>{t('coachAi.subtitle')}</p>
          </div>
        </div>
        <div className="aic-hero-side">
          {ai && (
            <span className={`aic-pill ${ai.available ? 'online' : 'off'}`}><span className="dot" />
              {t('coachAi.serviceTitle')}: {ai.available ? t('coachAi.online') : t('coachAi.offline')}
            </span>
          )}
        </div>
      </div>

      {error && <div className="aic-error">{error}</div>}

      {!data ? (
        <div className="aic-card aic-loading"><div className="aic-skel" style={{ width: '40%' }} /><div className="aic-skel" /><div className="aic-skel" style={{ width: '70%' }} /></div>
      ) : (
        <>
          <div className="cai-kpis">
            {[
              { icon: Activity, cls: 'blue', label: t('coachAi.usage7'), value: week },
              { icon: ChefHat, cls: 'green', label: t('coachAi.recipes30'), value: u30.recipes },
              { icon: ArrowLeftRight, cls: 'orange', label: t('coachAi.swaps30'), value: u30.swaps },
              { icon: Sparkles, cls: 'purple', label: t('coachAi.ai30'), value: u30.ai }
            ].map(({ icon: Icon, cls, label, value }) => (
              <div className="aic-card cai-kpi" key={label}>
                <div className="l" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <span className={`cai-dot ${cls}`}><Icon size={14} /></span>{label}
                </div>
                <div className="v">{value.toLocaleString(locale)}</div>
              </div>
            ))}
          </div>

          <div className="cai-row">
            <div className="aic-card cai-service">
              <div className="cai-service-top">
                <h3><Cpu size={17} style={{ verticalAlign: '-3px', marginInlineEnd: 6 }} />{t('coachAi.serviceTitle')}</h3>
                <button type="button" className="aic-btn aic-btn-ghost aic-btn-sm" onClick={() => load(true)} disabled={refreshing}>
                  <RefreshCw size={14} className={refreshing ? 'spin' : ''} />{t('coachAi.refresh')}
                </button>
              </div>
              <div>
                <div className="cai-kv"><span>{t('coachAi.serviceTitle')}</span><strong style={{ color: ai.available ? '#10b981' : '#f87171' }}>{ai.available ? t('coachAi.online') : t('coachAi.offline')}</strong></div>
                <div className="cai-kv"><span>{t('coachAi.model')}</span><code>{ai.model}</code></div>
                <div className="cai-kv"><span>{t('coachAi.limit')}</span><strong>{data.limits.perClientPerDay}</strong></div>
              </div>
              {!ai.available && ai.reason && (
                <div className="aic-error" style={{ marginTop: 0 }}>{t(`coachAi.reasons.${ai.reason}`)}</div>
              )}
              <div className="aic-notice"><Info size={16} />{t('coachAi.fallbackNote')}</div>
            </div>

            <div className="aic-card">
              <h3>{t('coachAi.usage7')}</h3>
              <div className="cai-chart" role="img" aria-label={t('coachAi.usage7')}>
                {days.map((d) => (
                  <div className="cai-bar" key={d.date}>
                    <span className="n">{d.count || ''}</span>
                    <div className={`col ${d.count ? '' : 'zero'}`} style={{ height: `${Math.max(3, (d.count / maxDay) * 100)}%` }} title={`${d.date}: ${d.count}`} />
                    <span className="d">{new Date(`${d.date}T12:00:00`).toLocaleDateString(locale, { weekday: 'short' })}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="aic-card">
            <h3 style={{ marginBottom: '0.75rem' }}>{t('coachAi.clientsTitle')}</h3>
            {data.clients.length ? (
              <div className="cai-table-wrap">
                <table className="cai-table">
                  <thead>
                    <tr>
                      <th>{t('coachAi.client')}</th>
                      <th>{t('coachAi.access')}</th>
                      <th>{t('coachAi.today')}</th>
                      <th>{t('coachAi.week')}</th>
                      <th>{t('coachAi.saved')}</th>
                      <th>{t('coachAi.lastUsed')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.clients.map((c) => (
                      <tr key={c.id}>
                        <td className="cai-client"><strong>{c.name}</strong><small>{c.email}</small></td>
                        <td>
                          <div className="cai-switch-cell">
                            <button
                              type="button" role="switch" aria-checked={c.ai_enabled} aria-label={`${t('coachAi.access')}: ${c.name}`}
                              className={`cai-switch ${c.ai_enabled ? 'on' : ''}`} disabled={!!busy[c.id]} onClick={() => toggle(c)}
                            />
                            {c.ai_enabled ? t('coachAi.enabled') : t('coachAi.disabled')}
                          </div>
                        </td>
                        <td className="cai-num">{c.today}</td>
                        <td className="cai-num">{c.week}</td>
                        <td className="cai-num">{c.saved}</td>
                        <td>{fmt(c.last_used)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="aic-hint">{t('coachAi.noClients')}</p>}
          </div>

          <div className="aic-card">
            <h3 style={{ marginBottom: '0.5rem' }}>{t('coachAi.recentTitle')}</h3>
            {data.recentRecipes.length ? (
              <ul className="cai-recent">
                {data.recentRecipes.map((r) => (
                  <li key={r.id}>
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ display: 'block', overflowWrap: 'anywhere' }}>{r.meal_name}</strong>
                      <span className="who">{r.client} · {fmt(r.created_at)}</span>
                    </div>
                    <div className="aic-macro-mini" style={{ flex: 'none', alignItems: 'center' }}>
                      <span><b>{r.calories}</b> kcal</span>
                      <span>P <b>{Math.round(r.protein)}</b></span>
                      <span>C <b>{Math.round(r.carbs)}</b></span>
                      <span>F <b>{Math.round(r.fats)}</b></span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className="aic-hint">{t('coachAi.noRecent')}</p>}
          </div>
        </>
      )}
    </div>
  );
};

export default CoachAiCenter;
