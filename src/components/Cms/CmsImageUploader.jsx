import React, { useState, useRef } from 'react';
import { Upload, Trash2, RotateCw, RefreshCw, AlertTriangle, Image as ImageIcon } from 'lucide-react';
import { cmsService } from '../../services/api';
import { useTranslation } from 'react-i18next';
import CmsMediaPicker from './CmsMediaPicker';

const CmsImageUploader = ({ 
  label, 
  value, 
  onChange, 
  fieldKey = 'image', 
  aspectRatio = 'square',
  maxSizeMB = 5
}) => {
  const { i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';

  const [editor, setEditor] = useState({ zoom: 1, rotate: 0, file: null, src: '' });
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  
  const fileInputRef = useRef(null);

  const text = {
    en: {
      dragHint: 'Drag & drop image here or click to select',
      sizeLimit: `Accepts JPG, PNG, WEBP up to ${maxSizeMB}MB`,
      zoom: 'Zoom',
      rotate: 'Rotate',
      reset: 'Reset',
      errorFormat: 'Invalid file type. Please upload JPG, PNG, or WEBP.',
      errorSize: `File size exceeds ${maxSizeMB}MB limit.`,
      errorUpload: 'File upload failed. Please try again.',
      chooseLib: 'Media Library'
    },
    ar: {
      dragHint: 'اسحب وأسقط الصورة هنا أو اضغط للاختيار',
      sizeLimit: `يقبل صيغ JPG, PNG, WEBP بحجم أقصى ${maxSizeMB} ميجا`,
      zoom: 'تغيير القياس',
      rotate: 'تدوير',
      reset: 'إلغاء',
      errorFormat: 'صيغة ملف غير صالحة. يرجى رفع JPG, PNG, WEBP',
      errorSize: `حجم الملف يتجاوز الحد المسموح ${maxSizeMB} ميجا`,
      errorUpload: 'فشل رفع الملف. يرجى المحاولة مرة أخرى.',
      chooseLib: 'مكتبة الوسائط'
    }
  };

  const activeText = text[lang];

  // Drag over handler
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  // Drop handler
  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processSelectedFile(e.dataTransfer.files[0]);
    }
  };

  // Select handler
  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
  };

  // Process file, load reader and trigger editor
  const processSelectedFile = (file) => {
    // Validate type
    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setErrorMsg(activeText.errorFormat);
      return;
    }

    // Validate size
    if (file.size > maxSizeMB * 1024 * 1024) {
      setErrorMsg(activeText.errorSize);
      return;
    }

    setErrorMsg('');
    const reader = new FileReader();
    reader.onload = () => {
      const editorState = { zoom: 1, rotate: 0, file, src: reader.result };
      setEditor(editorState);
      compileAndUploadImage(editorState);
    };
    reader.readAsDataURL(file);
  };

  // Compile crop/zoom/rotation to Canvas, WebP compression and trigger upload
  const compileAndUploadImage = async (editorState) => {
    if (!editorState.file) return;

    const img = new Image();
    img.onload = async () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      // Optimize dimension to max 800px
      const maxDim = 800;
      let w = img.width;
      let h = img.height;
      if (w > maxDim || h > maxDim) {
        if (w > h) {
          h = Math.round((h * maxDim) / w);
          w = maxDim;
        } else {
          w = Math.round((w * maxDim) / h);
          h = maxDim;
        }
      }

      // Compute rotated dimensions
      const rad = (editorState.rotate * Math.PI) / 180;
      const absCos = Math.abs(Math.cos(rad));
      const absSin = Math.abs(Math.sin(rad));
      const finalW = Math.round(w * absCos + h * absSin);
      const finalH = Math.round(w * absSin + h * absCos);

      canvas.width = finalW;
      canvas.height = finalH;

      // Transform context
      ctx.translate(finalW / 2, finalH / 2);
      ctx.rotate(rad);
      ctx.scale(editorState.zoom, editorState.zoom);
      ctx.drawImage(img, -w / 2, -h / 2, w, h);

      canvas.toBlob(async (blob) => {
        if (!blob) {
          setErrorMsg(activeText.errorUpload);
          return;
        }

        const fileToUpload = new File([blob], `${fieldKey}_${Date.now()}.webp`, { type: 'image/webp' });
        const form = new FormData();
        form.append('file', fileToUpload);

        try {
          // Progress simulation
          let prg = 0;
          const prgInterval = setInterval(() => {
            prg += 10;
            setProgress(Math.min(prg, 90));
            if (prg >= 90) clearInterval(prgInterval);
          }, 80);

          const res = await cmsService.uploadFile(form);
          clearInterval(prgInterval);

          if (res.data && res.data.success) {
            setProgress(100);
            onChange(res.data.url);
            setEditor(prev => ({ ...prev, src: res.data.url, file: null, zoom: 1, rotate: 0 }));
          } else {
            setErrorMsg(activeText.errorUpload);
          }
        } catch (err) {
          console.error(err);
          setErrorMsg(activeText.errorUpload);
        } finally {
          setTimeout(() => setProgress(0), 1000);
        }
      }, 'image/webp', 0.82);
    };
    img.src = editorState.src;
  };

  const handleRotate = () => {
    const nextRotate = (editor.rotate + 90) % 360;
    const updated = { ...editor, rotate: nextRotate };
    setEditor(updated);
    if (editor.src && editor.file) {
      compileAndUploadImage(updated);
    } else if (value) {
      // Direct rotate url (we load image and rotate it)
      const state = { ...editor, src: value, rotate: nextRotate, file: new File([], 'temp') };
      setEditor(state);
      compileAndUploadImage(state);
    }
  };

  const handleZoomChange = (e) => {
    setEditor(prev => ({ ...prev, zoom: parseFloat(e.target.value) }));
  };

  const handleZoomRelease = () => {
    if (editor.src && editor.file) {
      compileAndUploadImage(editor);
    } else if (value) {
      const state = { ...editor, src: value, file: new File([], 'temp') };
      compileAndUploadImage(state);
    }
  };

  const removePhoto = () => {
    onChange('');
    setEditor({ zoom: 1, rotate: 0, file: null, src: '' });
  };

  return (
    <div className="form-group-admin" style={{ flexGrow: 1 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <label className="form-label-admin">{label}</label>
        {!value && (
          <button 
            type="button" 
            className="link-button" 
            style={{ fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.2rem' }}
            onClick={() => setPickerOpen(true)}
          >
            <ImageIcon size={12} /> {activeText.chooseLib}
          </button>
        )}
      </div>

      {value ? (
        <div className="upload-dropzone" style={{ padding: '0.75rem' }}>
          <div className="image-editor-container">
            <div className="image-crop-viewport" style={{ height: aspectRatio === 'banner' ? '120px' : '180px' }}>
              <img 
                src={value} 
                alt="Upload preview" 
                className="editable-image"
                style={{
                  transform: `scale(${editor.zoom}) rotate(${editor.rotate}deg)`,
                  objectFit: 'cover'
                }}
              />
            </div>
            
            <div className="editor-controls">
              <button 
                type="button" 
                className="editor-btn" 
                onClick={handleRotate} 
                title={activeText.rotate}
              >
                <RotateCw size={14} />
              </button>
              
              <div className="zoom-slider-wrapper">
                <span style={{ fontSize: '0.65rem', opacity: 0.6 }}>1x</span>
                <input 
                  type="range" 
                  min="1" 
                  max="2.5" 
                  step="0.05"
                  value={editor.zoom}
                  className="zoom-slider"
                  onChange={handleZoomChange}
                  onMouseUp={handleZoomRelease}
                  onTouchEnd={handleZoomRelease}
                />
                <span style={{ fontSize: '0.65rem', opacity: 0.6 }}>2.5x</span>
              </div>
              
              <button 
                type="button" 
                className="editor-btn" 
                style={{ color: 'var(--danger)' }} 
                onClick={removePhoto}
                title={activeText.reset}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div 
          className={`upload-dropzone ${dragActive ? 'drag-active' : ''}`}
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          {progress > 0 ? (
            <div>
              <RefreshCw size={24} className="spin-animation" style={{ color: 'var(--accent-blue-light)', marginBottom: '1rem' }} />
              <div className="upload-text">Uploading ({progress}%)</div>
              <div className="upload-progress-bar" style={{ width: `${progress}%` }}></div>
            </div>
          ) : (
            <>
              <div className="upload-icon-wrapper"><Upload size={30} /></div>
              <div className="upload-text">{activeText.dragHint}</div>
              <div className="upload-hint">{activeText.sizeLimit}</div>
            </>
          )}

          {errorMsg && (
            <div className="inline-error-msg" style={{ marginTop: '0.5rem' }}>
              <AlertTriangle size={12} /> {errorMsg}
            </div>
          )}

          <input 
            type="file" 
            ref={fileInputRef}
            accept="image/jpeg,image/png,image/webp" 
            style={{ display: 'none' }} 
            onChange={handleFileSelect}
          />
        </div>
      )}

      {/* Media Library Picker Modal */}
      <CmsMediaPicker 
        isOpen={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(url) => {
          onChange(url);
          setEditor(prev => ({ ...prev, src: url, file: null, zoom: 1, rotate: 0 }));
        }}
      />
    </div>
  );
};

export default CmsImageUploader;
