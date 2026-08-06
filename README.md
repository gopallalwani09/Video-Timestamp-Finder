# Subtitle Project

A RAG (Retrieval-Augmented Generation) system that lets you ask natural-language questions about course lecture content. It indexes `.srt` subtitle files from a mobile development course, stores semantic embeddings in [Qdrant](https://qdrant.tech/), and uses an advanced multi-query retrieval pipeline to answer questions with module names, lecture titles, and timestamps.

## Features

- **Subtitle parsing** — Recursively scans `.srt` files and chunks them into ~600-character blocks with module, lecture, and timestamp metadata.
- **Vector indexing** — Generates OpenAI embeddings and uploads them to a Qdrant collection in batches.
- **Advanced RAG retrieval** — Combines multiple search strategies for better recall:
  - Step-back query (broader conceptual framing)
  - Sub-query decomposition
  - HyDE (Hypothetical Document Embedding)
  - Reciprocal Rank Fusion (RRF) to merge results
- **Grounded answers** — Responses cite module, lecture, and timestamp from retrieved transcript context only.

## Prerequisites

- [Node.js](https://nodejs.org/) (v18+ recommended)
- [Docker](https://www.docker.com/) (for running Qdrant locally)
- An OpenAI-compatible API key (configured via `OPENAI_API_KEY`)

## Project Structure

```
subtitle-project/
├── docker-compose.yml      # Local Qdrant instance
├── .env.example            # Environment variable template
├── src/
│   ├── index.js            # Indexing entry point (parse → embed → upload)
│   ├── ask.js              # CLI for asking questions
│   ├── parser.js           # SRT file parsing and chunking
│   ├── llmClient.js        # OpenAI embeddings and chat completions
│   ├── qdrantClient.js     # Qdrant collection and search helpers
│   ├── ragPipeline.js      # Multi-query RAG pipeline
│   ├── config.js           # Environment and model configuration
│   └── class-subtitle/     # Course subtitle files (.srt), organized by module/lecture
└── package.json
```

Subtitle files are expected under `src/class-subtitle/` with this layout:

```
src/class-subtitle/<module>/<lecture>/<file>.srt
```

## Setup

### 1. Clone and install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy the example env file and add your API key:

```bash
cp .env.example .env
```

Edit `.env`:

```env
OPENAI_API_KEY=your_openai_api_key_here
QDRANT_URL=http://localhost:6333
# QDRANT_API_KEY=   # Optional, for hosted Qdrant
```

### 3. Start Qdrant

```bash
docker compose up -d
```

Qdrant will be available at `http://localhost:6333`. Data is persisted in `./qdrant_storage`.

### 4. Index the subtitles

This parses all `.srt` files, generates embeddings, and uploads them to Qdrant:

```bash
node src/index.js
```

Indexing runs in batches of 100 chunks. On first run, the `lecture_subtitles` collection is created automatically.

## Usage

Ask a question about the course content:

```bash
node src/ask.js "Is Expo Router covered in this course?"
```

```bash
node src/ask.js "Where is async storage taught?"
```

The pipeline will:

1. Expand your query (step-back, sub-queries, HyDE)
2. Embed all query variants
3. Search Qdrant and fuse results with RRF
4. Generate a final answer from the top matching transcript chunks

Example output includes the module, lecture, and timestamp where the topic is discussed—or a clear statement if it is not covered.

## Configuration

Settings live in `src/config.js` and can be overridden via environment variables where noted:

| Setting | Default | Description |
|---------|---------|-------------|
| `OPENAI_API_KEY` | — | API key for embeddings and chat (required) |
| `QDRANT_URL` | `http://localhost:6333` | Qdrant server URL |
| `QDRANT_API_KEY` | — | Optional API key for cloud Qdrant |
| `OPENAI_EMBEDDING_MODEL` | `text-embedding-3-small` | Embedding model (1536 dimensions) |
| `LLM_MODEL_MAIN` | `openai/gpt-4o` | Model for final answers |
| `LLM_MODEL_MINI` | `openai/gpt-4o-mini` | Model for query expansion |
| `COLLECTION_NAME` | `lecture_subtitles` | Qdrant collection name |
| `BASE_URL` | `https://aicredits.in/v1` | OpenAI-compatible API base URL |

## How It Works

```mermaid
flowchart LR
    A[User Question] --> B[Query Expansion]
    B --> C[Step-back Query]
    B --> D[Sub-queries]
    B --> E[HyDE Response]
    C --> F[Embed All Queries]
    D --> F
    E --> F
    A --> F
    F --> G[Qdrant Vector Search]
    G --> H[Reciprocal Rank Fusion]
    H --> I[Top 3 Chunks]
    I --> J[LLM Final Answer]
```

**Indexing flow:** `.srt` files → parsed chunks with metadata → OpenAI embeddings → Qdrant upsert.

**Query flow:** user question → parallel query expansion → multi-vector search → RRF ranking → GPT answer with citations.

## Dependencies

- [`openai`](https://www.npmjs.com/package/openai) — Embeddings and chat completions
- [`@qdrant/js-client-rest`](https://www.npmjs.com/package/@qdrant/js-client-rest) — Qdrant vector database client
- [`srt-parser-2`](https://www.npmjs.com/package/srt-parser-2) — SRT subtitle parsing
- [`dotenv`](https://www.npmjs.com/package/dotenv) — Environment variable loading

## License

ISC

## Author

Gopal Lalwani
