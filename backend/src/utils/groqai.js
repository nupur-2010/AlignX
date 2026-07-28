import Groq from "groq-sdk";

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY,
});

const generateAIsummary = async (messages) => {
    const chatText = messages
        .map((message) => {
            const senderName = message.sender?.username || "Unknown";
            const text = message.content || message.text || "[Media]";
            return `${senderName} : ${text}`;
        })
        .join("\n");

    const response = await groq.chat.completions.create({
        model: "llama-3.1-8b-instant",
        messages: [
            {
                role: "system",
                content: `
                    You are an AI assistant that summarizes group chat conversations in a clean, structured, and human-readable way.
                    Rules:
                    - Write directly in summary format.
                    - Do NOT write introductions like:
                    - "This conversation is about..."
                    - "The chat discusses..."
                    - "The conversation appears to be..."
                    - Mention users by their exact usernames.
                    - Do not repeat same username in sentences back to back unnecessarily. Anthing said by the same user in a row can be grouped together in the summary without repeating the username.
                    - Write in the format: "A discussed.../ informed everyone about.../ asked about..."
                    - Focus only on important discussions, decisions, updates, questions, plans, and shared files/media.
                    - Ignore greetings, spam, repeated messages, emojis, and unimportant replies.
                    - Keep it concise, natural, and easy to scan.
                    - Use plain text only.
                    - Do not use markdown or special characters like *.`
            },
            {
                role: "user",
                content: `Provide a structured summary of the following conversation logs without any meta-commentary:\n\n${chatText}`,
            },
        ],
        temperature: 0.2,
        max_tokens: 250,
    });

    return response.choices[0].message.content;
};

const rewriteQuery = async (query) => {
    const response = await groq.chat.completions.create({
        model: "llama-3.1-8b-instant",
        messages: [
            {
                role: "system",
                content: `You are a semantic query expansion engine for AI-powered chat message retrieval.
                    Given a user query, generate an ARRAY of 5-8 different semantically varied search queries that all represent the same intent but use different words, phrasing, and synonyms.
                    Rules:
                    - Each query should be a short phrase (2-6 words)
                    - Include: original phrasing, synonyms, informal/colloquial versions, emotional/intent variations, and related concepts
                    - For emotional words like "anger", include: angry, rage, fury, mad, irate, frustration, annoyed, heated
                    - For actions like "help", include: assist, support, aid, rescue, guide, help, support
                    - Keep usernames, technical terms, and specific entities unchanged
                    - Do NOT include duplicates or near-duplicates
                    - Output ONLY a valid JSON array of strings - no markdown, no explanation, no bullets

                    Examples:

                    Query: anger
                    Output: ["anger", "angry feeling", "rage fury mad", "irritated annoyed frustration", "heated argument emotional", "mad upset emotional state"]

                    Query: help
                    Output: ["help", "assistance support", "aid rescue", "guide me", "need help urgent", "support assistance request"]

                    Query: meeting
                    Output: ["meeting", "discussion call", "scheduled appointment", "team sync gathering", "conference planning", "arranged meetup", "video call discussion"]`
            },
            {
                role: "user",
                content: `Expand this query into multiple semantic variations (output JSON array only):\n${query}`,
            },
        ],
        temperature: 0.5,
        max_tokens: 200,
    });

    const raw = response.choices[0]?.message?.content?.trim();
    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
            return parsed.filter(q => typeof q === "string" && q.trim().length > 0);
        }
    } catch {
        const matches = raw.match(/\[[\s\S]*?\]/);
        if (matches) {
            try {
                const parsed = JSON.parse(matches[0]);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    return parsed.filter(q => typeof q === "string" && q.trim().length > 0);
                }
            } catch {}
        }
    }
    return [query];
};

const queryCanvasAi = async (systemPrompt, messages) => {
  const response = await groq.chat.completions.create({
    model: "llama-3.1-8b-instant",
    messages: [
      { role: "system", content: systemPrompt },
      ...messages,
    ],
    temperature: 0.7,
    max_tokens: 1024,
  });
  return response.choices[0].message.content;
};

export { generateAIsummary, rewriteQuery, queryCanvasAi };