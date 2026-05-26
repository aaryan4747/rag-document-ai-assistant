import os
import shutil
from typing import List, Optional
from fastapi import FastAPI, UploadFile, File, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# Import our custom RAG modules
from document_processor import process_document
from vector_store import LocalVectorStore
from llm_orchestrator import LLMOrchestrator

app = FastAPI(title="RAG Document AI Assistant API", version="1.0.0")

# Enable CORS for frontend integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Instantiate core components
TEMP_DIR = "temp_uploads"
os.makedirs(TEMP_DIR, exist_ok=True)

vector_store = LocalVectorStore()
llm_orchestrator = LLMOrchestrator()

# Helper to validate and select API keys based on provider
def get_api_key(provider: str, x_gemini_key: Optional[str], x_openai_key: Optional[str]) -> str:
    provider = provider.lower()
    if provider == "gemini":
        key = x_gemini_key or os.getenv("GEMINI_API_KEY")
        if not key:
            raise HTTPException(status_code=400, detail="Gemini API Key is required. Please set it in the settings.")
        return key
    elif provider == "openai":
        key = x_openai_key or os.getenv("OPENAI_API_KEY")
        if not key:
            raise HTTPException(status_code=400, detail="OpenAI API Key is required. Please set it in the settings.")
        return key
    else:
        raise HTTPException(status_code=400, detail=f"Unsupported provider: {provider}")

# Pydantic Schemas
class QueryRequest(BaseModel):
    query: str
    provider: str = "gemini"
    k: int = 4

class QuickActionRequest(BaseModel):
    action_type: str # 'summary', 'keywords', 'questions'
    filename: str
    provider: str = "gemini"

@app.get("/")
def read_root():
    return {"message": "RAG Document AI Assistant Backend is active!"}

@app.post("/upload")
async def upload_file(
    file: UploadFile = File(...),
    provider: str = Query("gemini"),
    x_gemini_api_key: Optional[str] = Header(None),
    x_openai_api_key: Optional[str] = Header(None)
):
    try:
        api_key = get_api_key(provider, x_gemini_api_key, x_openai_api_key)
    except HTTPException as e:
        raise e
    
    # Save file temporarily
    file_path = os.path.join(TEMP_DIR, file.filename)
    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
        
        # Process document: extract & chunk text
        chunks = process_document(file_path, file.filename)
        
        if not chunks:
            raise HTTPException(status_code=400, detail="Could not extract any readable text from the file.")
        
        # Check if file already exists in vector store and delete its old chunks first to avoid duplicates
        vector_store.delete_document(file.filename)

        # Generate embeddings and add to local vector store
        vector_store.add_documents(chunks, api_key, provider)
        
        return {
            "filename": file.filename,
            "chunks_count": len(chunks),
            "status": "success",
            "message": f"Successfully processed {len(chunks)} chunks and loaded into vector store."
        }
    except Exception as e:
        print(f"[ERROR] Upload error: {e}")
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        # Clean up temp file
        if os.path.exists(file_path):
            os.remove(file_path)

@app.get("/documents")
def list_documents():
    """Lists unique document names and metadata currently loaded in vector store."""
    docs_summary = {}
    for chunk in vector_store.chunks:
        source = chunk["metadata"]["source"]
        doc_type = chunk["metadata"].get("type", "txt")
        if source not in docs_summary:
            docs_summary[source] = {
                "filename": source,
                "type": doc_type,
                "chunks_count": 0
            }
        docs_summary[source]["chunks_count"] += 1
        
    return list(docs_summary.values())

@app.delete("/documents/{filename}")
def delete_document(filename: str):
    """Deletes all chunks of a specific document from the vector store."""
    try:
        vector_store.delete_document(filename)
        return {"status": "success", "message": f"Document '{filename}' has been deleted."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/query")
def query_documents(
    request: QueryRequest,
    x_gemini_api_key: Optional[str] = Header(None),
    x_openai_api_key: Optional[str] = Header(None)
):
    try:
        api_key = get_api_key(request.provider, x_gemini_api_key, x_openai_api_key)
    except HTTPException as e:
        raise e
        
    try:
        # Retrieve top k similar chunks
        relevant_chunks = vector_store.similarity_search(
            query=request.query,
            api_key=api_key,
            provider=request.provider,
            k=request.k
        )
        
        if not relevant_chunks:
            return {
                "answer": "No relevant documents found. Please upload documents first.",
                "retrieved_chunks": []
            }
            
        # Generate LLM answer grounded in retrieved chunks
        answer = llm_orchestrator.generate_answer(
            query=request.query,
            retrieved_chunks=relevant_chunks,
            api_key=api_key,
            provider=request.provider
        )
        
        return {
            "answer": answer,
            "retrieved_chunks": [
                {
                    "chunk_id": c["chunk_id"],
                    "text": c["text"],
                    "metadata": c["metadata"],
                    "similarity_score": c["similarity_score"]
                }
                for c in relevant_chunks
            ]
        }
    except Exception as e:
        print(f"[ERROR] Query processing failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/quick-action")
def run_quick_action(
    request: QuickActionRequest,
    x_gemini_api_key: Optional[str] = Header(None),
    x_openai_api_key: Optional[str] = Header(None)
):
    try:
        api_key = get_api_key(request.provider, x_gemini_api_key, x_openai_api_key)
    except HTTPException as e:
        raise e
        
    try:
        # Filter chunks for this specific document
        doc_chunks = [c for c in vector_store.chunks if c["metadata"]["source"] == request.filename]
        if not doc_chunks:
            raise HTTPException(status_code=404, detail=f"No chunks found for document '{request.filename}'")
            
        result = llm_orchestrator.generate_quick_action(
            action_type=request.action_type,
            document_chunks=doc_chunks,
            api_key=api_key,
            provider=request.provider
        )
        
        return {"result": result}
    except Exception as e:
        print(f"[ERROR] Quick action failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/visualize")
def get_visual_projection(
    query: Optional[str] = None,
    provider: str = "gemini",
    x_gemini_api_key: Optional[str] = Header(None),
    x_openai_api_key: Optional[str] = Header(None)
):
    """
    Computes visual coordinate data. If a query is provided, projects
    it alongside document chunks to display their geographical spatial similarity.
    """
    api_key = None
    if query:
        try:
            api_key = get_api_key(provider, x_gemini_api_key, x_openai_api_key)
        except Exception:
            pass # Keep query as None if API key fails to bypass embedding step

    try:
        projection_data = vector_store.get_visual_points(
            query_text=query,
            api_key=api_key,
            provider=provider
        )
        return projection_data
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/clear")
def clear_vector_store():
    """Wipes all vectors and local files."""
    try:
        vector_store.clear()
        return {"status": "success", "message": "Vector store completely cleared."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
