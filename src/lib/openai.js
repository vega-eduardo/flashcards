import OpenAI from 'openai';

export async function generateSentenceOpenAI(apiKey, word, recycledWords = [], level = 'b1', length = 'medium') {
    if (!apiKey) {
        throw new Error("API Key is missing");
    }

    const openai = new OpenAI({
        apiKey: apiKey,
        dangerouslyAllowBrowser: true // Required for client-side usage
    });

    const recycledString = recycledWords.length > 0
        ? `Try to naturally include these words if possible: ${recycledWords.join(", ")}.`
        : "";

    const levelGuides = {
        'a1': 'basic CEFR A1/A2 level (very simple grammar, everyday vocabulary)',
        'b1': 'intermediate CEFR B1/B2 level (moderate grammar, standard vocabulary)',
        'c1': 'advanced CEFR C1/C2 level (complex grammar, sophisticated vocabulary, idioms)'
    };

    const lengthGuides = {
        'short': 'short and concise (under 10 words)',
        'medium': 'moderate length (12 to 20 words)',
        'long': 'long and detailed (over 25 words with context)'
    };

    const prompt = `
Generate a simple English sentence using the word "${word}" in bold (wrap with **).
${recycledString}
Requirements:
- Sentence should be at an ${levelGuides[level] || levelGuides['b1']}
- Keep it ${lengthGuides[length] || lengthGuides['medium']}
- Sound natural and conversational
- Only the main word ("${word}") should be bold
- Do NOT explain anything, just output the sentence.

Return ONLY the sentence, nothing else.
`;

    try {
        const completion = await openai.chat.completions.create({
            messages: [{ role: "user", content: prompt }],
            model: "gpt-5-nano-2025-08-07", // Using the latest efficient mini model
        });

        return completion.choices[0].message.content.trim();
    } catch (err) {
        console.error("OpenAI API Error:", err);
        return `Error generating sentence for **${word}**. (Check OpenAI API Key)`;
    }
}

export async function generateWordsOpenAI(apiKey, topic, count = 10, level = 'b1', existingWords = []) {
    if (!apiKey) throw new Error("API Key is missing");

    const openai = new OpenAI({
        apiKey: apiKey,
        dangerouslyAllowBrowser: true
    });

    const levelGuides = {
        'a1': 'A1/A2 — basic, high-frequency everyday words (greetings, colors, numbers, simple actions). Avoid complex or technical terms.',
        'b1': 'B1/B2 — intermediate vocabulary: useful verbs, nouns and adjectives from everyday and professional contexts. Avoid overly simple or very advanced terms.',
        'c1': 'C1/C2 — advanced, sophisticated vocabulary: precise academic words, idioms, phrasal verbs and domain-specific terminology.'
    };

    const systemMessage = `You are a professional English vocabulary curator specialized in language learning.
Your sole job is to generate vocabulary lists that STRICTLY match the requested topic and CEFR difficulty level.
Rules:
- Every word MUST clearly belong to the specified topic — do not include off-topic words.
- Every word MUST match the specified CEFR level — do not mix easier or harder words.
- Return ONLY a valid JSON array. No markdown fences, no explanations, no extra text whatsoever.`;

    const avoidClause = existingWords.length > 0
        ? `4. Do NOT include any of these words already in the user's vocabulary: ${existingWords.join(', ')}.`
        : '';

    const userPrompt = `Generate EXACTLY ${count} English vocabulary words that satisfy ALL of these constraints:
1. Topic: "${topic}" — every word must clearly relate to this topic.
2. CEFR Level: ${levelGuides[level] || levelGuides['b1']} — every word must fit this difficulty range.
3. Provide a Portuguese (Brazilian) translation for each word.
${avoidClause}

Output format (JSON array only):
[
  {"word": "example", "translation": "exemplo"},
  {"word": "apple", "translation": "maçã"}
]`;

    try {
        const completion = await openai.chat.completions.create({
            messages: [
                { role: "system", content: systemMessage },
                { role: "user", content: userPrompt }
            ],
            model: "gpt-5.2-2025-12-11",
        });

        const content = completion.choices[0].message.content.trim();
        const cleaned = content.replace(/^```json/, '').replace(/```$/, '').trim();
        return JSON.parse(cleaned);
    } catch (err) {
        console.error("OpenAI JSON API Error:", err);
        throw new Error("Failed to parse or fetch words from AI.");
    }
}
