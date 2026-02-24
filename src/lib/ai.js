import { generateSentence as generateSentenceAnthropic } from './anthropic';
import { generateSentenceOpenAI } from './openai';

export async function generateSentence(provider, apiKey, word, recycledWords = [], level = 'b1', length = 'medium') {
    if (provider === 'openai') {
        return generateSentenceOpenAI(apiKey, word, recycledWords, level, length);
    } else {
        // Default to Anthropic
        return generateSentenceAnthropic(apiKey, word, recycledWords, level, length);
    }
}

export async function generateWords(provider, apiKey, topic, count = 10, level = 'b1', existingWords = []) {
    if (provider === 'openai') {
        const { generateWordsOpenAI } = await import('./openai');
        return generateWordsOpenAI(apiKey, topic, count, level, existingWords);
    } else {
        const { generateWordsAnthropic } = await import('./anthropic');
        return generateWordsAnthropic(apiKey, topic, count, level, existingWords);
    }
}
