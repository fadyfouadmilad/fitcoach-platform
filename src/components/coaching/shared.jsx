/**
 * Building blocks shared by the coaching screens (check-ins, progress, chat, payments…).
 * Text is bilingual inline: L('English', 'عربي').
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import api from '../../services/api';
import '../ai/ai-coach.css';
import './coaching.css';

export const useL = () => {
  const { i18n } = useTranslation();
  const ar = i18n.language === 'ar';
  return useMemo(() => {
    const L = (en, arText) => (ar ? arText ?? en : en);
    L.ar = ar;
    L.locale = ar ? 'ar-EG' : 'en-GB';
    L.date = (d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => {
      if (!d) return '—';
      const x = typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T12:00:00`) : new Date(d);
      return Number.isNaN(x.getTime()) ? '—' : x.toLocaleDateString(ar ? 'ar-EG' : 'en-GB', opts);
    };
    L.time = (d) => new Date(d).toLocaleTimeString(ar ? 'ar-EG' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
    L.num = (n, digits = 1) => (n == null || Number.isNaN(Number(n)) ? '—' : Number(n).toLocaleString(ar ? 'ar-EG' : 'en-US', { maximumFractionDigits: digits }));
    L.money = (n, cur = 'EGP') => `${Number(n || 0).toLocaleString(ar ? 'ar-EG' : 'en-US', { maximumFractionDigits: 2 })} ${ar && cur === 'EGP' ? 'ج.م' : cur}`;
    L.ago = (d) => {
      const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000);
      if (s < 60) return ar ? 'الآن' : 'just now';
      const m = Math.floor(s / 60);
      if (m < 60) return ar ? `منذ ${m} د` : `${m}m ago`;
      const h = Math.floor(m / 60);
      if (h < 24) return ar ? `منذ ${h} س` : `${h}h ago`;
      const days = Math.floor(h / 24);
      return ar ? `منذ ${days} يوم` : `${days}d ago`;
    };
    return L;
  }, [ar]);
};

/** Today's date as YYYY-MM-DD in local time. */
export const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const errorText = (err, fallback) => err?.response?.data?.message || fallback;

// ---------------------------------------------------------------------------
// Private files (progress photos, chat attachments) need the auth header,
// so they are fetched as blobs and shown through object URLs.
// ---------------------------------------------------------------------------
const blobCache = new Map();
export const useSecureUrl = (src) => {
  const [url, setUrl] = useState(() => blobCache.get(src) || null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!src) return undefined;
    if (blobCache.has(src)) {
      setUrl(blobCache.get(src));
      return undefined;
    }
    let alive = true;
    api.get(src, { responseType: 'blob' })
      .then((r) => {
        const u = URL.createObjectURL(r.data);
        blobCache.set(src, u);
        if (alive) setUrl(u);
      })
      .catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, [src]);
  return { url, failed };
};

export const SecureImage = ({ src, alt = '', className = '', onClick, style }) => {
  const { url, failed } = useSecureUrl(src);
  if (failed) return <div className={`co-img-missing ${className}`} style={style}>!</div>;
  if (!url) return <div className={`co-img-loading ${className}`} style={style} />;
  return <img src={url} alt={alt} className={className} onClick={onClick} style={style} loading="lazy" />;
};

export const SecureAudio = ({ src }) => {
  const { url, failed } = useSecureUrl(src);
  if (failed) return <span className="co-muted">⚠</span>;
  if (!url) return <div className="co-img-loading" style={{ height: 32, width: 200, borderRadius: 16 }} />;
  return <audio controls preload="metadata" src={url} className="co-audio" />;
};

// ---------------------------------------------------------------------------
// UI pieces
// ---------------------------------------------------------------------------
export const Modal = ({ open, onClose, title, children, wide = false, footer }) => {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="co-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`co-modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <div className="co-modal-head">
          <h3>{title}</h3>
          <button type="button" className="co-icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="co-modal-body">{children}</div>
        {footer && <div className="co-modal-foot">{footer}</div>}
      </div>
    </div>
  );
};

/** 1-5 score picker. `low`/`high` are the labels at each end. */
export const ScorePicker = ({ value, onChange, low, high, invert = false, name }) => (
  <div className="co-score" role="radiogroup" aria-label={name}>
    <div className="co-score-row">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n} type="button" role="radio" aria-checked={value === n}
          className={`co-score-btn ${value === n ? 'active' : ''} tone-${invert ? 6 - n : n}`}
          onClick={() => onChange(value === n ? null : n)}
        >{n}</button>
      ))}
    </div>
    <div className="co-score-labels"><span>{low}</span><span>{high}</span></div>
  </div>
);

export const Stat = ({ icon: Icon, label, value, sub, tone = 'blue' }) => (
  <div className="co-stat">
    {Icon && <span className={`co-stat-ico ${tone}`}><Icon size={16} /></span>}
    <div style={{ minWidth: 0 }}>
      <div className="co-stat-label">{label}</div>
      <div className="co-stat-value">{value}</div>
      {sub && <div className="co-stat-sub">{sub}</div>}
    </div>
  </div>
);

export const Empty = ({ icon: Icon, title, text, action }) => (
  <div className="co-empty">
    {Icon && <div className="ico"><Icon size={24} /></div>}
    <h4>{title}</h4>
    {text && <p>{text}</p>}
    {action}
  </div>
);

export const Skeleton = ({ lines = 3 }) => (
  <div className="co-card co-skel-wrap">
    {Array.from({ length: lines }).map((_, i) => <div key={i} className="aic-skel" style={{ width: `${90 - i * 15}%` }} />)}
  </div>
);

/**
 * Responsive SVG line chart.
 * series: [{ label, color, points: [{ x: 'YYYY-MM-DD', y: number }] }]
 */
export const LineChart = ({ series: rawSeries, height = 200, unit = '', L }) => {
  const [hover, setHover] = useState(null);
  // One point per day per series (the latest entry wins)
  const series = rawSeries.map((s) => ({ ...s, points: Object.values(Object.fromEntries(s.points.map((p) => [p.x, p]))) }));
  const all = series.flatMap((s) => s.points);
  if (all.length < 2) return <p className="co-muted" style={{ margin: '1rem 0' }}>{L ? L('Not enough data yet — add at least two entries.', 'لا توجد بيانات كافية بعد — أضف قراءتين على الأقل.') : '—'}</p>;
  const xs = [...new Set(all.map((p) => p.x))].sort();
  const ys = all.map((p) => p.y);
  let min = Math.min(...ys);
  let max = Math.max(...ys);
  const pad = (max - min) * 0.12 || 1;
  min -= pad;
  max += pad;
  const W = 640;
  const H = height;
  const left = 44;
  const right = 12;
  const top = 12;
  const bottom = 26;
  const tx = (x) => left + (xs.length === 1 ? 0 : (xs.indexOf(x) * (W - left - right)) / (xs.length - 1));
  const ty = (y) => top + ((max - y) * (H - top - bottom)) / (max - min);
  const ticks = 4;
  const labelEvery = Math.max(1, Math.ceil(xs.length / 6));
  return (
    <div className="co-chart" onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={series.map((s) => s.label).join(', ')}>
        {Array.from({ length: ticks + 1 }).map((_, i) => {
          const v = min + ((max - min) * i) / ticks;
          return (
            <g key={i}>
              <line x1={left} x2={W - right} y1={ty(v)} y2={ty(v)} className="grid" />
              <text x={left - 6} y={ty(v) + 4} textAnchor="end" className="axis">{Math.round(v * 10) / 10}</text>
            </g>
          );
        })}
        {xs.map((x, i) => (i % labelEvery === 0 || i === xs.length - 1) && (
          <text key={x} x={tx(x)} y={H - 6} textAnchor="middle" className="axis">{L ? L.date(x, { day: 'numeric', month: 'short' }) : x.slice(5)}</text>
        ))}
        {series.map((s) => {
          const pts = s.points.slice().sort((a, b) => a.x.localeCompare(b.x));
          const d = pts.map((p, i) => `${i ? 'L' : 'M'}${tx(p.x).toFixed(1)},${ty(p.y).toFixed(1)}`).join(' ');
          return (
            <g key={s.label}>
              <path d={d} fill="none" stroke={s.color} strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
              {pts.map((p) => <circle key={p.x} cx={tx(p.x)} cy={ty(p.y)} r={hover === p.x ? 5 : 3} fill={s.color} />)}
            </g>
          );
        })}
        {xs.map((x, i) => {
          const w = (W - left - right) / Math.max(1, xs.length - 1);
          return <rect key={x} x={tx(x) - w / 2} y={0} width={w} height={H} fill="transparent" onMouseEnter={() => setHover(x)} onTouchStart={() => setHover(x)} data-i={i} />;
        })}
        {hover && <line x1={tx(hover)} x2={tx(hover)} y1={top} y2={H - bottom} className="hover-line" />}
      </svg>
      <div className="co-chart-foot">
        {hover ? (
          <span className="co-chart-tip">
            <strong>{L ? L.date(hover) : hover}</strong>
            {series.map((s) => {
              const p = s.points.find((q) => q.x === hover);
              return p ? <span key={s.label}><i style={{ background: s.color }} />{s.label}: {Math.round(p.y * 10) / 10}{unit}</span> : null;
            })}
          </span>
        ) : (
          <span className="co-legend">{series.map((s) => <span key={s.label}><i style={{ background: s.color }} />{s.label}</span>)}</span>
        )}
      </div>
    </div>
  );
};

/** Small inline status chip. */
export const Chip = ({ tone = 'neutral', children }) => <span className={`co-chip ${tone}`}>{children}</span>;
