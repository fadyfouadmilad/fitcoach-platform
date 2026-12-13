import React from 'react';

const CmsLayout = ({ children, previewContent }) => {
  return (
    <div className="admin-layout-grid">
      {/* LEFT COLUMN: Editor Panels */}
      <div className="admin-content-stack">
        {children}
      </div>

      {/* RIGHT COLUMN: Real-Time Live Preview */}
      {previewContent && (
        <div className="sticky-preview-wrapper">
          {previewContent}
        </div>
      )}
    </div>
  );
};

export default CmsLayout;
