import fs from 'fs';
import path from 'path';
import srtParser2 from 'srt-parser-2';

const parser = new srtParser2();

/**
 * Recursively find all .srt files in a directory
 */
function findSrtFiles(dir, fileList = []) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const filePath = path.join(dir, file);
        if (fs.statSync(filePath).isDirectory()) {
            findSrtFiles(filePath, fileList);
        } else if (filePath.endsWith('.srt')) {
            fileList.push(filePath);
        }
    }
    return fileList;
}

/**
 * Chunk subtitle lines into larger text blocks for better context.
 * We'll group them until the text length reaches around 600 characters.
 */
function chunkSubtitles(subtitles, moduleName, lectureName, targetChunkSize = 600) {
    const chunks = [];
    let currentChunkText = [];
    let currentChunkStartTime = null;
    let currentChunkEndTime = null;

    for (let i = 0; i < subtitles.length; i++) {
        const sub = subtitles[i];
        const text = sub.text.trim();
        
        if (!text) continue;

        if (!currentChunkStartTime) {
            currentChunkStartTime = sub.startTime;
        }
        currentChunkEndTime = sub.endTime;
        currentChunkText.push(text);

        const currentLength = currentChunkText.join(' ').length;
        
        if (currentLength >= targetChunkSize || i === subtitles.length - 1) {
            chunks.push({
                text: currentChunkText.join(' '),
                metadata: {
                    module: moduleName,
                    lecture: lectureName,
                    startTime: currentChunkStartTime,
                    endTime: currentChunkEndTime
                }
            });
            
            // Reset for next chunk
            currentChunkText = [];
            currentChunkStartTime = null;
            currentChunkEndTime = null;
        }
    }
    return chunks;
}

/**
 * Parses all SRT files in the given directory and returns chunks.
 */
export function parseAllSubtitles(baseDir) {
    console.log(`Scanning for .srt files in: ${baseDir}`);
    const srtFiles = findSrtFiles(baseDir);
    console.log(`Found ${srtFiles.length} .srt files.`);

    const allChunks = [];

    for (const filePath of srtFiles) {
        try {
            // Extract module and lecture names from path
            // Assuming structure: src/class-subtitle/<module>/<lecture>/<file>.srt
            const relativePath = path.relative(baseDir, filePath);
            const pathParts = relativePath.split(path.sep);
            
            const moduleName = pathParts[0] || 'Unknown Module';
            const lectureName = pathParts[1] || 'Unknown Lecture';

            const fileContent = fs.readFileSync(filePath, 'utf-8');
            const subtitles = parser.fromSrt(fileContent);

            const chunks = chunkSubtitles(subtitles, moduleName, lectureName);
            allChunks.push(...chunks);
            
        } catch (error) {
            console.error(`Error parsing file ${filePath}:`, error.message);
        }
    }

    console.log(`Total generated chunks: ${allChunks.length}`);
    return allChunks;
}
