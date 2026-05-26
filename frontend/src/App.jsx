import React, { useState, useEffect } from 'react';
import { Bot, Settings, Database, Sparkles, RefreshCw, LogOut } from 'lucide-react';
import UploadPanel from './components/UploadPanel';
import ChatPanel from './components/ChatPanel';
import PipelineVisualizer from './components/PipelineVisualizer';
import ApiKeyModal from './components/ApiKeyModal';

export default function App() {
  const [documents, setDocuments] = useState([]);
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedProvider, setSelectedProvider] = useState('gemini');
  
  // Pipeline projection states
  const [activeQueryText, setActiveQueryText] = useState('');
  const [retrievedChunks, setRetrievedChunks] = useState([]);
  
  // Modals state
  const [isApiModalOpen, setIsApiModalOpen] = useState(false);

  useEffect(() => {
    // Initial fetch of loaded documents
    fetchDocuments();
    
    // Check if API keys exist, if not, open modal automatically as helpful onboarding
    const geminiKey = localStorage.getItem('gemini_api_key');
    const openaiKey = localStorage.getItem('openai_api_key');
    if (!geminiKey && !openaiKey) {
      setTimeout(() => setIsApiModalOpen(true), 1200);
    }
  }, []);

  const getHeaders = () => {
    const headers = { 'Content-Type': 'application/json' };
    const geminiKey = localStorage.getItem('gemini_api_key');
    const openaiKey = localStorage.getItem('openai_api_key');
    if (geminiKey) headers['X-Gemini-API-Key'] = geminiKey;
    if (openaiKey) headers['X-OpenAI-API-Key'] = openaiKey;
    return headers;
  };

  const fetchDocuments = async () => {
    try {
      const response = await fetch('http://127.0.0.1:8000/documents');
      if (response.ok) {
        const data = await response.json();
        setDocuments(data);
      }
    } catch (err) {
      console.error("Failed to load documents list:", err);
    }
  };

  // Validates if required key is set
  const validateApiKey = () => {
    const geminiKey = localStorage.getItem('gemini_api_key');
    const openaiKey = localStorage.getItem('openai_api_key');
    
    if (selectedProvider === 'gemini' && !geminiKey) {
      alert("Missing Gemini API Key. Please configure it in settings to continue.");
      setIsApiModalOpen(true);
      return false;
    }
    if (selectedProvider === 'openai' && !openaiKey) {
      alert("Missing OpenAI API Key. Please configure it in settings to continue.");
      setIsApiModalOpen(true);
      return false;
    }
    return true;
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim()) return;
    if (!validateApiKey()) return;

    const userQuery = inputValue;
    setInputValue('');
    setLoading(true);

    // Append user message immediately
    const updatedMessages = [...messages, { role: 'user', content: userQuery }];
    setMessages(updatedMessages);

    try {
      const response = await fetch('http://127.0.0.1:8000/query', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          query: userQuery,
          provider: selectedProvider,
          k: 4
        })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.detail || "Query failed");
      }

      const data = await response.json();

      // Append assistant answer
      setMessages([...updatedMessages, {
        role: 'ai',
        content: data.answer,
        retrieved_chunks: data.retrieved_chunks
      }]);

      // Set active projection details for visualizer
      setActiveQueryText(userQuery);
      setRetrievedChunks(data.retrieved_chunks || []);

    } catch (err) {
      setMessages([...updatedMessages, {
        role: 'ai',
        content: `⚠️ **API Query Error:** ${err.message}`
      }]);
    } finally {
      setLoading(false);
    }
  };

  const handleRunQuickAction = async (actionType, filename) => {
    if (!validateApiKey()) return;
    setLoading(true);

    const actionNames = {
      'summary': 'Executive Summary',
      'keywords': 'Key Terminology Glossary',
      'questions': 'Practice Exam Q&As'
    };

    const userLogMessage = { 
      role: 'user', 
      content: `[System Action] Generating **${actionNames[actionType]}** for document *'${filename}'*...` 
    };
    const updatedMessages = [...messages, userLogMessage];
    setMessages(updatedMessages);

    try {
      const response = await fetch('http://127.0.0.1:8000/quick-action', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          action_type: actionType,
          filename: filename,
          provider: selectedProvider
        })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.detail || "Action failed");
      }

      const data = await response.json();

      setMessages([...updatedMessages, {
        role: 'ai',
        content: data.result
      }]);

    } catch (err) {
      setMessages([...updatedMessages, {
        role: 'ai',
        content: `⚠️ **Action Error:** ${err.message}`
      }]);
    } finally {
      setLoading(false);
    }
  };

  const handleClearDatabase = async () => {
    if (!window.confirm("Are you sure you want to completely wipe the Vector Database and delete all indexed documents?")) return;
    
    try {
      const response = await fetch('http://127.0.0.1:8000/clear', {
        method: 'POST'
      });
      if (response.ok) {
        setDocuments([]);
        setMessages([]);
        setActiveQueryText('');
        setRetrievedChunks([]);
      }
    } catch (err) {
      console.error("Clear database failed:", err);
    }
  };

  return (
    <div className="app-container">
      {/* Header bar / Navbar */}
      <header className="navbar">
        <div className="brand">
          <div className="logo-icon">
            <Bot size={22} />
          </div>
          <span className="brand-title">RAG Document Assistant</span>
        </div>

        <div className="nav-actions">
          {/* LLM Model Provider Selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: '500' }}>Provider:</span>
            <select 
              className="select-provider"
              value={selectedProvider}
              onChange={(e) => setSelectedProvider(e.target.value)}
            >
              <option value="gemini">Gemini Pro</option>
              <option value="openai">OpenAI GPT-4o-mini</option>
            </select>
          </div>

          {/* Config Settings trigger */}
          <button className="btn btn-secondary" onClick={() => setIsApiModalOpen(true)}>
            <Settings size={16} /> Keys Settings
          </button>

          {/* Clear DB trigger */}
          <button 
            className="btn btn-danger" 
            disabled={documents.length === 0}
            onClick={handleClearDatabase}
          >
            <RefreshCw size={14} /> Wipe Store
          </button>
        </div>
      </header>

      {/* Main dashboard workspace grid */}
      <main className="dashboard-grid">
        <aside className="sidebar">
          <UploadPanel 
            documents={documents}
            onUploadSuccess={fetchDocuments}
            onDeleteSuccess={fetchDocuments}
            onRunQuickAction={handleRunQuickAction}
            selectedProvider={selectedProvider}
          />
        </aside>

        <section className="main-content">
          <div style={{ height: '100%', overflow: 'hidden' }}>
            <ChatPanel 
              messages={messages}
              inputValue={inputValue}
              setInputValue={setInputValue}
              onSendMessage={handleSendMessage}
              onClearChat={() => setMessages([])}
              loading={loading}
              documentsCount={documents.length}
            />
          </div>
          <div style={{ height: '100%', overflow: 'hidden' }}>
            <PipelineVisualizer 
              queryText={activeQueryText}
              retrievedChunks={retrievedChunks}
              selectedProvider={selectedProvider}
            />
          </div>
        </section>
      </main>

      {/* API Configuration Modal */}
      <ApiKeyModal 
        isOpen={isApiModalOpen}
        onClose={() => setIsApiModalOpen(false)}
      />
    </div>
  );
}
