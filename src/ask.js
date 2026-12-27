import { askCourseQuestion } from './ragPipeline.js';

async function run() {
    const args = process.argv.slice(2);
    if (args.length === 0) {
        console.error("Usage: node src/ask.js \"<your question here>\"");
        process.exit(1);
    }

    const query = args.join(" ");
    
    try {
        const answer = await askCourseQuestion(query);
        console.log("\n====================================");
        console.log("FINAL ANSWER:");
        console.log("====================================");
        console.log(answer);
    } catch (error) {
        console.logg('There was some error')
        console.error("Failed to run the RAG pipeline:", error);
    }
}

run();
