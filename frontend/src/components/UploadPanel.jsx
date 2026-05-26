import React, { useState, useRef } from 'react';
import { Upload, FileText, Trash2, BookOpen, KeyRound, Sparkles, HelpCircle, Loader2 } from 'lucide-react';
import confetti from 'canvas-confetti';

export default function UploadPanel({ documents, onUploadSuccess, onDeleteSuccess, onRunQuickAction, selectedProvider }) {
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedFileForAction, setSelectedFileForAction] = useState('');
  const fileInputRef = useRef(null);

  const getHeaders = () => {
    const headers = {};
    const geminiKey = localStorage.getItem('gemini_api_key');
    const openaiKey = localStorage.getItem('openai_api_key');
    if (geminiKey) headers['X-Gemini-API-Key'] = geminiKey;
    if (openaiKey) headers['X-OpenAI-API-Key'] = openaiKey;
    return headers;
  };

  const uploadFile = async (file) => {
    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await fetch(`http://127.0.0.1:8000/upload?provider=${selectedProvider}`, {
        method: 'POST',
        headers: getHeaders(),
        body: formData
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.detail || 'Failed to upload document');
      }

      const data = await response.json();
      onUploadSuccess();
      
      // Select the uploaded file as default for quick actions
      setSelectedFileForAction(file.name);

      // Trigger Confetti!
      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.7 },
        colors: ['#8b5cf6', '#ec4899', '#3b82f6', '#10b981']
      });

    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setDragging(true);
  };

  const handleDragLeave = () => {
    setDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      uploadFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      uploadFile(e.target.files[0]);
    }
  };

  const handleDelete = async (filename) => {
    try {
      const response = await fetch(`http://127.0.0.1:8000/documents/${encodeURIComponent(filename)}`, {
        method: 'DELETE'
      });
      if (response.ok) {
        onDeleteSuccess();
        if (selectedFileForAction === filename) {
          setSelectedFileForAction(documents.find(d => d.filename !== filename)?.filename || '');
        }
      }
    } catch (err) {
      console.error("Delete failed:", err);
    }
  };

  const executeAction = (actionType) => {
    const fileToUse = selectedFileForAction || documents[0]?.filename;
    if (fileToUse) {
      onRunQuickAction(actionType, fileToUse);
    }
  };

  return (
    <div className="card-glass" style={{ height: '100%', gap: '1.25rem' }}>
      <h3 className="sidebar-title">
        <Upload size={18} style={{ color: 'var(--color-primary)' }} />
        Document Engine
      </h3>

      {/* Drag & Drop Zone */}
      <div
        className={`upload-zone ${dragging ? 'dragging' : ''}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current.click()}
      >
        <input
          type="file"
          ref={fileInputRef}
          style={{ display: 'none' }}
          accept=".pdf,.docx,.txt"
          onChange={handleFileChange}
        />
        {uploading ? (
          <>
            <Loader2 className="upload-zone-icon" style={{ animation: 'spin 2s linear infinite', color: 'var(--color-primary)' }} size={32} />
            <p className="upload-zone-text" style={{ color: 'var(--text-primary)', fontWeight: '500' }}>
              Vectorizing & Indexing...
            </p>
          </>
        ) : (
          <>
            <Upload className="upload-zone-icon" size={32} />
            <p className="upload-zone-text">
              Drag & drop here or <strong>browse</strong>
            </p>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              Supports PDF, DOCX, TXT up to 25MB
            </span>
          </>
        )}
      </div>

      {error && (
        <div style={{ color: 'var(--color-danger)', fontSize: '0.78rem', background: 'rgba(239, 68, 68, 0.08)', padding: '0.5rem', borderRadius: '8px', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
          ⚠️ {error}
        </div>
      )}

      {/* Uploaded Documents List */}
      <div>
        <h4 className="sidebar-title" style={{ fontSize: '0.85rem', marginBottom: '0.5rem', color: 'var(--text-secondary)' }}>
          Indexed Corpus ({documents.length})
        </h4>
        {documents.length === 0 ? (
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontStyle: 'italic', textAlign: 'center', margin: '1rem 0' }}>
            No documents indexed yet.
          </p>
        ) : (
          <div className="document-list">
            {documents.map((doc, idx) => (
              <div className="document-item" key={idx}>
                <div className="doc-info">
                  <FileText size={16} style={{ color: doc.type === 'pdf' ? 'var(--color-danger)' : doc.type === 'docx' ? 'var(--color-accent)' : 'var(--text-secondary)' }} />
                  <div style={{ overflow: 'hidden' }}>
                    <div className="doc-name" title={doc.filename}>{doc.filename}</div>
                    <div className="doc-meta">{doc.chunks_count} vector chunks</div>
                  </div>
                </div>
                <button className="btn-icon" style={{ color: 'rgba(239, 68, 68, 0.6)' }} onClick={() => handleDelete(doc.filename)}>
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Preset Quick Actions */}
      <div style={{ marginTop: 'auto' }}>
        <h4 className="sidebar-title" style={{ fontSize: '0.85rem', marginBottom: '0.5rem', color: 'var(--text-secondary)' }}>
          Quick Analysis
        </h4>
        
        {documents.length > 1 && (
          <select 
            className="select-provider" 
            style={{ width: '100%', fontSize: '0.8rem', padding: '0.4rem 0.8rem', marginBottom: '0.5rem' }}
            value={selectedFileForAction}
            onChange={(e) => setSelectedFileForAction(e.target.value)}
          >
            {documents.map((d, i) => (
              <option key={i} value={d.filename}>{d.filename}</option>
            ))}
          </select>
        )}

        <div className="quick-actions">
          <button 
            className="quick-action-btn"
            disabled={documents.length === 0 || uploading}
            onClick={() => executeAction('summary')}
          >
            <BookOpen size={14} style={{ marginRight: '6px', color: 'var(--color-primary)' }} />
            Executive Summary
          </button>
          
          <button 
            className="quick-action-btn"
            disabled={documents.length === 0 || uploading}
            onClick={() => executeAction('keywords')}
          >
            <KeyRound size={14} style={{ marginRight: '6px', color: 'var(--color-accent)' }} />
            Key Terminology Glossary
          </button>
          
          <button 
            className="quick-action-btn"
            disabled={documents.length === 0 || uploading}
            onClick={() => executeAction('questions')}
          >
            <HelpCircle size={14} style={{ marginRight: '6px', color: 'var(--color-secondary)' }} />
            Practice Q&A Generator
          </button>
        </div>
      </div>
    </div>
  );
}
