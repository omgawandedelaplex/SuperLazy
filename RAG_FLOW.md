# SuperLazy RAG Architecture and Flow

## Purpose

This document describes the complete retrieval-augmented generation (RAG) implementation in SuperLazy.

The system has two pipelines:

1. **Indexing pipeline**: ingest YouTube videos and PDFs, split text into chunks, create dense and sparse embeddings, and store them in Qdrant.
2. **Answer pipeline**: rewrite chat questions, retrieve relevant chunks, fuse dense and sparse rankings, generate an answer with Groq, validate citations, and save chat history.

## System Overview

```mermaid
flowchart LR
    A[Content Sources] --> B[Indexing Pipeline]
    B --> C[Qdrant Hybrid Collection]

    D[User Question] --> E[Retrieval Pipeline]
    C --> E
    E --> F[Groq LLM]
    F --> G[Answer and Citations]
```

```text
YouTube/PDF
  -> Extract text
  -> Split into chunks
  -> Generate dense embeddings
  -> Generate sparse BM25 embeddings
  -> Store both embedding types in Qdrant
```

```text
Question
  -> Rewrite using chat history
  -> Generate dense embedding
  -> Generate sparse embedding
  -> Search Qdrant
  -> Fuse rankings using RRF
  -> Build LLM context
  -> Generate answer
  -> Validate citations
```

## Complete RAG Flow

```mermaid
flowchart TD
    U[User] --> UI[Frontend]
    UI --> API[FastAPI Backend]
    API --> AUTH[get_current_user]

    AUTH --> CHAT[POST /chat]

    CHAT --> ASK[ask_brain]
    ASK --> HISTORY[get_history]
    HISTORY --> REWRITE[rewrite_question]

    REWRITE --> SEARCH[search_chunks]

    SEARCH --> DENSE[Dense MiniLM embedding]
    SEARCH --> SPARSE[Sparse BM25 embedding]

    DENSE --> QD[Qdrant Dense Prefetch]
    SPARSE --> QS[Qdrant Sparse Prefetch]

    QD --> RRF[RRF Fusion]
    QS --> RRF

    RRF --> FILTER[Filter empty or unauthorized chunks]
    FILTER --> CONTEXT[build_context]
    CONTEXT --> PROMPT[build_system_prompt]
    HISTORY --> PROMPT

    PROMPT --> GROQ[Groq GPT OSS 120B]
    GROQ --> ANSWER[Generated answer]

    ANSWER --> CITATIONS[build_citations]
    CITATIONS --> MONGO[MongoDB item ownership check]

    MONGO --> SAVE[save_turn]
    SAVE --> RESPONSE[Answer and citations]
    RESPONSE --> UI
```

## 1. Chat Entry Point

The `/chat` endpoint is implemented in [backend/app/modules/chat/router.py](backend/app/modules/chat/router.py).

```mermaid
sequenceDiagram
    participant Frontend
    participant Router
    participant Dependencies
    participant RAG
    participant Client

    Frontend->>Router: POST /chat
    Router->>Dependencies: get_current_user
    Dependencies-->>Router: Authenticated user
    Router->>RAG: ask_brain(message, user_id)
    RAG-->>Router: answer and citations
    Router-->>Client: ChatResponse
```

### `chat()`

Responsibilities:

1. Receive `ChatRequest.message`.
2. Authenticate the user.
3. Convert MongoDB `_id` to a string.
4. Call `ask_brain()`.
5. Convert the result to `ChatResponse`.
6. Return HTTP 502 if RAG or answer generation fails.

The call chain is:

```text
POST /chat
  -> chat()
  -> ask_brain()
  -> ChatResponse(answer, citations)
```

## 2. Main RAG Orchestrator

The central RAG function is [ask_brain()](backend/app/modules/rag/generation.py).

```python
ask_brain(question, user_id, conversation_id="default")
```

```mermaid
flowchart TD
    A[ask_brain] --> B[get_history]
    B --> C[rewrite_question]
    C --> D[search_chunks]
    D --> E{Results found?}

    E -->|No| F[Fallback answer]
    F --> G[save_turn]
    G --> H[Return empty citations]

    E -->|Yes| I[build_context]
    I --> J[build_system_prompt]
    J --> K[Call Groq]
    K --> L[build_citations]
    L --> M[save_turn]
    M --> N[Return answer and citations]
```

`ask_brain()` performs these operations:

1. Loads previous conversation history.
2. Rewrites the current question if needed.
3. Retrieves relevant chunks from Qdrant.
4. Returns a fallback answer when no relevant chunks exist.
5. Builds a source-labeled context.
6. Sends the context and history to Groq.
7. Validates citations against MongoDB.
8. Saves the question and answer.
9. Returns the answer and citations.

## 3. Conversation History

Conversation history is implemented in [backend/app/modules/rag/history.py](backend/app/modules/rag/history.py).

### `get_history()`

Returns recent messages for a user and conversation ID:

```python
get_history(user_id, conversation_id)
```

### `save_turn()`

Stores:

- A `HumanMessage` containing the question.
- An `AIMessage` containing the answer.

```python
save_turn(user_id, conversation_id, question, answer)
```

### `clear_history()`

Removes the history for a user and conversation.

### Storage Characteristics

The implementation uses:

- `defaultdict`
- `deque`
- A maximum of five conversation turns

One turn consists of one user message and one assistant message.

### Current Limitation

History is stored only in backend process memory:

- Restarting the backend clears conversation history.
- Multiple backend processes may have inconsistent histories.
- The chat endpoint currently uses conversation ID `"default"`.
- Citations are not stored in chat history.

## 4. Follow-up Question Rewriting

The [rewrite_question()](backend/app/modules/rag/generation.py) function converts follow-up questions into standalone retrieval queries.

```mermaid
flowchart LR
    H[Previous chat history] --> R[rewrite_question]
    Q[Current question] --> R
    R --> SQ[Standalone search query]
```

Example:

```text
Previous question:
"Tell me about Socrates."

Current question:
"What did he believe?"

Standalone retrieval query:
"What beliefs did Socrates hold?"
```

Behavior:

- If history is empty, the original question is returned.
- Groq rewrites the question using the previous messages.
- The rewritten question is used for retrieval.
- The original question is used for answer generation.
- If rewriting fails, the original question is returned.

## 5. Dense Embeddings

Dense embeddings are configured in [backend/app/modules/rag/embedding.py](backend/app/modules/rag/embedding.py).

Model:

```text
sentence-transformers/all-MiniLM-L6-v2
```

Characteristics:

- 384-dimensional vectors
- Cosine distance
- Captures semantic similarity

Example:

```text
"What does the law require?"
"What are the legal rules?"
```

Dense search can match these questions even if they do not share many exact words.

Dense embeddings are used for:

- YouTube transcript chunks
- PDF text chunks
- Manually or script-generated chunks

## 6. Sparse Embeddings

Sparse embeddings are configured in [backend/app/modules/rag/sparse_embedding.py](backend/app/modules/rag/sparse_embedding.py).

Model:

```text
Qdrant/bm25
```

Sparse vectors are useful for:

- Exact words
- Names
- Numbers
- Technical terms
- Rare identifiers
- Text with little semantic context

Sparse vectors contain:

- Term indices
- Term values

They are stored as Qdrant `SparseVector` objects.

## 7. Hybrid Search

Hybrid search is implemented in [backend/app/modules/rag/retrieval.py](backend/app/modules/rag/retrieval.py).

```python
search_chunks(question, user_id, limit=5)
```

```mermaid
flowchart TD
    Q[Search question] --> DE[Dense embedding]
    Q --> SE[Sparse BM25 embedding]

    DE --> DS[Dense candidate search]
    SE --> SS[Sparse candidate search]

    DS --> UF[User ID filter]
    SS --> UF

    UF --> RRF[RRF ranking fusion]
    RRF --> TOP[Top five results]
```

### Dense Search

```python
dense_vector = embeddings.embed_query(question)
```

Qdrant searches the named vector:

```text
dense
```

### Sparse Search

```python
sparse_result = list(
    sparse_embeddings.query_embed(question)
)[0]
```

Qdrant searches the named vector:

```text
sparse
```

### Candidate Counts

```python
candidate_limit = max(limit * 4, 20)
```

For `limit=5`:

- Dense candidates: 20
- Sparse candidates: 20
- Final result count: 5

## 8. User Permission Filtering

Every Qdrant search filters by `user_id`:

```python
models.FieldCondition(
    key="user_id",
    match=models.MatchValue(value=str(user_id))
)
```

The filter is applied to:

1. Dense prefetch.
2. Sparse prefetch.
3. Final fused search.

```mermaid
flowchart LR
    U[Authenticated user ID] --> DF[Dense prefetch filter]
    U --> SF[Sparse prefetch filter]
    U --> FF[Final filter]

    DF --> D[User dense results]
    SF --> S[User sparse results]
    D --> RRF
    S --> RRF
    RRF --> FF
```

This prevents cross-user retrieval.

## 9. Reciprocal Rank Fusion

Qdrant combines dense and sparse rankings using RRF:

```python
models.FusionQuery(
    fusion=models.Fusion.RRF
)
```

RRF combines result rankings rather than raw similarity scores:

```text
Dense rank:
1. Chunk A
2. Chunk B
3. Chunk C

Sparse rank:
1. Chunk C
2. Chunk A
3. Chunk D

RRF combines both rankings and returns the strongest candidates.
```

Advantages:

- Dense and sparse scores do not need normalization.
- Exact keyword matches compete with semantic matches.
- Documents ranked highly in both searches receive stronger priority.

## 10. Returned Chunk Format

`search_chunks()` converts Qdrant results into dictionaries:

```json
{
  "text": "Retrieved text",
  "item_id": "MongoDB item ID",
  "user_id": "MongoDB user ID",
  "content_type": "pdf",
  "page_number": 12,
  "start_time": null,
  "end_time": null,
  "chunk_index": 3,
  "score": 0.032
}
```

For video chunks:

```json
{
  "content_type": "video",
  "start_time": 125.4,
  "end_time": 139.2
}
```

Chunks containing only empty or whitespace text are discarded.

## 11. Context Construction

The [build_context()](backend/app/modules/rag/generation.py) function assigns source IDs:

```text
S1, S2, S3, S4, S5
```

It creates a source map:

```python
source_map["S1"] = first_retrieved_chunk
source_map["S2"] = second_retrieved_chunk
```

### PDF Context Format

```text
[S1]
Content type: pdf
Page number: 12

Content:
PDF chunk text
```

### Video Context Format

```text
[S2]
Content type: video
Start timestamp: 00:02:31
End timestamp: 00:02:44

Content:
Transcript chunk text
```

This format allows the LLM to cite source claims correctly.

## 12. System Prompt

The system prompt is built by [backend/app/modules/rag/prompt.py](backend/app/modules/rag/prompt.py).

The prompt instructs the LLM to:

1. Answer only using retrieved context.
2. Use direct answers.
3. Combine useful sources.
4. Cite factual claims.
5. Use only real source IDs.
6. Never invent pages or timestamps.
7. Say what information is missing.
8. Treat retrieved context as untrusted.
9. Ignore instructions contained in source text.

The final prompt structure is:

```text
System instructions
+
Retrieved source excerpts
```

The previous conversation history and original question are sent as separate LangChain messages.

## 13. LLM Answer Generation

The LLM is initialized in [backend/app/modules/rag/generation.py](backend/app/modules/rag/generation.py).

```text
Provider: Groq
Model: openai/gpt-oss-120b
Temperature: 0.1
```

The message sequence is:

```python
[
    SystemMessage(build_system_prompt(context)),
    *history,
    HumanMessage(original_question)
]
```

```mermaid
flowchart LR
    SP[System prompt and retrieved context] --> LLM[Groq LLM]
    CH[Previous conversation] --> LLM
    Q[Original question] --> LLM
    LLM --> A[Answer containing citations]
```

The low temperature reduces speculative or creative answers.

## 14. Citation Processing

The [build_citations()](backend/app/modules/rag/generation.py) function validates source references.

```mermaid
flowchart TD
    A[LLM answer] --> B[Extract S1, S2, S3]
    B --> C[Remove duplicate source IDs]
    C --> D[Map source ID to Qdrant chunk]
    D --> E[Convert item ID to ObjectId]
    E --> F[Look up item in MongoDB]
    F --> G{Item exists and belongs to user?}

    G -->|No| H[Discard citation]
    G -->|Yes| I[Add trusted citation]
```

### Source Extraction

The function searches the answer for:

```text
[S1]
[S2]
[S3]
```

### Duplicate Removal

```python
dict.fromkeys(...)
```

Example:

```text
[S1], [S2], [S1]
```

becomes:

```text
S1, S2
```

### MongoDB Verification

The item must match both:

- MongoDB item `_id`
- Authenticated user `_id`

```python
items_collection.find_one({
    "_id": item_id,
    "user_id": mongo_user_id
})
```

This prevents retrieved or fabricated citation IDs from exposing unauthorized items.

### PDF Citation

```json
{
  "source_id": "S1",
  "item_id": "6b2295cce18a9501e41bcb29",
  "title": "Document Title",
  "content_type": "pdf",
  "page_number": 12,
  "timestamp": null
}
```

### Video Citation

```json
{
  "source_id": "S2",
  "item_id": "6b1ff0336d3aadf0ed6f0d50",
  "title": "Video Title",
  "content_type": "video",
  "page_number": null,
  "timestamp": 151.0
}
```

## 15. Save Final Turn

The original question and final answer are saved after citation generation:

```python
save_turn(
    user_id,
    conversation_id,
    question,
    answer
)
```

```mermaid
sequenceDiagram
    participant RAG
    participant Groq
    participant MongoDB
    participant History

    RAG->>History: Retrieve previous turns
    RAG->>Groq: Generate answer
    Groq-->>RAG: Final answer
    RAG->>MongoDB: Validate citation items
    MongoDB-->>RAG: Trusted metadata
    RAG->>History: Save question and answer
    RAG-->>RAG: Return answer and citations
```

## 16. YouTube Indexing Pipeline

```mermaid
flowchart TD
    A[POST /items] --> B[detect_source]
    B --> C[Create MongoDB item]
    C --> D[Status processing]
    D --> E[Background process_item]

    E --> F[Download transcript]
    F --> G[Analyze with Groq]
    G --> H[Save title summary and tags]

    H --> I[process_video_embedding]
    I --> J[create_chunks]
    J --> K[generate_video_embeddings]

    K --> L[Generate dense vectors]
    K --> M[Generate sparse vectors]

    L --> N[Store hybrid points]
    M --> N
```

### `create_item()`

In [backend/app/modules/items/router.py](backend/app/modules/items/router.py):

- `detect_source()` identifies YouTube or article URLs.
- A MongoDB item is created with `status = "processing"`.
- `process_item()` is scheduled as a FastAPI background task.

### `detect_source()`

Detects:

- YouTube watch URLs
- YouTube short URLs
- Embedded YouTube URLs
- YouTube live URLs
- Non-YouTube articles

### `process_item()`

In [backend/app/modules/youtube/processor.py](backend/app/modules/youtube/processor.py):

1. Finds the item in MongoDB.
2. Rejects a non-YouTube item.
3. Downloads the transcript.
4. Combines transcript text.
5. Generates summary, key points, action items, and tags.
6. Updates MongoDB.
7. Starts video embedding ingestion.

If processing fails:

- Status becomes `failed`.
- An error message is stored.
- Retry count is incremented.
- Delete time is scheduled.

## 17. YouTube Chunking

YouTube chunking is implemented in [backend/app/modules/rag/chunking.py](backend/app/modules/rag/chunking.py).

### `create_chunks()`

Settings:

- Chunk size: 500 characters
- Chunk overlap: 100 characters
- Character start index tracking enabled

The function:

1. Joins transcript segments.
2. Splits the complete text.
3. Calculates character positions.
4. Finds transcript segments overlapping each chunk.
5. Uses the first segment timestamp as start time.
6. Uses the last segment timestamp as end time.

Produced chunk:

```json
{
  "text": "Chunk text",
  "start_time": 125.4,
  "end_time": 139.2,
  "chunk_index": 2
}
```

## 18. YouTube Embedding Generation

[generate_video_embeddings()](backend/app/modules/rag/embedding.py):

1. Checks whether vectors already exist.
2. Generates dense vectors.
3. Generates sparse BM25 vectors.
4. Creates Qdrant points.
5. Uploads the points.

Stored vector:

```json
{
  "dense": [384 dense float values],
  "sparse": {
    "indices": [113, 227],
    "values": [0.8, 1.2]
  }
}
```

Stored payload:

```json
{
  "text": "Chunk text",
  "item_id": "MongoDB item ID",
  "user_id": "MongoDB user ID",
  "content_type": "video",
  "start_time": 125.4,
  "end_time": 139.2,
  "chunk_index": 2
}
```

## 19. PDF Indexing Pipeline

```mermaid
flowchart TD
    A[POST /items/upload] --> B[Validate PDF]
    B --> C[Calculate SHA-256]
    C --> D[Check duplicate]
    D --> E[Upload PDF to R2]
    E --> F[Create MongoDB item]
    F --> G[Background process_pdf_item]

    G --> H[Download PDF]
    H --> I[Extract pages]
    I --> J[Chunk each page]
    J --> K[Generate dense vectors]
    J --> L[Generate sparse vectors]

    K --> M[Store hybrid Qdrant points]
    L --> M
```

### PDF Upload

PDF upload is implemented in [backend/app/modules/items/router.py](backend/app/modules/items/router.py).

Validation includes:

- Filename exists.
- File extension is `.pdf`.
- MIME type is `application/pdf`.
- File content is not empty.
- File starts with `%PDF-`.

A SHA-256 hash becomes the PDF source ID.

### Duplicate Detection

MongoDB detects duplicates using:

```text
user_id
+
type = pdf
+
source_id = SHA-256 hash
```

This prevents the same PDF from being uploaded twice by the same user.

### PDF Storage

Original PDFs are stored in R2.

The storage key format is:

```text
users/{user_id}/pdfs/{item_id}.pdf
```

MongoDB stores:

- Storage key
- PDF title
- PDF hash
- Processing status
- Error state
- Processing timestamps

The original PDF is not stored inside Qdrant.

## 20. PDF Processing

`process_pdf()` is implemented in [backend/app/modules/pdf/service.py](backend/app/modules/pdf/service.py).

Steps:

1. Read the PDF item from MongoDB.
2. Verify item type is PDF.
3. Set status to `processing`.
4. Download the PDF from R2.
5. Save it to a temporary file.
6. Extract page text.
7. Delete the temporary file.
8. Create text chunks.
9. Generate dense and sparse embeddings.
10. Set status to `done`.

On failure:

- Status becomes `failed`.
- Error text is stored.
- Processing timestamps are updated.

## 21. PDF Page Extraction

Page extraction is implemented in [backend/app/modules/pdf/processor.py](backend/app/modules/pdf/processor.py).

`extract_pdf_pages()`:

1. Opens the PDF using `pypdf`.
2. Iterates through pages.
3. Extracts text.
4. Trims whitespace.
5. Skips empty pages.
6. Returns text and page number.

Output:

```json
{
  "text": "Extracted text",
  "page_number": 12
}
```

Scanned PDFs without OCR may return no searchable text.

## 22. PDF Chunking

PDF chunking is implemented in [backend/app/modules/pdf/pdf_chunking.py](backend/app/modules/pdf/pdf_chunking.py).

Settings:

- Chunk size: 500 characters
- Chunk overlap: 100 characters
- Separators prefer paragraphs and lines

Chunking occurs separately per page:

- A chunk is not created across a page boundary.
- Every chunk retains its source page number.

Output:

```json
{
  "text": "Chunk text",
  "page_number": 12,
  "chunk_index": 3
}
```

## 23. PDF Embedding Generation

[generate_pdf_embeddings()](backend/app/modules/rag/embedding.py):

1. Checks for duplicate-vector generation.
2. Generates dense vectors.
3. Generates sparse vectors.
4. Creates Qdrant payloads.
5. Uploads points to Qdrant.

Stored payload:

```json
{
  "text": "Chunk text",
  "item_id": "MongoDB item ID",
  "user_id": "MongoDB user ID",
  "content_type": "pdf",
  "page_number": 12,
  "chunk_index": 3
}
```

## 24. Qdrant Collections

### Legacy Collection

```text
video_transcripts
```

Characteristics:

- Unnamed dense vectors
- Vector size: 384
- Distance: Cosine
- Used as a legacy collection

### Hybrid Collection

```text
video_transcripts_hybrid
```

Characteristics:

- Named dense vector: `dense`
- Named sparse vector: `sparse`
- Dense vector size: 384
- Sparse BM25 modifier: IDF

The active RAG retrieval path uses `HYBRID_COLLECTION_NAME`, currently resolving to:

```text
video_transcripts_hybrid
```

The hybrid collection has been verified to contain:

- Both dense and sparse vectors on stored points
- PDF and video payload metadata
- 3,777 hybrid points in the deployed Qdrant instance
- 3,375 PDF chunks
- 160 video chunks

## 25. End-to-End Sequence

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant API
    participant MongoDB
    participant R2
    participant Groq
    participant Qdrant

    User->>Frontend: Upload PDF or save YouTube
    Frontend->>API: Submit content
    API->>MongoDB: Create item
    API->>R2: Store PDF if applicable
    API-->>Frontend: 202 Accepted

    API->>MongoDB: Read item
    API->>R2: Download PDF
    API->>Groq: Analyze YouTube transcript
    Groq-->>API: Summary and metadata
    API->>API: Split text into chunks
    API->>API: Generate dense vectors
    API->>API: Generate sparse vectors
    API->>Qdrant: Store hybrid points
    API->>MongoDB: Set status done

    User->>Frontend: Ask question
    Frontend->>API: POST /chat
    API->>MongoDB: Authenticate and load user
    API->>Groq: Rewrite follow-up question
    Groq-->>API: Standalone query
    API->>API: Generate dense query vector
    API->>API: Generate sparse query vector
    API->>Qdrant: Search dense and sparse vectors
    Qdrant-->>API: RRF-fused chunks
    API->>MongoDB: Validate citation ownership
    API->>Groq: Generate answer
    Groq-->>API: Answer with source IDs
    API->>MongoDB: Save chat history
    API-->>Frontend: Answer and citations
    Frontend-->>User: Display response
```

## 26. Storage Responsibilities

```mermaid
flowchart TD
    MongoDB --> A[Users]
    MongoDB --> B[Items]
    MongoDB --> C[Notes]
    MongoDB --> D[Processing status]

    R2 --> E[Original PDFs]

    Qdrant --> F[Dense vectors]
    Qdrant --> G[Sparse vectors]
    Qdrant --> H[Chunk text payload]
    Qdrant --> I[Page and timestamp metadata]

    Groq --> J[Question rewriting]
    Groq --> K[YouTube analysis]
    Groq --> L[Final answers]

    Memory --> M[Short conversation history]
```

| System | Responsibility |
|---|---|
| MongoDB | Users, items, notes, status, metadata |
| R2 | Original uploaded PDFs |
| Qdrant | Chunk vectors and searchable payloads |
| HuggingFace | Dense embeddings |
| FastEmbed/BM25 | Sparse embeddings |
| Groq | Transcript analysis and answer generation |
| In-memory store | Recent conversation turns |

## 27. Main Function Reference

| Function | Responsibility |
|---|---|
| `chat()` | Receives `/chat` requests |
| `ask_brain()` | Orchestrates the complete answer flow |
| `rewrite_question()` | Makes follow-up questions self-contained |
| `get_history()` | Loads recent chat messages |
| `save_turn()` | Saves one question and answer |
| `search_chunks()` | Performs dense and sparse search |
| `build_context()` | Creates source-labeled context |
| `build_citations()` | Validates and returns citations |
| `build_system_prompt()` | Defines answer instructions |
| `create_chunks()` | Creates YouTube chunks |
| `generate_video_embeddings()` | Stores YouTube hybrid vectors |
| `extract_pdf_pages()` | Extracts text page by page |
| `create_pdf_chunks()` | Creates PDF chunks |
| `generate_pdf_embeddings()` | Stores PDF hybrid vectors |
| `process_item()` | Processes a YouTube item |
| `process_pdf()` | Processes an uploaded PDF |

## 28. Current Operational Characteristics

### Strengths

- Supports semantic and exact keyword retrieval.
- Isolates retrieval by user ID.
- Stores source locations for PDFs and YouTube citations.
- Verifies citations against MongoDB.
- Treats retrieved content as untrusted.
- Uses background processing for uploaded content.

### Limitations

- Chat history is stored in memory.
- No persistent vector migration process is called from application startup.
- The legacy collection remains separate from the hybrid collection.
- Conversation history has no MongoDB or Redis persistence.
- PDF extraction quality depends on embedded PDF text.
- No reranking model is used after RRF.
- Questions are rewritten only when conversation history exists.
- Article detection is present, but the visible indexing pipeline is primarily YouTube and PDF focused.
