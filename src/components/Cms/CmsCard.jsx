import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

const CmsCard = ({ 
  title, 
  icon, 
  children, 
  collapsible = true, 
  initialExpanded = true,
  actionButton 
}) => {
  const [expanded, setExpanded] = useState(initialExpanded);

  return (
    <div className="admin-card" style={{ display: 'flex', flexDirection: 'column' }}>
      <div 
        className="admin-card-header" 
        style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          cursor: collapsible ? 'pointer' : 'default',
          userSelect: 'none',
          paddingBottom: expanded ? '0.75rem' : 0,
          borderBottom: expanded ? '1px solid rgba(255,255,255,0.03)' : 'none',
          marginBottom: expanded ? '1.25rem' : 0
        }}
        onClick={() => collapsible && setExpanded(!expanded)}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontWeight: 700, fontSize: '1.1rem', color: 'var(--text-primary)' }}>
          {icon && <span style={{ color: 'var(--text-secondary)', display: 'inline-flex' }}>{icon}</span>}
          <span>{title}</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }} onClick={(e) => e.stopPropagation()}>
          {actionButton}
          {collapsible && (
            <button 
              type="button" 
              className="editor-btn" 
              style={{ width: '28px', height: '28px', border: 'none', background: 'transparent' }}
              onClick={() => setExpanded(!expanded)}
            >
              {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <div className="admin-card-body" style={{ animation: 'fade-in 0.2s ease' }}>
          {children}
        </div>
      )}
    </div>
  );
};

export default CmsCard;
