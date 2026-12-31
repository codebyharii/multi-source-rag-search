"""
Retrieval benchmark on made-up documents, so anyone can reproduce the numbers.

    python -m eval.benchmark

Builds 12 product manuals that look alike (same section headings, different facts), indexes
them in a temporary database, and asks one question per fact. A hit means the passage holding
the answer is in the top 5. No language model is involved: this measures search only.
"""

from __future__ import annotations

import asyncio
import random
import tempfile

from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.core.config import Settings
from app.db import Base
from app.ingestion.chunker import chunk_pages
from app.ingestion.parsers import ParsedPage
from app.models.chunk import Chunk
from app.models.document import Document
from app.models.user import User
from app.retrieval.hybrid import hybrid_retrieve
from app.retrieval.vector_store import ChromaVectorStore, VectorRecord

PRODUCTS = ["Atlas", "Borealis", "Cinder", "Dune", "Ember", "Fjord",
            "Grove", "Harbor", "Iris", "Juniper", "Kestrel", "Lumen"]
OWNERS = ["Asha", "Ben", "Chitra", "Dev", "Elena", "Farid",
          "Gita", "Hugo", "Isha", "Jon", "Kavya", "Liam"]
FILLER = ("Teams should read this section before making changes. Record each change in the log, "
          "tell the people affected, and review the result after one week. ")
# section heading, the sentence holding the fact, the question about it
SECTIONS = [
    ("Ownership", "{p} is maintained by {owner}.", "Who looks after {p}?"),
    ("Error codes", "When {p} loses its connection it shows error {code}.",
     "Which product shows error {code}?"),
    ("Returns", "A {p} unit can be sent back within {days} days of delivery.",
     "How long do I have to return a {p}?"),
    ("Power", "The {p} battery lasts about {hours} hours on a full charge.",
     "How long does {p} run before it needs charging?"),
    ("Support", "Urgent {p} problems go to the queue named {queue}.",
     "Where should I report an emergency with {p}?"),
]


def build() -> list[tuple[str, list[ParsedPage], list[tuple[str, str]]]]:
    """Return (filename, pages, [(question, fact)]) for every manual."""
    rng = random.Random(7)
    manuals = []
    for index, product in enumerate(PRODUCTS):
        values = {
            "p": product,
            "owner": OWNERS[index],
            "code": f"{product[:2].upper()}-{rng.randint(1000, 9999)}",
            "days": 10 + index * 3,
            "hours": 5 + index * 2,
            "queue": f"{product.lower()}-{rng.choice(['red', 'amber', 'blue'])}",
        }
        pages, questions = [], []
        for number, (heading, fact, question) in enumerate(SECTIONS, start=1):
            sentence = fact.format(**values)
            body = FILLER * 6
            pages.append(ParsedPage(page=number, text=f"{product} manual: {heading}\n\n"
                                    f"{body}\n\n{sentence}\n\n{body}"))
            questions.append((question.format(**values), sentence))
        manuals.append((f"{product.lower()}-manual.pdf", pages, questions))
    return manuals


async def main() -> None:
    with tempfile.TemporaryDirectory() as folder:
        engine = create_async_engine(f"sqlite+aiosqlite:///{folder}/bench.db")
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)
        store = ChromaVectorStore(persist_dir=f"{folder}/chroma", collection_name="benchmark")
        sessions = async_sessionmaker(engine, expire_on_commit=False)
        questions: list[tuple[str, str]] = []
        total = 0
        async with sessions() as db:
            user = User(email="benchmark@example.com", password_hash="unused")
            db.add(user)
            await db.flush()
            for number, (filename, pages, asked) in enumerate(build()):
                document = Document(user_id=user.id, filename=filename, mime_type="application/pdf",
                                    size_bytes=1, content_hash=str(number), status="ready",
                                    storage_path="unused")
                db.add(document)
                await db.flush()
                records = []
                for item in chunk_pages(pages):
                    vector_id = f"{document.id}__c{item.chunk_index}"
                    meta = {"user_id": user.id, "document_id": document.id, "filename": filename,
                            "page": item.page, "source_type": "file"}
                    db.add(Chunk(document_id=document.id, user_id=user.id, text=item.text,
                                 chunk_index=item.chunk_index, page=item.page,
                                 token_count=item.token_count, metadata_json=meta,
                                 embedding_model="default", vector_id=vector_id))
                    records.append(VectorRecord(vector_id=vector_id, text=item.text, metadata=meta))
                store.upsert_chunks(records)
                total += len(records)
                questions += asked
            await db.commit()

            print(f"{len(PRODUCTS)} documents, {total} chunks, {len(questions)} questions")
            for label, hybrid in (("Vector only", False), ("Vector + BM25", True)):
                settings = Settings(enable_hybrid_search=hybrid, enable_rerank=False)
                hit1 = hit5 = 0
                reciprocal = 0.0
                for question, fact in questions:
                    found = await hybrid_retrieve(user_id=user.id, query_text=question, db=db,
                                                  vector_store=store, settings=settings, top_k=5)
                    rank = next((i for i, c in enumerate(found, 1) if fact in c.text), None)
                    if rank:
                        hit5 += 1
                        hit1 += rank == 1
                        reciprocal += 1 / rank
                n = len(questions)
                print(f"{label:14s} hit@1 {hit1 / n:.0%}  hit@5 {hit5 / n:.0%}  "
                      f"MRR {reciprocal / n:.2f}")
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
