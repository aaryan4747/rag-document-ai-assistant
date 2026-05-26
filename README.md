# RAG Document AI Assistant 🚀

A full-stack, state-of-the-art **Retrieval-Augmented Generation (RAG) Document AI Assistant** designed to read local files, answer complex questions, cite source passages, and visualize the underlying vector database mechanics in real-time.

Think of it as **“ChatGPT that reads your uploaded PDFs, Word docs, and notes”**, augmented with an interactive 2D semantic visualization canvas and prompt context auditor.

---

## 🌟 Key Technical Innovations (Resume Ready!)

Recruiters and hiring managers look for depth. This project stands out by implementing core machine learning concepts from scratch instead of relying on heavy third-party black-box tools:

* **Zero-Compile Custom Vector Database**: Traditional vector stores like ChromaDB require complex C++ compilation tools on Windows, leading to frequent installation failures. We engineered a high-performance, file-backed `LocalVectorStore` from scratch using raw **NumPy Cosine Similarity** ($\frac{A \cdot B}{\|A\| \|B\|}$), yielding sub-millisecond document-scale queries.
* **2D PCA Semantic Projection Canvas**: High-dimensional embeddings (768-D for Gemini, 1536-D for OpenAI) are mathematically projected onto a 2D network scatter graph in real-time using **Principal Component Analysis (PCA)**. When you ask a question, you see the query vector land relative to document chunks and trace connection paths to the closest retrieved neighbors!
* **Grounded LLM Prompt Context Auditor**: A live terminal auditing panel inside the UI dashboard that reveals the exact system prompt, the retrieved text segments, and the user's query fed into the LLM, demystifying RAG operations.
* **Clickable Citation Pills & Sliding Drawer**: AI responses cite source passages using bracketed indices (e.g. `[1]`). Clicking a pill pulls up a sliding panel highlighting the exact chunk text, original page number, source filename, and similarity match score.
* **One-Click Multi-Server Launcher**: A native Windows batch script (`start.bat`) that initiates both the FastAPI backend and Vite + React frontend concurrently in separate terminal windows.

---

## 🛠️ Technology Stack

### **Backend API (`backend/`)**
* **FastAPI**: High-performance, async, modern web framework with auto-generated OpenAPI documentation.
* **Uvicorn**: Lightweight ASGI web server.
* **NumPy & scikit-learn**: Cosine similarity math, array operations, and PCA dimensionality reduction.
* **PyPDF & python-docx**: Clean, multi-page text extraction from PDF and Microsoft Word files.
* **Gemini Pro API & OpenAI GPT API**: Integrates both `gemini-1.5-flash` and `gpt-4o-mini` for embeddings and prompt orchestration.

### **Frontend Dashboard (`frontend/`)**
* **React**: Virtual DOM component rendering with state synchronization.
* **Vite**: Ultra-fast next-generation frontend toolchain.
* **Vanilla CSS**: Premium glassmorphism dark theme styled with Outfits headings, Inter body text, linear sunset-amethyst highlights, and glowing hover transitions.
* **Lucide React**: Modern SVG icon sets.
* **Canvas-Confetti**: Exploding vector particles celebrate successful document indexing.

---

## 📂 Project Architecture & Directory Map

```plaintext
rag-assistant/
│
├── backend/                      # FastAPI Python Application
│   ├── main.py                   # API entry point & routes handler
│   ├── document_processor.py     # Text extractor & recursive chunk splitter
│   ├── vector_store.py           # Custom NumPy database & 2D PCA mapping
│   ├── llm_orchestrator.py       # Prompt engineering & LLM model connector
│   └── requirements.txt          # Python packages
│
├── frontend/                     # React Single Page Application (Vite)
│   ├── package.json              # NPM dependencies & scripts
│   ├── vite.config.js            # Vite build server config
│   ├── index.html                # Mounting HTML template
│   └── src/
│       ├── main.jsx              # DOM entry script
│       ├── index.css             # Vanilla CSS glassmorphism theme stylesheet
│       ├── App.jsx               # Unified dashboard state manager
│       └── components/           # Modular React components
│           ├── UploadPanel.jsx   # Drag-and-drop uploader & quick actions
│           ├── ChatPanel.jsx     # Message threads & citation pill parser
│           ├── ApiKeyModal.jsx   # LocalStorage API key configurations
│           └── PipelineVisualizer.jsx # 2D PCA coordinate graph & prompt auditor
│
├── start.bat                     # Windows one-click dual-server launcher
└── .gitignore                    # Pre-configured version control filters
```

---

## ⚙️ Quick Start Installation & Launch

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
