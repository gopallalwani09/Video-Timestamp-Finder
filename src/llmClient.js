import OpenAI from 'openai';
import { config } from './config.js';

const openai = new OpenAI({
    apiKey: config.OPENAI_API_KEY,
    baseURL: config.BASE_URL
});

export async function generateEmbeddings(texts) {
    const response = await openai.embeddings.create({
        model: config.OPENAI_EMBEDDING_MODEL,
        input: texts,
        encoding_format: "float",
    });
    return response.data.map(item => item.embedding);
}

export async function generateCompletion(prompt, systemPrompt, model = config.LLM_MODEL_MAIN) {
    const messages = [];
    if (systemPrompt) {
        messages.push({ role: 'system', content: systemPrompt });
    }
    messages.push({ role: 'user', content: prompt });

    const response = await openai.chat.completions.create({
        model: model,
        messages: messages,
    });
    return response.choices[0].message.content;
}

export async function generateStructuredCompletion(prompt, systemPrompt, model = config.LLM_MODEL_MINI) {
    const messages = [];
    if (systemPrompt) {
        messages.push({ role: 'system', content: systemPrompt });
    }
    messages.push({ role: 'user', content: prompt });

    const response = await openai.chat.completions.create({
        model: model,
        messages: messages,
        response_format: { type: "json_object" }
    });
    
    return JSON.parse(response.choices[0].message.content);
}
