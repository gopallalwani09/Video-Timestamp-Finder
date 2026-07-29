import "dotenv/config"

export const config = {
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    QDRANT_URL: process.env.QDRANT_URL || 'http://localhost:6333',
    QDRANT_API_KEY: process.env.QDRANT_API_KEY,
    OPENAI_EMBEDDING_MODEL: 'text-embedding-3-small',
    LLM_MODEL_MAIN: 'openai/gpt-4o',
    LLM_MODEL_MINI: 'openai/gpt-4o-mini',
    COLLECTION_NAME: 'lecture_subtitles',
    BASE_URL: 'https://aicredits.in/v1'
};

if (!config.OPENAI_API_KEY) {
    console.error("Warning: OPENAI_API_KEY is not set in the environment variables.");
}
