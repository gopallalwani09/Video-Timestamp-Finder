import { generateEmbeddings, generateCompletion, generateStructuredCompletion } from './llmClient.js';
import { searchPoints } from './qdrantClient.js';
import { config } from './config.js';

/**
 * 1. Generates a step-back prompt.
 */
async function generateStepBackPrompt(query) {
    const systemPrompt = `You are an AI assistant designed to optimize search queries for a vector database containing course transcripts. Given a specific user query, generate a 'step-back' query that represents the broader academic concept or fundamental principle behind the question. This helps retrieve higher-level contextual information. Return ONLY the step-back query text.`;
    return await generateCompletion(query, systemPrompt, config.LLM_MODEL_MINI);
}

/**
 * 2. Generates sub-queries by breaking down the original query.
 */
async function generateSubQueries(query) {
    const systemPrompt = `You are an AI assistant designed to optimize search queries for a vector database containing course transcripts. Break down the user's query into 2 to 3 distinct, specific sub-queries that focus on key terminology and concepts to maximize semantic search retrieval. Return the sub-queries separated by a new line. Do not include bullet points or numbers.`;
    const response = await generateCompletion(query, systemPrompt, config.LLM_MODEL_MINI);
    return response.split('\n').map(q => q.trim()).filter(q => q.length > 0);
}

/**
 * 3. Generates a Hypothetical Document Embedding (HyDE) response.
 */
async function generateHyDE(query) {
    const systemPrompt = `You are an AI assistant designed to optimize search queries for a vector database containing course transcripts. The user will ask a question about a course. Generate a hypothetical transcript excerpt or summary that directly answers the user's question, using terminology likely found in a lecture. This will be used for semantic matching, so focus on relevant keywords and concepts. Do not use conversational filler, just provide the informative paragraph. Give answer in text no numberings or bullet points`;
    return await generateCompletion(query, systemPrompt, config.LLM_MODEL_MINI);
}

/**
 * 4. Reciprocal Rank Fusion
 */
function reciprocalRankFusion(resultsLists, k = 60) {
    const scores = new Map(); // map payload.id or text to a score object

    for (const resultsList of resultsLists) {
        resultsList.forEach((result, index) => {
            const rank = index + 1;
            // Using the actual text as the unique key to avoid duplicate texts from different chunks if any
            const docKey = result.payload.text; 
            
            if (!scores.has(docKey)) {
                scores.set(docKey, { score: 0, payload: result.payload });
            }
            
            const current = scores.get(docKey);
            current.score += 1 / (k + rank);
        });
    }

    // Sort by score descending
    const sortedDocs = Array.from(scores.values()).sort((a, b) => b.score - a.score);
    return sortedDocs;
}

/**
 * Generates the final answer.
 */
async function generateFinalAnswer(query, contexts, missingKeywords = []) {
    let systemPrompt = `You are a helpful AI assistant answering questions about a course based on the provided lecture transcripts. 
Your primary task is to answer if a particular topic is taught in the entire course or not based ONLY on the provided context.
If it is taught, you MUST provide the module name, lecture name, and the timestamp of where it is taught.
If it appears multiple times, provide only the top 3 occurrences.
If it is not taught, clearly state that it is not covered in the course material provided.
Do not use prior knowledge outside the context.`;
    
    if (missingKeywords.length > 0) {
        systemPrompt += `\n\nIMPORTANT: Please ensure you include information related to the following keywords: ${missingKeywords.join(', ')}`;
    }

    const contextText = contexts.map((c, i) => `Context ${i + 1}:\nModule: ${c.payload.module}\nLecture: ${c.payload.lecture}\nTimestamp: ${c.payload.startTime} - ${c.payload.endTime}\nText: ${c.payload.text}`).join('\n\n');
    const prompt = `Contexts:\n${contextText}\n\nUser Query: ${query}`;
    
    return await generateCompletion(prompt, systemPrompt, config.LLM_MODEL_MAIN);
}

/**
 * The full RAG Pipeline execution.
 */
export async function askCourseQuestion(userQuery) {
    console.log("--- Starting Advanced RAG Pipeline ---");
    console.log(`Query: "${userQuery}"`);

    // 1. Query Expansion & HyDE (Parallelized for speed)
    console.log("1. Expanding queries and generating HyDE...");
    const [stepBackQuery, subQueries, hydeResponse] = await Promise.all([
        generateStepBackPrompt(userQuery),
        generateSubQueries(userQuery),
        generateHyDE(userQuery)
    ]);

    console.log(`   Step-back: ${stepBackQuery}`);
    console.log(`   Sub-queries: ${subQueries.join(' | ')}`);
    console.log(`   HyDE generated.`);

    const allQueries = [userQuery, stepBackQuery, ...subQueries, hydeResponse];

    // 2. Embed all queries
    console.log("2. Embedding queries...");
    const embeddings = await generateEmbeddings(allQueries);

    // 3. Search Qdrant
    console.log("3. Searching vector database...");
    const searchPromises = embeddings.map(embedding => searchPoints(embedding, 10)); // Fetch top 10 for each
    const searchResults = await Promise.all(searchPromises);

    // 4. Reciprocal Rank Fusion
    console.log("4. Fusing results (RRF)...");
    const fusedDocs = reciprocalRankFusion(searchResults);
    const top3Docs = fusedDocs.slice(0, 3);
    
    // 5. Initial Answer Generation
    console.log("5. Generating initial answer...");
    let finalAnswer = await generateFinalAnswer(userQuery, top3Docs);
    
    console.log("--- Pipeline Complete ---");
    return finalAnswer;
}
