"""Swappable VectorStore interface and ChromaDB implementation."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Any

import chromadb

from app.core.config import Settings, get_settings


@dataclass(frozen=True)
class VectorRecord:
    """Payload for storing a chunk in the vector database."""

    vector_id: str
    text: str
    metadata: dict[str, Any]


@dataclass(frozen=True)
class RetrievedChunk:
    """A single chunk returned from vector similarity search."""

    vector_id: str
    text: str
    score: float
    metadata: dict[str, Any]


class VectorStore(ABC):
    """Abstract vector store interface so Chroma/Qdrant can be swapped via config."""

    @abstractmethod
    def upsert_chunks(self, records: list[VectorRecord]) -> None:
        """Insert or update chunk embeddings and metadata."""

    @abstractmethod
    def delete_by_document(self, user_id: str, document_id: str) -> None:
        """Remove all vectors belonging to a specific user's document."""

    @abstractmethod
    def count(self) -> int:
        """Return total number of stored vectors."""

    @abstractmethod
    def query(
        self,
        user_id: str,
        query_text: str,
        top_k: int = 5,
        filters: dict[str, Any] | None = None,
    ) -> list[RetrievedChunk]:
        """Search vectors belonging strictly to `user_id`."""


class ChromaVectorStore(VectorStore):
    """ChromaDB-backed VectorStore using persistent local storage."""

    def __init__(self, persist_dir: str, collection_name: str = "rag_chunks") -> None:
        self._client = chromadb.PersistentClient(path=persist_dir)
        self._collection = self._client.get_or_create_collection(name=collection_name)

    def upsert_chunks(self, records: list[VectorRecord]) -> None:
        if not records:
            return
        self._collection.upsert(
            ids=[r.vector_id for r in records],
            documents=[r.text for r in records],
            metadatas=[r.metadata for r in records],
        )

    def delete_by_document(self, user_id: str, document_id: str) -> None:
        where_filter: Any = {
            "$and": [
                {"user_id": {"$eq": user_id}},
                {"document_id": {"$eq": document_id}},
            ]
        }
        self._collection.delete(where=where_filter)

    def count(self) -> int:
        return int(self._collection.count())

    def query(
        self,
        user_id: str,
        query_text: str,
        top_k: int = 5,
        filters: dict[str, Any] | None = None,
    ) -> list[RetrievedChunk]:
        total = self._collection.count()
        if total == 0:
            return []

        conditions: list[dict[str, Any]] = [{"user_id": {"$eq": user_id}}]
        if filters:
            if filters.get("source_type"):
                conditions.append({"source_type": {"$eq": filters["source_type"]}})
            if filters.get("document_ids"):
                doc_ids = list(filters["document_ids"])
                if len(doc_ids) == 1:
                    conditions.append({"document_id": {"$eq": doc_ids[0]}})
                else:
                    conditions.append({"document_id": {"$in": doc_ids}})
            elif filters.get("document_id"):
                conditions.append({"document_id": {"$eq": filters["document_id"]}})

        where_clause: Any = conditions[0] if len(conditions) == 1 else {"$and": conditions}

        results = self._collection.query(
            query_texts=[query_text],
            n_results=min(top_k, total),
            where=where_clause,
        )

        ids = (results.get("ids") or [[]])[0]
        docs = (results.get("documents") or [[]])[0]
        metas = (results.get("metadatas") or [[]])[0]
        distances = (results.get("distances") or [[]])[0]

        retrieved: list[RetrievedChunk] = []
        for vec_id, text, meta, dist in zip(ids, docs, metas, distances):
            # Convert L2 distance to a bounded [0, 1] similarity score
            similarity = round(1.0 / (1.0 + max(0.0, float(dist))), 4)
            retrieved.append(
                RetrievedChunk(
                    vector_id=str(vec_id),
                    text=str(text),
                    score=similarity,
                    metadata=dict(meta or {}),
                )
            )
        return retrieved


def get_vector_store(settings: Settings | None = None) -> VectorStore:
    """Factory returning the configured VectorStore implementation."""
    cfg = settings or get_settings()
    return ChromaVectorStore(persist_dir=cfg.chroma_persist_dir)
