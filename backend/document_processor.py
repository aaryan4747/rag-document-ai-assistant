import os
import re
from typing import List, Dict, Any
from pypdf import PdfReader
import docx

class RecursiveTextSplitter:
    def __init__(self, chunk_size: int = 800, chunk_overlap: int = 150):
        self.chunk_size = chunk_size
        self.chunk_overlap = chunk_overlap

    def split_text(self, text: str) -> List[str]:
        """
        Splits text recursively using paragraphs, sentences, words, and characters
        to maintain maximum integrity and respect boundaries, while staying under chunk_size.
        """
        if len(text) <= self.chunk_size:
            return [text]

        # Splitting hierarchy
        separators = ["\n\n", "\n", ". ", "? ", "! ", " ", ""]
        return self._split(text, separators)

    def _split(self, text: str, separators: List[str]) -> List[str]:
        if len(text) <= self.chunk_size or not separators:
            return [text]

        separator = separators[0]
        remaining_separators = separators[1:]

        # Split by the current separator
        if separator == "":
            # Character fallback if we reached the end
            parts = list(text)
        else:
            # We want to keep the punctuation separators
            if separator in [". ", "? ", "! "]:
                parts = re.split(f"({re.escape(separator)})", text)
                # Reassemble so the punctuation is attached to the sentence
                new_parts = []
                for i in range(0, len(parts) - 1, 2):
                    new_parts.append(parts[i] + parts[i+1])
                if len(parts) % 2 != 0:
                    new_parts.append(parts[-1])
                parts = new_parts
            else:
                parts = text.split(separator)

        chunks = []
        current_chunk = []
        current_length = 0

        for part in parts:
            part_len = len(part)
            
            # If a single part exceeds chunk size, split it with remaining separators
            if part_len > self.chunk_size:
                # Flush current accumulator first
                if current_chunk:
                    chunks.append(separator.join(current_chunk))
                    current_chunk = []
                    current_length = 0
                
                # Recursively split the oversized part
                sub_chunks = self._split(part, remaining_separators)
                chunks.extend(sub_chunks)
                continue

            # Check if adding this part exceeds the target size
            if current_length + part_len + (len(separator) if current_chunk else 0) > self.chunk_size:
                if current_chunk:
                    # Flush current chunk
                    chunks.append(separator.join(current_chunk))
                    
                    # Create overlap: find elements to keep from the end of current_chunk
                    overlap_chunk = []
                    overlap_len = 0
                    for prev_part in reversed(current_chunk):
                        if overlap_len + len(prev_part) <= self.chunk_overlap:
                            overlap_chunk.insert(0, prev_part)
                            overlap_len += len(prev_part) + len(separator)
                        else:
                            break
                    current_chunk = overlap_chunk
                    current_length = overlap_len
                
            current_chunk.append(part)
            current_length += part_len + (len(separator) if len(current_chunk) > 1 else 0)

        if current_chunk:
            chunks.append(separator.join(current_chunk))

        # Filter out empty or whitespace-only chunks
        return [c.strip() for c in chunks if c.strip()]


def extract_text_from_pdf(file_path: str) -> List[Dict[str, Any]]:
    """
    Extracts text from PDF, returning a list of dictionaries with page numbers and text content.
    """
    reader = PdfReader(file_path)
    pages_data = []
    for idx, page in enumerate(reader.pages):
        text = page.extract_text() or ""
        pages_data.append({
            "page_number": idx + 1,
            "text": text.strip()
        })
    return pages_data


def extract_text_from_docx(file_path: str) -> str:
    """
    Extracts all text from a Word document (.docx).
    """
    doc = docx.Document(file_path)
    full_text = []
    
    # Extract paragraphs
    for para in doc.paragraphs:
        if para.text.strip():
            full_text.append(para.text)
            
    # Extract tables
    for table in doc.tables:
        for row in table.rows:
            row_text = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            if row_text:
                full_text.append(" | ".join(row_text))
                
    return "\n\n".join(full_text)


def process_document(file_path: str, filename: str) -> List[Dict[str, Any]]:
    """
    Extracts, splits, and formats chunks from a file, adding rich metadata.
    """
    ext = os.path.splitext(filename)[1].lower()
    splitter = RecursiveTextSplitter(chunk_size=800, chunk_overlap=150)
    chunks_with_metadata = []

    if ext == ".pdf":
        pages = extract_text_from_pdf(file_path)
        chunk_idx = 0
        for page in pages:
            if not page["text"]:
                continue
            split_chunks = splitter.split_text(page["text"])
            for text in split_chunks:
                chunks_with_metadata.append({
                    "chunk_id": f"{filename}_p{page['page_number']}_c{chunk_idx}",
                    "text": text,
                    "metadata": {
                        "source": filename,
                        "page": page["page_number"],
                        "type": "pdf"
                    }
                })
                chunk_idx += 1

    elif ext in [".docx", ".doc"]:
        full_text = extract_text_from_docx(file_path)
        split_chunks = splitter.split_text(full_text)
        for idx, text in enumerate(split_chunks):
            chunks_with_metadata.append({
                "chunk_id": f"{filename}_c{idx}",
                "text": text,
                "metadata": {
                    "source": filename,
                    "page": 1, # Word files typically don't have hard page boundaries exposed simply
                    "type": "docx"
                }
            })

    else: # Text files or fallback
        with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
            full_text = f.read()
        split_chunks = splitter.split_text(full_text)
        for idx, text in enumerate(split_chunks):
            chunks_with_metadata.append({
                "chunk_id": f"{filename}_c{idx}",
                "text": text,
                "metadata": {
                    "source": filename,
                    "page": 1,
                    "type": "txt"
                }
            })

    return chunks_with_metadata
