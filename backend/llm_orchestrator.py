from typing import List, Dict, Any
import google.generativeai as genai
from openai import OpenAI

class LLMOrchestrator:
    def __init__(self):
        pass

    def generate_answer(
        self,
        query: str,
        retrieved_chunks: List[Dict[str, Any]],
        api_key: str,
        provider: str
    ) -> str:
        """
        Constructs a grounded RAG prompt and queries the selected LLM provider.
        """
        if not retrieved_chunks:
            return "No relevant context was found in the database. Please upload a document first."

        # Format context with explicit citation references
        context_str = ""
        for idx, chunk in enumerate(retrieved_chunks):
            source = chunk["metadata"]["source"]
            page = chunk["metadata"].get("page", 1)
            context_str += f"\n--- CITATION REFERENCE [{idx + 1}] (File: {source}, Page: {page}) ---\n"
            context_str += chunk["text"] + "\n"

        system_prompt = (
            "You are an advanced, professional AI Document Assistant. "
            "Your task is to answer the user's question with maximum accuracy, "
            "using ONLY the provided document context below.\n\n"
            "Instructions:\n"
            "1. Base your answer strictly on the facts presented in the context. "
            "If the context does not contain enough information to answer, state that clearly.\n"
            "2. Make sure to ground your claims by citing the relevant source passages using bracketed indices "
            "matching the CITATION REFERENCE numbers, e.g., '[1]' or '[2][3]'. Cite as you write paragraphs.\n"
            "3. Maintain a highly professional, objective, and clear explanatory tone. Use clean markdown styling "
            "like bullet points or bold text where appropriate.\n"
        )

        user_content = (
            f"Here is the context retrieved from my uploaded files:\n"
            f"=========================================\n"
            f"{context_str}\n"
            f"=========================================\n\n"
            f"Question: {query}\n\n"
            f"Helpful, cited answer based strictly on the context:"
        )

        prompt = f"{system_prompt}\n{user_content}"
        provider = provider.lower()

        if provider == "gemini":
            genai.configure(api_key=api_key)
            model = genai.GenerativeModel("gemini-1.5-flash")
            response = model.generate_content(prompt)
            return response.text
        elif provider == "openai":
            client = OpenAI(api_key=api_key)
            response = client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_content}
                ],
                temperature=0.3
            )
            return response.choices[0].message.content
        else:
            raise ValueError(f"Unsupported LLM provider: {provider}")

    def generate_quick_action(
        self,
        action_type: str,
        document_chunks: List[Dict[str, Any]],
        api_key: str,
        provider: str
    ) -> str:
        """
        Executes pre-formatted templates like summarization, keyword extraction, and Q&A generation.
        """
        if not document_chunks:
            return "No document text available to process."

        # Compile document sample (limit to first 10 chunks to avoid token limits)
        document_text = "\n\n".join([c["text"] for c in document_chunks[:10]])
        filename = document_chunks[0]["metadata"]["source"]

        prompts = {
            "summary": (
                f"Analyze the following text from the file '{filename}' and write a highly structured, "
                f"executive-level summary. Focus on key ideas, core arguments, and major findings. "
                f"Use bullet points and bold headers for clarity.\n\nTEXT:\n{document_text}"
            ),
            "keywords": (
                f"Extract the top 10 most critical keywords, key terminology, and technical abbreviations "
                f"from the file '{filename}' based on the text below. For each item, provide a brief, "
                f"one-sentence explanation of its definition or context in the document.\n\nTEXT:\n{document_text}"
            ),
            "questions": (
                f"Based on the text from the file '{filename}' below, generate 8 critical, "
                f"highly relevant interview/exam study questions. For each question, provide a detailed, "
                f"accurate answer based strictly on the text. Format them as numbered Q&As.\n\nTEXT:\n{document_text}"
            )
        }

        prompt = prompts.get(action_type)
        if not prompt:
            raise ValueError(f"Unsupported quick action type: {action_type}")

        provider = provider.lower()
        if provider == "gemini":
            genai.configure(api_key=api_key)
            model = genai.GenerativeModel("gemini-1.5-flash")
            response = model.generate_content(prompt)
            return response.text
        elif provider == "openai":
            client = OpenAI(api_key=api_key)
            response = client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[{"role": "user", "content": prompt}],
                temperature=0.5
            )
            return response.choices[0].message.content
        else:
            raise ValueError(f"Unsupported LLM provider: {provider}")
