import React, { useState, useRef, useEffect } from 'react';
import { Send, Sparkles, MessageSquare, Trash2, Download, Bot, User, CornerDownLeft, Eye, HelpCircle } from 'lucide-react';

export default function ChatPanel({ 
  messages, 
  inputValue, 
  setInputValue, 
  onSendMessage, 
  onClearChat, 
  loading, 
  documentsCount 
}) {
  const [selectedCitation, setSelectedCitation] = useState(null);
  const chatEndRef = useRef(null);

  useEffect(() => {
    // Scroll to bottom on new messages
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSendMessage();
    }
  };

  const handleCitationClick = (citationNum, retrievedChunks) => {
    const idx = parseInt(citationNum, 10) - 1;
    if (retrievedChunks && retrievedChunks[idx]) {
      setSelectedCitation(retrievedChunks[idx]);
    }
  };

  // Safe and ultra-responsive lightweight Markdown parser
  const renderMarkdown = (text, retrievedChunks) => {
    if (!text) return '';

    // Split text into paragraphs
    const paragraphs = text.split('\n');

    return paragraphs.map((paragraph, pIdx) => {
      let content = paragraph.trim();
      if (!content) return null;

      // Handle Headers
      if (content.startsWith('### ')) {
        return <h3 key={pIdx}>{renderTextWithCitations(content.slice(4), retrievedChunks)}</h3>;
      }
      if (content.startsWith('## ')) {
        return <h2 key={pIdx}>{renderTextWithCitations(content.slice(3), retrievedChunks)}</h2>;
      }
      if (content.startsWith('# ')) {
        return <h1 key={pIdx}>{renderTextWithCitations(content.slice(2), retrievedChunks)}</h1>;
      }

      // Handle Bullet Points
      if (content.startsWith('- ') || content.startsWith('* ')) {
        return (
          <ul key={pIdx}>
            <li>{renderTextWithCitations(content.slice(2), retrievedChunks)}</li>
          </ul>
        );
      }

      // Handle Numbered Lists
      const numMatch = content.match(/^(\d+)\.\s(.*)/);
      if (numMatch) {
        return (
          <ol key={pIdx} start={numMatch[1]}>
            <li>{renderTextWithCitations(numMatch[2], retrievedChunks)}</li>
          </ol>
        );
      }

      return <p key={pIdx}>{renderTextWithCitations(content, retrievedChunks)}</p>;
    });
  };

  const renderTextWithCitations = (text, retrievedChunks) => {
    // Highlight **bold** texts
    const boldRegex = /\*\*(.*?)\*\*/g;
    let parts = [];
    let lastIndex = 0;
    let match;

    // We do double-pass or custom parser to handle bolding and bracket citations [1]
    const citationRegex = /\[(\d+)\]/g;
    
    // Simple parser: first parse bolding, then parse citations
    // To make it easy and super robust:
    const boldAndCitationParser = (str) => {
      const tokens = [];
      let tempIdx = 0;
      const combinedRegex = /(\*\*.*?\*\*|\[\d+\])/g;
      let m;

      while ((m = combinedRegex.exec(str)) !== null) {
        if (m.index > tempIdx) {
          tokens.push({ type: 'text', value: str.slice(tempIdx, m.index) });
        }
        
        const val = m[0];
        if (val.startsWith('**') && val.endsWith('**')) {
          tokens.push({ type: 'bold', value: val.slice(2, -2) });
        } else if (val.startsWith('[') && val.endsWith(']')) {
          tokens.push({ type: 'citation', value: val.slice(1, -1) });
        }
        
        tempIdx = combinedRegex.lastIndex;
      }

      if (tempIdx < str.length) {
        tokens.push({ type: 'text', value: str.slice(tempIdx) });
      }

      return tokens.map((token, tIdx) => {
        if (token.type === 'bold') {
          return <strong key={tIdx} style={{ color: 'var(--text-primary)', fontWeight: '600' }}>{token.value}</strong>;
        }
        if (token.type === 'citation') {
          return (
            <span 
              key={tIdx} 
              className="citation-pill"
              onClick={() => handleCitationClick(token.value, retrievedChunks)}
            >
              {token.value}
            </span>
          );
        }
        return token.value;
      });
    };

    return boldAndCitationParser(text);
  };

  const handleExportChat = () => {
    if (messages.length === 0) return;
    
    let mdContent = `# RAG Document Assistant Chat Export\n\nGenerated on: ${new Date().toLocaleString()}\n\n---\n\n`;
    
    messages.forEach((msg) => {
      const sender = msg.role === 'user' ? 'USER' : 'ASSISTANT';
      mdContent += `### **[${sender}]**\n${msg.content}\n\n`;
      if (msg.retrieved_chunks && msg.retrieved_chunks.length > 0) {
        mdContent += `#### *Sources Cited:*\n`;
        msg.retrieved_chunks.forEach((chunk, i) => {
          mdContent += `* [${i + 1}] ${chunk.metadata.source} (Page ${chunk.metadata.page}): "${chunk.text.substring(0, 150)}..."\n`;
        });
        mdContent += `\n`;
      }
      mdContent += `---\n\n`;
    });

    const blob = new Blob([mdContent], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rag_chat_history_${Date.now()}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="chat-container">
      {/* Chat header panel */}
      <div className="chat-header">
        <div className="chat-header-title">Conversational Analysis</div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button 
            className="btn btn-secondary" 
            style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
            disabled={messages.length === 0}
            onClick={handleExportChat}
          >
            <Download size={14} /> Export
          </button>
          <button 
            className="btn btn-danger" 
            style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
            disabled={messages.length === 0}
            onClick={onClearChat}
          >
            <Trash2 size={14} /> Clear
          </button>
        </div>
      </div>

      {/* Main chat stream */}
      <div className="chat-history">
        {messages.length === 0 ? (
          <div className="welcome-screen">
            <div className="welcome-icon">
              <Bot size={44} />
            </div>
            <h2 className="welcome-title">RAG Document Intelligence</h2>
            <p className="welcome-desc">
              Interact seamlessly with your PDFs, notes, policy manuals, and books. Ask complex questions, and the AI will extract answers using only your indexed facts.
            </p>
            <div className="welcome-features">
              <div className="feature-tag">
                <Sparkles className="feature-tag-icon" size={16} />
                <span>Multi-Doc Synthesis</span>
              </div>
              <div className="feature-tag">
                <Eye className="feature-tag-icon" size={16} />
                <span>Source Citations</span>
              </div>
              <div className="feature-tag">
                <HelpCircle className="feature-tag-icon" size={16} />
                <span>Practice Quizzes</span>
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg, index) => (
            <div key={index} className={`message ${msg.role === 'user' ? 'message-user' : 'message-ai'}`}>
              <div className={`avatar ${msg.role === 'user' ? 'avatar-user' : 'avatar-ai'}`}>
                {msg.role === 'user' ? <User size={18} /> : <Bot size={18} />}
              </div>
              <div className="message-bubble">
                {renderMarkdown(msg.content, msg.retrieved_chunks)}
              </div>
            </div>
          ))
        )}

        {loading && (
          <div className="message message-ai">
            <div className="avatar avatar-ai">
              <Bot size={18} />
            </div>
            <div className="message-bubble" style={{ display: 'flex', alignItems: 'center', height: '42px' }}>
              <div className="typing-indicator">
                <div className="typing-dot"></div>
                <div className="typing-dot"></div>
                <div className="typing-dot"></div>
              </div>
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Selected Citation Details Card */}
      {selectedCitation && (
        <div style={{ padding: '0 2rem' }}>
          <div className="source-details-panel">
            <div className="source-details-header">
              <span>📖 CITATION SOURCE DETAILS</span>
              <button 
                className="btn-icon" 
                style={{ height: '20px', width: '20px', padding: 0 }} 
                onClick={() => setSelectedCitation(null)}
              >
                ×
              </button>
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              <strong>Document:</strong> {selectedCitation.source} &nbsp;|&nbsp; <strong>Page:</strong> {selectedCitation.metadata.page} &nbsp;|&nbsp; <strong>Relevance Similarity:</strong> {(selectedCitation.similarity_score * 100).toFixed(1)}%
            </div>
            <div className="source-details-body">
              "... {selectedCitation.text} ..."
            </div>
          </div>
        </div>
      )}

      {/* Input query section */}
      <div className="chat-input-area">
        <div className="input-wrapper">
          <input
            type="text"
            className="chat-input"
            placeholder={documentsCount === 0 ? "⚠️ Upload documents on the sidebar to get started..." : "Ask questions about your uploaded documents..."}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyPress}
            disabled={loading || documentsCount === 0}
          />
          <button 
            className="btn btn-primary" 
            style={{ borderRadius: '10px', padding: '0.5rem 1rem' }}
            onClick={onSendMessage}
            disabled={loading || !inputValue.trim() || documentsCount === 0}
          >
            Send <CornerDownLeft size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
