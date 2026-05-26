import os
import json
import numpy as np
from typing import List, Dict, Any, Tuple
import google.generativeai as genai
from openai import OpenAI
from sklearn.decomposition import PCA

class LocalVectorStore:
    def __init__(self, storage_path: str = "vector_store_db.json"):
        self.storage_path = storage_path
        self.chunks: List[Dict[str, Any]] = []
        self.embeddings: List[List[float]] = []
        self.load()

    def load(self):
        """Loads vector store database from disk if it exists."""
        if os.path.exists(self.storage_path):
            try:
                with open(self.storage_path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    self.chunks = data.get("chunks", [])
                    self.embeddings = data.get("embeddings", [])
                print(f"[INFO] Loaded {len(self.chunks)} chunks from local vector store.")
            except Exception as e:
                print(f"[ERROR] Failed to load vector store: {e}")
                self.chunks = []
                self.embeddings = []

    def save(self):
        """Saves current chunks and embeddings to disk."""
        try:
            with open(self.storage_path, "w", encoding="utf-8") as f:
                json.dump({
                    "chunks": self.chunks,
                    "embeddings": self.embeddings
                }, f, indent=2)
            print(f"[INFO] Saved {len(self.chunks)} chunks to vector store.")
        except Exception as e:
            print(f"[ERROR] Failed to save vector store: {e}")

    def clear(self):
        """Clears all vectors and deletes local file."""
        self.chunks = []
        self.embeddings = []
        if os.path.exists(self.storage_path):
            try:
                os.remove(self.storage_path)
            except Exception as e:
                print(f"[WARN] Failed to delete file: {e}")
        print("[INFO] Vector store cleared.")

    def delete_document(self, filename: str):
        """Deletes all chunks associated with a specific file."""
        indices_to_keep = [i for i, chunk in enumerate(self.chunks) if chunk["metadata"]["source"] != filename]
        self.chunks = [self.chunks[i] for i in indices_to_keep]
        self.embeddings = [self.embeddings[i] for i in indices_to_keep]
        self.save()
        print(f"[INFO] Deleted all chunks for document '{filename}'. Remaining chunks: {len(self.chunks)}")

    def _get_embedding(self, text: str, api_key: str, provider: str) -> List[float]:
        """Fetches embedding for a single text chunk using the specified provider."""
        provider = provider.lower()
        if provider == "gemini":
            genai.configure(api_key=api_key)
            result = genai.embed_content(
                model="models/text-embedding-004",
                content=text,
                task_type="retrieval_document"
            )
            return result["embedding"]
        elif provider == "openai":
            client = OpenAI(api_key=api_key)
            response = client.embeddings.create(
                input=[text],
                model="text-embedding-3-small"
            )
            return response.data[0].embedding
        else:
            raise ValueError(f"Unsupported embedding provider: {provider}")

    def add_documents(self, chunks: List[Dict[str, Any]], api_key: str, provider: str):
        """Generates embeddings and adds documents to vector store."""
        if not chunks:
            return

        texts = [chunk["text"] for chunk in chunks]
        provider = provider.lower()
        
        # Batch generation where supported or serial fallback
        new_embeddings = []
        if provider == "gemini":
            genai.configure(api_key=api_key)
            # Gemini supports batch embeddings
            try:
                result = genai.embed_content(
                    model="models/text-embedding-004",
                    content=texts,
                    task_type="retrieval_document"
                )
                new_embeddings = result["embedding"]
            except Exception as e:
                print(f"[WARN] Batch embedding failed, falling back to serial: {e}")
                for text in texts:
                    new_embeddings.append(self._get_embedding(text, api_key, provider))
        elif provider == "openai":
            client = OpenAI(api_key=api_key)
            try:
                response = client.embeddings.create(
                    input=texts,
                    model="text-embedding-3-small"
                )
                new_embeddings = [emb.embedding for emb in response.data]
            except Exception as e:
                print(f"[WARN] OpenAI embedding failed, falling back to serial: {e}")
                for text in texts:
                    new_embeddings.append(self._get_embedding(text, api_key, provider))

        # Append to our in-memory list
        for chunk, emb in zip(chunks, new_embeddings):
            self.chunks.append({
                "chunk_id": chunk["chunk_id"],
                "text": chunk["text"],
                "metadata": chunk["metadata"]
            })
            self.embeddings.append(emb)

        self.save()

    def similarity_search(self, query: str, api_key: str, provider: str, k: int = 4) -> List[Dict[str, Any]]:
        """Performs cosine similarity search between query and stored document chunks."""
        if not self.embeddings:
            return []

        # Get query embedding (uses task_type="retrieval_query" for Gemini)
        query_vector = None
        if provider.lower() == "gemini":
            genai.configure(api_key=api_key)
            result = genai.embed_content(
                model="models/text-embedding-004",
                content=query,
                task_type="retrieval_query"
            )
            query_vector = np.array(result["embedding"])
        elif provider.lower() == "openai":
            client = OpenAI(api_key=api_key)
            response = client.embeddings.create(
                input=[query],
                model="text-embedding-3-small"
            )
            query_vector = np.array(response.data[0].embedding)
        else:
            raise ValueError(f"Unsupported provider: {provider}")

        # Compute cosine similarity
        query_norm = np.linalg.norm(query_vector)
        if query_norm == 0:
            return []

        similarities = []
        for idx, emb in enumerate(self.embeddings):
            emb_vector = np.array(emb)
            emb_norm = np.linalg.norm(emb_vector)
            if emb_norm == 0:
                score = 0.0
            else:
                score = float(np.dot(query_vector, emb_vector) / (query_norm * emb_norm))
            similarities.append((idx, score))

        # Sort by similarity score descending
        similarities.sort(key=lambda x: x[1], reverse=True)
        top_k = similarities[:k]

        results = []
        for idx, score in top_k:
            chunk = self.chunks[idx].copy()
            chunk["similarity_score"] = score
            results.append(chunk)

        return results

    def get_visual_points(self, query_text: str = None, api_key: str = None, provider: str = None) -> Dict[str, Any]:
        """
        Projects high-dimensional vector space to 2D coordinates using PCA for visual mapping.
        Returns visual positions for all chunks and the queried text.
        """
        if not self.embeddings:
            return {"chunks": [], "query": None}

        # Format arrays for PCA
        X = np.array(self.embeddings)
        n_samples = X.shape[0]

        query_vector = None
        if query_text and api_key and provider:
            try:
                if provider.lower() == "gemini":
                    genai.configure(api_key=api_key)
                    result = genai.embed_content(model="models/text-embedding-004", content=query_text, task_type="retrieval_query")
                    query_vector = np.array(result["embedding"])
                elif provider.lower() == "openai":
                    client = OpenAI(api_key=api_key)
                    response = client.embeddings.create(input=[query_text], model="text-embedding-3-small")
                    query_vector = np.array(response.data[0].embedding)
            except Exception as e:
                print(f"[WARN] Could not embed query for PCA: {e}")

        # Project coordinates
        if n_samples >= 2:
            try:
                # Include query vector in the fitting if available to place it in context
                if query_vector is not None:
                    fit_data = np.vstack([X, query_vector])
                else:
                    fit_data = X
                
                pca = PCA(n_components=2)
                coords_all = pca.fit_transform(fit_data)
                
                # Separate chunk coordinates from query coordinate
                coords_chunks = coords_all[:n_samples]
                coord_query = coords_all[n_samples].tolist() if query_vector is not None else None
            except Exception as e:
                print(f"[WARN] PCA projection failed: {e}")
                # Mock fallback
                coords_chunks = np.random.rand(n_samples, 2) * 2 - 1
                coord_query = [0.0, 0.0] if query_vector is not None else None
        else:
            # Fallback if too few chunks exist to run PCA
            coords_chunks = np.zeros((n_samples, 2))
            coord_query = [0.5, 0.5] if query_vector is not None else None

        visual_chunks = []
        for idx, chunk in enumerate(self.chunks):
            x, y = float(coords_chunks[idx][0]), float(coords_chunks[idx][1])
            # Normalize to approximately -50 to 50 for the UI canvas
            visual_chunks.append({
                "chunk_id": chunk["chunk_id"],
                "source": chunk["metadata"]["source"],
                "text_preview": chunk["text"][:100] + "...",
                "x": x,
                "y": y
            })

        return {
            "chunks": visual_chunks,
            "query": {"text": query_text, "x": coord_query[0], "y": coord_query[1]} if coord_query else None
        }
