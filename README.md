# RAG Document AI Assistant 🚀

A production-grade, highly-polished **Retrieval-Augmented Generation (RAG) Document AI Assistant**. This application features a robust **FastAPI Python backend** and an elegant **React (Vite) glassmorphism dashboard**, offering a comprehensive system design showcase.

Instead of wrapping simple black-box frameworks, this project implements the core data processing, vector mathematical comparisons, and 2D spatial coordinate mapping **from scratch**, making it an exceptional showcase of machine learning, system design, and full-stack software engineering.

---

## 📖 Table of Contents
1. [Core Features](#-core-features)
2. [Mathematical Foundations](#%EF%B8%8F-mathematical-foundations)
   - [Recursive Character Chunking](#1-recursive-character-chunking)
   - [Cosine Similarity Math](#2-cosine-similarity-math)
   - [PCA 2D Spatial Projections](#3-pca-2d-spatial-projections)
3. [System Architecture & Data Flow](#-system-architecture--data-flow)
4. [API Endpoints Specification](#-api-endpoints-specification)
5. [Frontend Component Architecture](#-frontend-component-architecture)
6. [Visual Aesthetics Design System](#-visual-aesthetics-design-system)
7. [Installation & Launch Guide](#-installation--launch-guide)

---

## 🌟 Core Features

* **Zero-Compile Custom Vector Database**: Uses pure **NumPy** for vector indexing and **scikit-learn** for array comparisons, eliminating the complex C++ compiler installations required by tools like ChromaDB on Windows.
* **2D PCA Semantic Projections**: Mathematically transforms high-dimensional embedding vectors into exact 2D $(x, y)$ coordinates in real-time, plotting them in an interactive scatter space showing relative semantic distance.
* **Clickable Citation Pills & Sliding Drawer**: Grounded answers citation numbers (e.g., `[1]`) are parsed on-the-fly. Clicking them displays a glowing slide drawer highlighting matching original text, source filename, page, and similarity confidence.
* **Grounded LLM Prompt Auditor**: A live terminal auditing panel showing the exact system instructions and retrieved contexts injected into the prompt payload.
* **Corpus Preset Quick Actions**: Rapidly synthesize summaries, terminology glossaries, or exam Q&As for any uploaded file using optimized background templates.
* **One-Click Server Launcher**: A native Windows batch script (`start.bat`) that initiates backend (FastAPI) and frontend (Vite React) servers concurrently in logging terminals.

---

## 🛡️ Mathematical Foundations

### 1. Recursive Character Chunking
To prevent losing text coherence, we engineered a custom `RecursiveTextSplitter` that splits text based on an aligned separator hierarchy:
1. Paragraph breaks (`\n\n`)
2. Line breaks (`\n`)
3. Sentence boundaries (`. `, `? `, `! `)
4. Word spacing (` `)
5. Character fallback (`""`)

The algorithm checks chunk sizes dynamically. If a text block exceeds **800 characters**, it splits it recursively using the next separator, keeping a **150-character overlap** from the end of the previous chunk to ensure contextual transition remains intact across boundaries:
$$\text{Overlap Range} = [L - \text{Overlap Size}, L]$$

### 2. Cosine Similarity Math
When a user queries the corpus, the question and all document chunks are vectorized using high-dimensional embedding models (768-D for Gemini `text-embedding-004`, 1536-D for OpenAI `text-embedding-3-small`). 

Semantic search is computed by calculating the **Cosine Similarity** between the query vector $\mathbf{q}$ and each chunk vector $\mathbf{d}_i$. Cosine similarity measures the cosine of the angle between two multi-dimensional vectors, yielding a score between $-1$ and $1$ (where $1$ represents identical meaning):

$$\text{Similarity}(\mathbf{q}, \mathbf{d}_i) = \cos(\theta) = \frac{\mathbf{q} \cdot \mathbf{d}_i}{\|\mathbf{q}\| \|\mathbf{d}_i\|} = \frac{\sum_{j=1}^{N} q_j d_{ij}}{\sqrt{\sum_{j=1}^{N} q_j^2} \sqrt{\sum_{j=1}^{N} d_{ij}^2}}$$

In our custom database (`backend/vector_store.py`), this is computed using optimized matrix algebra:
```python
query_norm = np.linalg.norm(query_vector)
emb_norm = np.linalg.norm(emb_vector)
score = float(np.dot(query_vector, emb_vector) / (query_norm * emb_norm))
```

### 3. PCA 2D Spatial Projections
To display vectors on a 2D screen, we run **Principal Component Analysis (PCA)** to reduce the high-dimensional embeddings space into the two most significant spatial axes:

1. **Center the Data**: Subtract the mean vector $\boldsymbol{\mu}$ from each embedding vector $\mathbf{x}_i$:
   $$\mathbf{z}_i = \mathbf{x}_i - \boldsymbol{\mu}$$
2. **Covariance Matrix**: Construct the covariance matrix $\mathbf{\Sigma}$:
   $$\mathbf{\Sigma} = \frac{1}{M-1} \sum_{i=1}^{M} \mathbf{z}_i \mathbf{z}_i^T$$
3. **Eigen Decomposition**: Solve for the eigenvalues $\lambda$ and eigenvectors $\mathbf{v}$:
   $$\mathbf{\Sigma} \mathbf{v} = \lambda \mathbf{v}$$
4. **Project Coordinates**: Select the eigenvectors corresponding to the two largest eigenvalues ($\mathbf{v}_1, \mathbf{v}_2$) to construct a projection matrix $\mathbf{W}$. Project all high-dimensional points into a 2D representation:
   $$\mathbf{y}_i = \mathbf{z}_i \mathbf{W}$$

When a query $\mathbf{q}$ is issued, it is centered using the same mean and projected using the same matrix $\mathbf{W}$, producing an exact coordinate representation $(x,y)$ relative to the surrounding corpus.

---

## ⚙️ System Architecture & Data Flow

```plaintext
      +-----------------------------------------------------------+
      |                   React Frontend Dashboard                |
      +-----------------------------+-----------------------------+
                                    | (Multipart Upload)
                                    v
      +-----------------------------------------------------------+
      |                  FastAPI Backend Server                   |
      +-----------------------------+-----------------------------+
                                    |
            +-----------------------+-----------------------+
            | (Extract text)                                | (Embeddings request)
            v                                               v
+-----------------------+                      +-----------------------+
|  document_processor   |                      |    Google Gemini /    |
|   (PDF/Docx/Txt API)  |                      |      OpenAI APIs      |
+-----------+-----------+                      +-----------+-----------+
            | (recursive overlapping chunks)               |
            v                                               | (high-D vectors)
+-----------------------------------------------------------+----------------+
|                       LocalVectorStore (vector_store.py)                   |
|  - Cosine Similarity exact search                                          |
|  - Real-time PCA projection dimensionality reduction to 2D (x,y)           |
|  - Local JSON storage persistence (vector_store_db.json)                   |
+------------------------------------+---------------------------------------+
                                     | (Top-k retrieved chunks)
                                     v
+----------------------------------------------------------------------------+
|                       llm_orchestrator (Gemini/OpenAI)                      |
|  - Prompts construction injecting citation indices                         |
|  - Quick-actions formatting (Summary, Keywords, Q&As)                      |
+------------------------------------+---------------------------------------+
                                     | (Cited Markdown Response)
                                     v
      +-----------------------------------------------------------+
      |                   React Frontend Dashboard                |
      |  - Interactive citation pill details drawer               |
      |  - 2D Canvas matching SVG node query search paths         |
      +-----------------------------------------------------------+
```

---

## 🔌 API Endpoints Specification

All communication between the frontend client and the backend server uses standard JSON or multipart HTTP handshakes. 

### **1. Upload Document**
* **Route**: `POST /upload`
* **Content-Type**: `multipart/form-data`
* **Query Parameters**: `provider` (`"gemini"` or `"openai"`)
* **Headers**: `X-Gemini-API-Key` or `X-OpenAI-API-Key`
* **Response (200 OK)**:
  ```json
  {
    "filename": "Cloud_Security.pdf",
    "chunks_count": 42,
    "status": "success",
    "message": "Successfully processed 42 chunks and loaded into vector store."
  }
  ```

### **2. Conversational RAG Query**
* **Route**: `POST /query`
* **Content-Type**: `application/json`
* **Headers**: `X-Gemini-API-Key` or `X-OpenAI-API-Key`
* **Payload**:
  ```json
  {
    "query": "What is the primary vulnerability in cloud storage?",
    "provider": "gemini",
    "k": 4
  }
  ```
* **Response (200 OK)**:
  ```json
  {
    "answer": "According to [1], data breaches are the primary vulnerability... However, robust API gateways can mitigate this threat [2].",
    "retrieved_chunks": [
      {
        "chunk_id": "Cloud_Security.pdf_p3_c0",
        "text": "Data breaches represent the primary threat to shared cloud storage configurations...",
        "metadata": { "source": "Cloud_Security.pdf", "page": 3, "type": "pdf" },
        "similarity_score": 0.892
      },
      {
        "chunk_id": "Cloud_Security.pdf_p7_c3",
        "text": "API gateways enforce standard access protocols mitigating breach risks...",
        "metadata": { "source": "Cloud_Security.pdf", "page": 7, "type": "pdf" },
        "similarity_score": 0.814
      }
    ]
  }
  ```

### **3. Document Quick Actions**
* **Route**: `POST /quick-action`
* **Content-Type**: `application/json`
* **Headers**: `X-Gemini-API-Key` or `X-OpenAI-API-Key`
* **Payload**:
  ```json
  {
    "action_type": "summary",
    "filename": "Cloud_Security.pdf",
    "provider": "gemini"
  }
  ```
* **Response (200 OK)**:
  ```json
  {
    "result": "# Executive Summary\n\nThis document evaluates key vector threats in cloud environments..."
  }
  ```

### **4. Get Visual Projection Coordinates**
* **Route**: `GET /visualize`
* **Query Parameters**: `query` (optional query string), `provider` (`"gemini"` or `"openai"`)
* **Headers**: API credentials headers
* **Response (200 OK)**:
  ```json
  {
    "chunks": [
      {
        "chunk_id": "Cloud_Security.pdf_p3_c0",
        "source": "Cloud_Security.pdf",
        "text_preview": "Data breaches represent the primary threat...",
        "x": 0.482,
        "y": -0.124
      }
    ],
    "query": {
      "text": "What is the primary vulnerability in cloud storage?",
      "x": 0.431,
      "y": -0.098
    }
  }
  ```

### **5. Management Endpoints**
* **List Indexed Corpus**: `GET /documents` $\rightarrow$ Returns a list of filenames, formats, and total chunk counts.
* **Delete Single Document**: `DELETE /documents/{filename}` $\rightarrow$ Removes all matching vectors from memory and database files.
* **Reset Database**: `POST /clear` $\rightarrow$ Wipes the local database file and resets the system memory.

---

## 🎨 Visual Aesthetics Design System

The application layout uses custom **Vanilla CSS** (`frontend/src/index.css`) built under a high-fidelity **Aura Sunset & Amethyst Glow** template:

* **Warm Violet Backdrop** (`#0c0614`): A dark, non-generic theme featuring radial background glows of amethyst, rose, and amber that feel soft on the eyes and extremely premium.
* **Glassmorphism Panels** (`rgba(18, 10, 26, 0.65)`): Structured using frosted glass panels with `backdrop-filter: blur(16px)` and thin semi-transparent white borders (`rgba(255,255,255,0.07)`).
* **Harmonious Neon Accent Gradients**:
  * **Amethyst Purple** (`#a855f7`): Navbars, settings indicators, primary actions.
  * **Rose Sunset** (`#f43f5e`): User message bubbles, active query dots, uploader hover borders.
  * **Amber Gold** (`#fbbf24`): Unselected chunk nodes, selector dropdown borders, warning states.
  * **Electric Emerald Mint** (`#34d399`): Clicking citation pills, similarity search connection paths, success indicators.
* **Micro-interactions**: Rotating spinners, list entry slides, floating welcome icons, and real-time physical **particle confetti** celebrating indexed files.

---

## ⚙️ Installation & Launch Guide

This application has been pre-configured to build and run seamlessly on standard Windows environments (tested on Node 24.14 and Python 3.11.9).

### **Step 1: Open the Workspace**
Clone or download this repository, and open the folder in your favorite editor (e.g. IntelliJ IDEA or VS Code):
```bash
C:\Users\aarya\.gemini\antigravity\scratch\rag-assistant
```

### **Step 2: Double-Click the Launcher**
Go to the project folder and double-click the unified Windows batch launcher:
```bash
start.bat
```
This launcher automatically initiates both servers in separate, active terminal logging windows:
* **Backend API** running at `http://127.0.0.1:8000` (Docs: `/docs`)
* **Vite React Frontend** running at `http://localhost:3000` (Vite will automatically open the UI dashboard in your web browser!)

### **Step 3: Add API Credentials**
1. Click **Keys Settings** in the top right navbar.
2. Paste your **Gemini API Key** (available for free at [Google AI Studio](https://aistudio.google.com/)) or **OpenAI API Key**.
3. Click **Save Changes** (keys are kept fully private in local browser storage).

### **Step 4: Index and Chat**
1. Drag and drop any `.pdf`, `.docx`, or `.txt` document into the uploader zone. A neon **confetti explosion** signals successful embedding vectorization!
2. Ask grounded questions (e.g. *"What is the main methodology used in Chapter 3?"* or *"Summarize the security vulnerabilities of this policy"*).
3. Inspect search paths connecting nodes in the interactive 2D graph and browse the raw context payload inside the Prompt Auditor.
4. Click **Export** to compile your conversation history into a styled Markdown document!
