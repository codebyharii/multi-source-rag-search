# Roadmap

What is left to build, in the order it will be done. Nothing here is finished yet.

## 1. Fix what users can see

| Task | Problem now | Done when | Effort |
|---|---|---|---|
| Lists and line breaks in answers | The chat shows lists as one long paragraph | Lists and paragraphs display correctly (`frontend/src/components/chat/rich-text.tsx`) | Low |
| Honest "Local" label | Ollama `:cloud` models are listed as Local although text leaves the computer | Cloud models are hidden or clearly marked | Low |
| Faster local answers | A long question on a local reasoning model took over two minutes | Response time is measured and reduced (thinking off, fewer pieces or a smaller model) | Low |

## 2. Prove the quality

| Task | Problem now | Done when | Effort |
|---|---|---|---|
| Evaluation set | No published accuracy numbers | 20-30 questions with hit@5 and MRR shown in the README | Low |
| Judge the generated answer | The faithfulness score compares a reference answer with retrieved text, not the model's answer | The model's own answer is checked against its sources | Medium |
| Reranker in production | The code exists but its library is not installed | Scores before and after are recorded | Medium |

## 3. Close the gaps

| Task | Problem now | Done when | Effort |
|---|---|---|---|
| Counting and table questions | Only some pieces reach the model, so totals are guesses | Spreadsheet and table data can be queried exactly | High |
| Durable file storage | Uploaded files may be lost when the server restarts | Files are kept in object storage | Medium |
| Scanned PDFs | No OCR | Text is read from scanned pages | Medium |

## 4. New features

| Feature | What it adds | Effort |
|---|---|---|
| MCP server | Use your indexed files from Claude Desktop and other MCP apps | Medium |
| Agentic search | The model decides when and what to search, and retries | High |
| Query rewriting | Better results for vague questions | Low |
| Feedback loop | Thumbs up and down grow the evaluation set | Low |
| Usage dashboard | Latency, tokens and cost | Low |
| Observability | Traces for every step of an answer | Low |
| Citation highlight | See the cited text inside the PDF | Medium |
| Drive and Notion | More sources | Medium |

## How each task is finished

1. Build it and add a test.
2. `make lint` and `make test` pass.
3. Update the `/docs` page and this file.
