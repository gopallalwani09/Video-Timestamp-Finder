import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import { config } from './config.js';
import { generateEmbeddings } from './llmClient.js';
import { parseAllSubtitles } from './parser.js';
import { ensureCollectionExists, uploadPoints } from './qdrantClient.js';

// Setup __dirname for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Batch size for processing embeddings and uploading to Qdrant
const BATCH_SIZE = 100;

async function runIndexer() {
    console.log("Starting RAG Indexing process...");

    try {
        await ensureCollectionExists();

        const subtitleDir = path.join(__dirname, 'class-subtitle');
        const allChunks = parseAllSubtitles(subtitleDir);

        if (allChunks.length === 0) {
            console.log("No subtitle chunks found to index.");
            return;
        }

        console.log(`Processing ${allChunks.length} chunks in batches of ${BATCH_SIZE}...`);

        for (let i = 0; i < allChunks.length; i += BATCH_SIZE) {
            const batchChunks = allChunks.slice(i, i + BATCH_SIZE);
            console.log(`Processing batch ${i / BATCH_SIZE + 1} (${batchChunks.length} items)...`);

            const textsToEmbed = batchChunks.map(chunk => chunk.text);
            
            // Get embeddings from OpenAI
            const embeddings = await generateEmbeddings(textsToEmbed);

            // Prepare points for Qdrant
            const points = batchChunks.map((chunk, index) => ({
                id: crypto.randomUUID(),
                vector: embeddings[index],
                payload: {
                    text: chunk.text,
                    module: chunk.metadata.module,
                    lecture: chunk.metadata.lecture,
                    startTime: chunk.metadata.startTime,
                    endTime: chunk.metadata.endTime
                }
            }));

            // Upload to Qdrant
            await uploadPoints(points);
            console.log(`Successfully uploaded batch ${i / BATCH_SIZE + 1}.`);
        }

        console.log("RAG Indexing complete!");

    } catch (error) {
        console.error("An error occurred during indexing:", error);
    }
}

runIndexer();