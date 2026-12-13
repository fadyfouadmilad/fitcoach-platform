import React, { useRef } from 'react';
import { Bold, Italic, List, Heading, Quote, Link } from 'lucide-react';
import { useTranslation } from 'react-i18next';

const CmsRichText = ({ 
  label, 
  value, 
  onChange, 
  placeholder = '',
  rows = 4,
  isRtl = false
}) => {
  const { i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';

  const textareaRef = useRef(null);

  // Helper to insert markdown tags at selection
  const insertTag = (tagType) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const selected = text.substring(start, end);

    let prefix = '';
    let suffix = '';

    switch (tagType) {
      case 'bold':
        prefix = '**';
        suffix = '**';
        break;
      case 'italic':
        prefix = '*';
        suffix = '*';
        break;
      case 'list':
        prefix = '\n- ';
        suffix = '';
        break;
      case 'heading':
        prefix = '\n### ';
        suffix = '';
        break;
      case 'quote':
        prefix = '\n> ';
        suffix = '';
        break;
      case 'link':
        prefix = '[';
        suffix = '](https://)';
        break;
      default:
        break;
    }

    const replacement = prefix + (selected || (tagType === 'link' ? 'Link Text' : 'Text')) + suffix;
    const newValue = text.substring(0, start) + replacement + text.substring(end);
    
    onChange(newValue);

    // Reposition cursor
    setTimeout(() => {
      textarea.focus();
      const newPos = start + prefix.length + (selected ? selected.length : 0) + suffix.length;
      textarea.setSelectionRange(newPos, newPos);
    }, 50);
  };

  return (
    <div className="form-group-admin" style={{ flexGrow: 1 }}>
      <label className="form-label-admin">{label}</label>
      
      <div 
        style={{ 
          border: '1px solid var(--border-light)', 
          borderRadius: 'var(--radius-sm)', 
          overflow: 'hidden',
          background: 'var(--bg-surface-raised)'
        }}
      >
        {/* Formatting Toolbar */}
        <div 
          style={{ 
            display: 'flex', 
            gap: '0.25rem', 
            padding: '0.4rem', 
            borderBottom: '1px solid var(--border-light)',
            background: 'rgba(255,255,255,0.01)',
            flexWrap: 'wrap'
          }}
        >
          <button 
            type="button" 
            className="editor-btn" 
            style={{ width: '28px', height: '28px' }}
            onClick={() => insertTag('bold')} 
            title="Bold"
          >
            <Bold size={14} />
          </button>
          
          <button 
            type="button" 
            className="editor-btn" 
            style={{ width: '28px', height: '28px' }}
            onClick={() => insertTag('italic')} 
            title="Italic"
          >
            <Italic size={14} />
          </button>
          
          <button 
            type="button" 
            className="editor-btn" 
            style={{ width: '28px', height: '28px' }}
            onClick={() => insertTag('list')} 
            title="Bullet List"
          >
            <List size={14} />
          </button>

          <button 
            type="button" 
            className="editor-btn" 
            style={{ width: '28px', height: '28px' }}
            onClick={() => insertTag('heading')} 
            title="Header"
          >
            <Heading size={14} />
          </button>

          <button 
            type="button" 
            className="editor-btn" 
            style={{ width: '28px', height: '28px' }}
            onClick={() => insertTag('quote')} 
            title="Blockquote"
          >
            <Quote size={14} />
          </button>

          <button 
            type="button" 
            className="editor-btn" 
            style={{ width: '28px', height: '28px' }}
            onClick={() => insertTag('link')} 
            title="Add Link"
          >
            <Link size={14} />
          </button>
        </div>

        {/* Text Area */}
        <textarea
          ref={textareaRef}
          rows={rows}
          className={`form-input-admin ${isRtl ? 'input-rtl' : ''}`}
          style={{ border: 'none', borderRadius: 0, background: 'transparent', resize: 'vertical' }}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </div>
  );
};

export default CmsRichText;
