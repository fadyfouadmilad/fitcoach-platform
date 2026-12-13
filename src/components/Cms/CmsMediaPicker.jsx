import React, { useState, useEffect } from 'react';
import { Search, Image, X, Check, Loader2 } from 'lucide-react';
import { cmsService } from '../../services/api';
import { useTranslation } from 'react-i18next';

const CmsMediaPicker = ({ isOpen, onClose, onSelect }) => {
  const { i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [selectedUrl, setSelectedUrl] = useState('');

  useEffect(() => {
    if (isOpen) {
      fetchMediaItems();
    }
  }, [isOpen]);

  const fetchMediaItems = async () => {
    setLoading(true);
    try {
      // Load gallery items (which represents the upload media library repository)
      const res = await cmsService.getGallery();
      if (res.data && res.data.success) {
        // Filter to images only
        const list = res.data.data || [];
        const imagesOnly = list.filter(item => item.file_type === 'image' || !item.file_type);
        setItems(imagesOnly);
      }
    } catch (err) {
      console.error('Failed to retrieve media library items', err);
    } finally {
      setLoading(false);
    }
  };

  const filteredItems = items.filter(item => {
    const url = item.file_path || '';
    const nameMatch = url.toLowerCase().includes(search.toLowerCase());
    const catMatch = !categoryFilter || item.category === categoryFilter;
    return nameMatch && catMatch;
  });

  if (!isOpen) return null;

  return (
    <div className="custom-prompt-overlay" style={{ zIndex: 1100 }}>
      <div 
        className="admin-card" 
        style={{ 
          width: '90%', 
          maxWidth: '720px', 
          maxHeight: '85vh', 
          display: 'flex', 
          flexDirection: 'column', 
          padding: '1.5rem',
          overflow: 'hidden'
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Image size={20} />
            {lang === 'ar' ? 'مكتبة الوسائط' : 'Media Library'}
          </h3>
          <button className="back-btn" style={{ width: '32px', height: '32px' }} onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* Filter bar */}
        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flexGrow: 1, minWidth: '200px' }}>
            <Search size={14} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input 
              type="text" 
              className="form-input-admin" 
              style={{ paddingLeft: '2.2rem' }}
              placeholder={lang === 'ar' ? 'البحث عن ملف...' : 'Search media by file name...'}
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <select 
            className="form-input-admin" 
            style={{ width: '150px' }}
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
          >
            <option value="">{lang === 'ar' ? 'كل الأقسام' : 'All Categories'}</option>
            <option value="gym">{lang === 'ar' ? 'النادي' : 'Gym'}</option>
            <option value="diet">{lang === 'ar' ? 'الوجبات' : 'Meals'}</option>
            <option value="results">{lang === 'ar' ? 'النتائج' : 'Results'}</option>
            <option value="profile">{lang === 'ar' ? 'الملف الشخصي' : 'Profile'}</option>
          </select>
        </div>

        {/* Grid Area */}
        <div style={{ flexGrow: 1, overflowY: 'auto', padding: '0.5rem', minHeight: '260px', background: 'rgba(0,0,0,0.1)', borderRadius: 'var(--radius-sm)' }}>
          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', minHeight: '200px' }}>
              <Loader2 className="spin-animation" size={28} />
            </div>
          ) : filteredItems.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', height: '100%', minHeight: '200px', color: 'var(--text-muted)' }}>
              <Image size={40} style={{ marginBottom: '0.5rem', opacity: 0.5 }} />
              <span>{lang === 'ar' ? 'لا توجد صور متوفرة في مكتبة الوسائط' : 'No images found in library'}</span>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '0.75rem' }}>
              {filteredItems.map(item => (
                <div 
                  key={item.id}
                  className={`media-library-cell ${selectedUrl === item.file_path ? 'selected' : ''}`}
                  style={{
                    aspectRatio: '1',
                    borderRadius: 'var(--radius-sm)',
                    overflow: 'hidden',
                    position: 'relative',
                    cursor: 'pointer',
                    border: selectedUrl === item.file_path ? '3px solid var(--accent-blue-light)' : '1px solid var(--border-light)',
                    background: '#000'
                  }}
                  onClick={() => setSelectedUrl(item.file_path)}
                >
                  <img 
                    src={item.file_path} 
                    alt="Media cell" 
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                  />
                  {selectedUrl === item.file_path && (
                    <div style={{ position: 'absolute', top: '0.25rem', right: '0.25rem', background: 'var(--accent-blue-light)', color: '#fff', borderRadius: '50%', width: '18px', height: '18px', display: 'flex', alignItems: 'center', justifySelf: 'center', justifyContent: 'center' }}>
                      <Check size={10} strokeWidth={3} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Action button */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.25rem' }}>
          <button className="btn btn-secondary btn-small" onClick={onClose}>
            {lang === 'ar' ? 'إلغاء' : 'Cancel'}
          </button>
          <button 
            className="btn btn-gold btn-small" 
            disabled={!selectedUrl}
            onClick={() => {
              if (selectedUrl) {
                onSelect(selectedUrl);
                onClose();
              }
            }}
          >
            {lang === 'ar' ? 'تأكيد الاختيار' : 'Choose Selected'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default CmsMediaPicker;
