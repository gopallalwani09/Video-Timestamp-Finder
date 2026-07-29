import { QdrantClient } from '@qdrant/js-client-rest';
import { config } from './config.js';

export const qdrantClient = new QdrantClient({
    url: config.QDRANT_URL,
    apiKey: config.QDRANT_API_KEY
});

/**
 * Ensures that the target collection exists in Qdrant.
 * If not, it creates it with the correct vector parameters for OpenAI embeddings.
 */
export async function ensureCollectionExists() {
    const collectionName = config.COLLECTION_NAME;
    console.log(`Checking if Qdrant collection '${collectionName}' exists...`);
    
    try {
        const result = await qdrantClient.getCollections();
        const exists = result.collections.some(c => c.name === collectionName);
        
        if (!exists) {
            console.log(`Collection '${collectionName}' does not exist. Creating...`);
            await qdrantClient.createCollection(collectionName, {
                vectors: {
                    size: 1536, // size for text-embedding-3-small and text-embedding-ada-002
                    distance: 'Cosine'
                }
            });
            console.log(`Collection '${collectionName}' created successfully.`);
        } else {
            console.log(`Collection '${collectionName}' already exists.`);
        }
    } catch (error) {
        console.error("Error communicating with Qdrant:", error);
        throw error;
    }
}

/**
 * Uploads points (vectors + payloads) to Qdrant.
 */
export async function uploadPoints(points) {
    if (points.length === 0) return;
    
    await qdrantClient.upsert(config.COLLECTION_NAME, {
        wait: true,
        points: points
    });
}

/**
 * Searches for points in Qdrant given a query vector.
 */
export async function searchPoints(vector, limit = 10) {
    const result = await qdrantClient.search(config.COLLECTION_NAME, {
        vector: vector,
        limit: limit,
        with_payload: true
    });
    return result;
}
