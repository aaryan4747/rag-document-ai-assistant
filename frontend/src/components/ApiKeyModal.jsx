import React, { useState, useEffect } from 'react';
import { X, Key, Info, Eye, EyeOff } from 'lucide-react';

export default function ApiKeyModal({ isOpen, onClose }) {
  const [geminiKey, setGeminiKey] = useState('');
  const [openaiKey, setOpenaiKey] = useState('');
  const [showGemini, setShowGemini] = useState(false);
  const [showOpenai, setShowOpenai] = useState(false);

  useEffect(() => {
    // Load existing keys from local storage
    setGeminiKey(localStorage.getItem('gemini_api_key') || '');
    setOpenaiKey(localStorage.getItem('openai_api_key') || '');
  }, [isOpen]);

  const handleSave = () => {
    localStorage.setItem('gemini_api_key', geminiKey.strip ? geminiKey.strip() : geminiKey.trim());
    localStorage.setItem('openai_api_key', openaiKey.strip ? openaiKey.strip() : openaiKey.trim());
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">
            <Key className="welcome-tag-icon" style={{ color: 'var(--color-primary)' }} size={20} />
            API Configurations
          </h3>
          <button className="btn-icon" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
          Configuring API keys lets you query LLMs directly from your browser. Keys are stored locally on your device and are sent in headers strictly to process embeddings and generation.
        </p>

        {/* Gemini Form Group */}
        <div className="form-group">
          <label className="form-label" htmlFor="gemini-key">Gemini API Key</label>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <input
              id="gemini-key"
              type={showGemini ? 'text' : 'password'}
              className="form-input"
              style={{ width: '100%', paddingRight: '2.5rem' }}
              placeholder="AIzaSy..."
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
            />
            <button
              type="button"
              className="btn-icon"
              style={{ position: 'absolute', right: '8px' }}
              onClick={() => setShowGemini(!showGemini)}
            >
              {showGemini ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '3px' }}>
            <Info size={12} /> Get a free key at Google AI Studio
          </span>
        </div>

        {/* OpenAI Form Group */}
        <div className="form-group">
          <label className="form-label" htmlFor="openai-key">OpenAI API Key</label>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <input
              id="openai-key"
              type={showOpenai ? 'text' : 'password'}
              className="form-input"
              style={{ width: '100%', paddingRight: '2.5rem' }}
              placeholder="sk-proj-..."
              value={openaiKey}
              onChange={(e) => setOpenaiKey(e.target.value)}
            />
            <button
              type="button"
              className="btn-icon"
              style={{ position: 'absolute', right: '8px' }}
              onClick={() => setShowOpenai(!showOpenai)}
            >
              {showOpenai ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '3px' }}>
            <Info size={12} /> Required for GPT-4o-mini features
          </span>
        </div>

        {/* Save/Cancel actions */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '0.5rem' }}>
          <button className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary" onClick={handleSave}>
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
}
