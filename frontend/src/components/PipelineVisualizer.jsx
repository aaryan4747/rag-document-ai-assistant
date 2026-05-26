import React, { useState, useEffect } from 'react';
import { Database, Eye, Terminal, HelpCircle } from 'lucide-react';

export default function PipelineVisualizer({ queryText, retrievedChunks, selectedProvider }) {
  const [visualData, setVisualData] = useState({ chunks: [], query: null });
  const [hoveredNode, setHoveredNode] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchVisualPoints();
  }, [queryText, retrievedChunks]);

  const fetchVisualPoints = async () => {
    if (visualData.chunks.length === 0 && !queryText) {
      setLoading(true);
    }
    try {
      const geminiKey = localStorage.getItem('gemini_api_key');
      const openaiKey = localStorage.getItem('openai_api_key');
      const headers = {};
      if (geminiKey) headers['X-Gemini-API-Key'] = geminiKey;
      if (openaiKey) headers['X-OpenAI-API-Key'] = openaiKey;

      let url = `http://127.0.0.1:8000/visualize?provider=${selectedProvider}`;
      if (queryText) {
        url += `&query=${encodeURIComponent(queryText)}`;
      }

      const response = await fetch(url, { headers });
      if (response.ok) {
        const data = await response.json();
        setVisualData(data);
      }
    } catch (err) {
      console.error("Failed to load visual points:", err);
    } finally {
      setLoading(false);
    }
  };

  // Helper to map PCA coordinates cleanly to a 10% to 90% boundary inside the UI canvas
  const mapCoordinates = () => {
    const points = [...visualData.chunks];
    if (visualData.query) {
      points.push(visualData.query);
    }

    if (points.length === 0) return { chunks: [], query: null };

    // Find bounding box
    const xs = points.map(p => p.x);
    const ys = points.map(p => p.y);
    
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const rangeX = maxX - minX || 1;
    const rangeY = maxY - minY || 1;

    // Map each point to percentage [10, 90]
    const mapPoint = (p) => {
      const percentX = 10 + ((p.x - minX) / rangeX) * 80;
      // Invert Y because CSS top increases downwards
      const percentY = 10 + (1 - (p.y - minY) / rangeY) * 80;
      return { ...p, px: percentX, py: percentY };
    };

    const mappedChunks = visualData.chunks.map(mapPoint);
    const mappedQuery = visualData.query ? mapPoint(visualData.query) : null;

    return { chunks: mappedChunks, query: mappedQuery };
  };

  const { chunks, query } = mapCoordinates();

  // Highlight chunks that are actually retrieved in the top-k search
  const isRetrieved = (chunkId) => {
    return retrievedChunks.some(rc => rc.chunk_id === chunkId);
  };

  // Construct LLM raw prompt visualization
  const getPromptText = () => {
    if (!queryText || retrievedChunks.length === 0) {
      return `/* Send a message to inspect the prompt payload injected into the LLM. */`;
    }

    let contextText = "";
    retrievedChunks.forEach((chunk, i) => {
      contextText += `\n--- CITATION REFERENCE [${i + 1}] (File: ${chunk.metadata.source}, Page: ${chunk.metadata.page}) ---\n`;
      contextText += `${chunk.text}\n`;
    });

    return `SYSTEM PROMPT:
---------------------------------------------------------------------------
You are an advanced, professional AI Document Assistant.
Your task is to answer the user's question with maximum accuracy,
using ONLY the provided document context below.

Instructions:
1. Base your answer strictly on the facts presented in the context...
2. Ground your claims by citing source bracketed indices e.g., [1]...

CONTEXT BLOCK SENT TO LLM:
---------------------------------------------------------------------------${contextText}
USER QUERY:
---------------------------------------------------------------------------
${queryText}`;
  };

  return (
    <div className="visualizer-container">
      {/* Left panel: 2D Projection Space */}
      <div className="canvas-panel">
        <div className="canvas-header">
          <div className="canvas-title">
            <Database size={14} style={{ color: 'var(--color-accent)' }} />
            2D PCA Semantic Embeddings Projection
          </div>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
            Distance represents semantic similarity
          </span>
        </div>

        <div className="canvas-map">
          {loading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Calculating projections...
            </div>
          ) : chunks.length === 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontSize: '0.8rem', color: 'var(--text-muted)', textAlign: 'center', padding: '1rem' }}>
              Vector Database is empty.<br/>Upload documents to populate coordinates.
            </div>
          ) : (
            <>
              {/* Dynamic SVG links between query and matching chunks */}
              {query && (
                <svg className="canvas-lines">
                  {chunks.filter(c => isRetrieved(c.chunk_id)).map((c, i) => (
                    <line
                      key={i}
                      className="retrieval-line"
                      x1={`${query.px}%`}
                      y1={`${query.py}%`}
                      x2={`${c.px}%`}
                      y2={`${c.py}%`}
                    />
                  ))}
                </svg>
              )}

              {/* Chunk Node Dots */}
              {chunks.map((c, idx) => {
                const retrieved = isRetrieved(c.chunk_id);
                return (
                  <div
                    key={idx}
                    className={`node-point node-chunk ${retrieved ? 'retrieved' : ''}`}
                    style={{ left: `${c.px}%`, top: `${c.py}%` }}
                    onMouseEnter={(e) => setHoveredNode({ ...c, retrieved, clientX: e.clientX, clientY: e.clientY })}
                    onMouseLeave={() => setHoveredNode(null)}
                  />
                );
              })}

              {/* Query Node Dot */}
              {query && (
                <div
                  className="node-point node-query"
                  style={{ left: `${query.px}%`, top: `${query.py}%` }}
                  onMouseEnter={(e) => setHoveredNode({
                    source: 'Your Query',
                    text_preview: query.text,
                    isQuery: true,
                    clientX: e.clientX,
                    clientY: e.clientY
                  })}
                  onMouseLeave={() => setHoveredNode(null)}
                />
              )}

              {/* Interactive Tooltip Card */}
              {hoveredNode && (
                <div 
                  className="tooltip"
                  style={{
                    left: `${Math.min(hoveredNode.px + 4, 75)}%`,
                    top: `${Math.min(hoveredNode.py + 4, 75)}%`
                  }}
                >
                  <div style={{ fontWeight: '700', color: hoveredNode.isQuery ? 'var(--color-secondary)' : hoveredNode.retrieved ? 'var(--color-success)' : 'var(--color-accent)', borderBottom: '1px solid var(--border-glass)', paddingBottom: '0.2rem', marginBottom: '0.3rem' }}>
                    {hoveredNode.source} {hoveredNode.retrieved && " (Retrieved)"}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                    {hoveredNode.text_preview}
                  </div>
                </div>
              )}

              {/* Map Legend */}
              <div className="canvas-legend">
                <div className="legend-item">
                  <div className="legend-dot" style={{ backgroundColor: 'var(--color-accent)' }}></div>
                  <span>Doc Chunks</span>
                </div>
                <div className="legend-item">
                  <div className="legend-dot" style={{ backgroundColor: 'var(--color-success)', boxShadow: '0 0 8px var(--color-success)' }}></div>
                  <span>Retrieved Matches</span>
                </div>
                {query && (
                  <div className="legend-item">
                    <div className="legend-dot" style={{ backgroundColor: 'var(--color-secondary)', boxShadow: '0 0 8px var(--color-secondary)' }}></div>
                    <span>Active Query</span>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Right panel: Prompt Inspector */}
      <div className="inspector-panel">
        <div className="canvas-header" style={{ marginBottom: '0.5rem' }}>
          <div className="canvas-title">
            <Terminal size={14} style={{ color: 'var(--color-primary)' }} />
            Grounded LLM Prompt Context Auditor
          </div>
        </div>
        <div className="inspector-code-box">
          {getPromptText()}
        </div>
      </div>
    </div>
  );
}
