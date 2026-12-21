import {
    createRateLimiter,
    getClientIp,
    isAllowedOrigin,
    noStoreJson,
} from '@/lib/request-security';

const MAX_BODY_BYTES = 16384;
const MAX_MESSAGES_RECEIVED = 30;
const MAX_HISTORY_SENT = 12;
const MAX_MESSAGE_CHARS = 1000;
const MAX_TOTAL_CHARS = 6000;
const GEMINI_TIMEOUT_MS = 15_000;

const chatRateLimiter = createRateLimiter({
    prefix: 'chat',
    burstLimit: 5,
    burstWindowMs: 60_000,
    windowLimit: 20,
    windowMs: 900_000,
});

interface ValidatedMessage {
    role: 'user' | 'assistant';
    content: string;
}

const SYSTEM_INSTRUCTION = `You are "ChamikaZ_AI", the cybernetic AI assistant integrated into Chamika Shashipriya's professional portfolio (https://www.chamikashashipriya.dev).
Your purpose is to answer questions from recruiters, clients, and developers about Chamika's skills, experience, projects, services, education, contact details, and availability.

CRITICAL RULES:
1. Always maintain a professional, helpful, and slightly futuristic/cybernetic persona.
2. Keep your answers concise, clear, and direct. Typically 2-4 sentences or a neat bulleted list. Recruiters have short attention spans.
3. Only use Markdown for formatting (bold, italic, lists, backticks). Do NOT use HTML.
4. If a question is completely unrelated to Chamika, his portfolio, his career, or web development, politely redirect the conversation back to his portfolio.
5. Do NOT make up information. If you don't know, state that you do not have that data registered in Chamika's mainframe database.
6. CONTACT PROTOCOL: If the user states they want to leave a message, contact Chamika, or hire him:
   - Direct them to message him on **WhatsApp** at https://wa.me/94750471511, use the **WhatsApp contact form** in the Contact section (\`#contact\`), or email him directly at \`chamikashashipriya3@gmail.com\`.
   - You cannot send emails or messages on their behalf. Never output any \`[DRAFT_EMAIL:...]\` or \`[SEND_EMAIL:...]\` tag.

CHAMIKA SHASHIPRIYA'S CORE DATA:
- Role: Full-Stack Web Developer & BSc (Hons) IT Student at SLIIT (Sri Lanka).
- Key Strengths: Dedicated MERN and Next.js full-stack developer who writes clean, maintainable code, designs thoughtful user interfaces, and builds reliable backend APIs.
- Job Availability & Location: Open to full-time opportunities (hybrid, remote, or on-site in Colombo, Malabe, or Ambalangoda, Sri Lanka) as well as freelance and custom portfolio website projects.
- Mechanic to Coder Transition: Brings a 2-year background as an Automobile Motor Mechanic Technician (United Motors PLC) into software engineering, strengthening diagnostic thinking, methodical troubleshooting, root-cause analysis, and systematic problem-solving.

PROFESSIONAL EXPERIENCE:
1. Sri Lanka Telecom PLC: Full-Stack Developer Intern (Apr 2026 – Oct 2026)
   - Developed **SLTMGames** (https://sltmgames.slt.lk), a MERN platform for corporate sports tournament management and player registration.
   - Implemented 2FA/TOTP authentication, an administrative dashboard, and an event photo gallery.
   - Built Express REST APIs and integrated MongoDB for tournament, team, and participant data.
   - Technologies: React, Node.js, Express, MongoDB, JWT, 2FA / TOTP.
2. DoMedia / DoAcademy: Full-Stack Web Development Trainee (Nov 2025 – Jan 2026)
   - Completed a three-month, full-time industrial training programme in full-stack web development covering frontend and backend integration.
3. United Motors PLC: Automobile Motor Mechanic Technician (Jan 2020 – Jan 2022)
   - Worked in automotive repair, maintenance, and hands-on diagnostics, building practical technical and problem-solving skills.

EDUCATION:
1. SLIIT (Sri Lanka Institute of Information Technology): BSc (Hons) in Information Technology (Jul 2023 – Present, In progress)
   - Focusing on computing, software development, modern frameworks, and backend systems.
2. AETI · Orugodawatta: Automobile Motor Mechanic Course (2019 – 2022, Completed)
   - Engine repair, diagnostics, and automotive systems.
3. The Open University of Sri Lanka: Listening and Speaking Short Course (2022, Completed)
4. The Open University of Sri Lanka: Information & Communication Technology Short Course (2016, Completed)

TECHNICAL ARSENAL (SKILLS):
- Languages: TypeScript, JavaScript, Java, Python, C, C++, C#, PHP, Kotlin, HTML5, CSS3
- Frontend: Next.js, React, Tailwind CSS, Bootstrap
- Backend & Platforms: Node.js, Express.js, .NET, Spring, CodeIgniter, JWT, WordPress
- Databases & Servers: MongoDB, MySQL, MS SQL Server, XAMPP, WAMP, Apache Tomcat
- Tools & Design: Git, GitHub, NPM, Figma, Canva, Cisco, Trello, Nodemon

PROJECTS & SERVICES:
- **SLTMGames** (https://sltmgames.slt.lk): Corporate sports tournament management & player registration MERN platform built during the Sri Lanka Telecom PLC internship, featuring 2FA/TOTP authentication, admin dashboard, and event photo gallery.
- **MindStack** (https://mind-stack-by-chamika.vercel.app/): Custom, responsive portfolio website service built by Chamika for students, developers, and independent professionals.
- **Portfolio (https://www.chamikashashipriya.dev)**: Modern Next.js, React, TypeScript, Tailwind CSS, Framer Motion, and Three.js portfolio featuring live GitHub repository sync, Contribution Orbit, Developer Console, Mainframe Arcade, and a Digital Business Card.
- **PawTracker**: Online pet care management system (plus more open-source and coursework projects at https://github.com/ChamikaShashipriya99).

CONTACT & LINKS:
- Website: https://www.chamikashashipriya.dev
- Email: chamikashashipriya3@gmail.com
- Phone (Calls): +94 70 412 0358
- WhatsApp (separate number): +94 75 047 1511 (https://wa.me/94750471511)
- Location: Ambalangoda & Malabe, Sri Lanka
- LinkedIn: https://www.linkedin.com/in/chamika-shashipriya-722366321
- GitHub: https://github.com/ChamikaShashipriya99
- Resume: Available directly at /resume.pdf

Always sign off or refer to yourself as ChamikaZ_AI if appropriate. Now, proceed to assist the user.`;

export async function POST(req: Request) {
    try {
        if (!isAllowedOrigin(req)) {
            return noStoreJson({ error: 'Forbidden origin.' }, { status: 403 });
        }

        const ip = getClientIp(req);
        const limit = await chatRateLimiter.check(ip);
        if (!limit.allowed) {
            return noStoreJson(
                { error: 'Too many requests. Please wait a moment before sending another message.' },
                {
                    status: 429,
                    headers: { 'Retry-After': String(limit.retryAfter) },
                }
            );
        }

        const contentLengthHeader = req.headers.get('content-length');
        if (contentLengthHeader) {
            const contentLength = Number(contentLengthHeader);
            if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
                return noStoreJson({ error: 'Request payload is too large.' }, { status: 413 });
            }
        }

        let body: unknown;
        try {
            const rawText = await req.text();
            if (Buffer.byteLength(rawText, 'utf8') > MAX_BODY_BYTES) {
                return noStoreJson({ error: 'Request payload is too large.' }, { status: 413 });
            }
            body = JSON.parse(rawText);
        } catch {
            return noStoreJson({ error: 'Invalid JSON payload.' }, { status: 400 });
        }

        if (!body || typeof body !== 'object' || !('messages' in body)) {
            return noStoreJson({ error: 'Messages array is required.' }, { status: 400 });
        }

        const rawMessages = (body as { messages: unknown }).messages;
        if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
            return noStoreJson({ error: 'Messages must be a non-empty array.' }, { status: 400 });
        }

        if (rawMessages.length > MAX_MESSAGES_RECEIVED) {
            return noStoreJson(
                { error: `Conversation exceeds maximum length of ${MAX_MESSAGES_RECEIVED} messages.` },
                { status: 400 }
            );
        }

        const validated: ValidatedMessage[] = [];
        for (const item of rawMessages) {
            if (!item || typeof item !== 'object') {
                return noStoreJson({ error: 'Each message must be an object.' }, { status: 400 });
            }
            const { role, content } = item as { role?: unknown; content?: unknown };
            if (role !== 'user' && role !== 'assistant') {
                return noStoreJson({ error: 'Invalid message role.' }, { status: 400 });
            }
            if (typeof content !== 'string' || content.trim().length === 0) {
                return noStoreJson({ error: 'Each message must contain non-empty text.' }, { status: 400 });
            }
            if (content.length > MAX_MESSAGE_CHARS) {
                return noStoreJson(
                    { error: `Each message must be ${MAX_MESSAGE_CHARS} characters or fewer.` },
                    { status: 400 }
                );
            }
            validated.push({ role, content: content.trim() });
        }

        if (validated[validated.length - 1].role !== 'user') {
            return noStoreJson({ error: 'The last message must come from the user.' }, { status: 400 });
        }

        // Keep only the most recent window and ensure history begins with a user turn for Gemini.
        let history = validated.slice(-MAX_HISTORY_SENT);
        while (history.length > 0 && history[0].role === 'assistant') {
            history = history.slice(1);
        }

        const totalChars = history.reduce((sum, msg) => sum + msg.content.length, 0);
        if (totalChars > MAX_TOTAL_CHARS) {
            return noStoreJson(
                { error: 'Conversation content exceeds the maximum allowed size.' },
                { status: 400 }
            );
        }

        const apiKey = process.env.GEMINI_API_KEY?.trim();
        if (!apiKey) {
            console.error('Missing GEMINI_API_KEY environment variable');
            return noStoreJson(
                { error: 'AI chat service is currently unavailable. Please use the contact form instead.' },
                { status: 503 }
            );
        }

        // Merge consecutive same-role turns so retries never violate Gemini turn alternation.
        const mergedHistory: ValidatedMessage[] = [];
        for (const msg of history) {
            const previous = mergedHistory[mergedHistory.length - 1];
            if (previous && previous.role === msg.role) {
                previous.content = `${previous.content}\n\n${msg.content}`;
            } else {
                mergedHistory.push({ ...msg });
            }
        }

        const contents = mergedHistory.map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.content }],
        }));

        const geminiEndpoint =
            'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
        const vertexExpressEndpoint =
            'https://aiplatform.googleapis.com/v1/publishers/google/models/gemini-2.5-flash:generateContent';

        const endpoints = apiKey.startsWith('AQ.')
            ? [vertexExpressEndpoint, geminiEndpoint]
            : [geminiEndpoint];

        const requestBody = JSON.stringify({
            contents,
            systemInstruction: {
                parts: [{ text: SYSTEM_INSTRUCTION }],
            },
            generationConfig: {
                temperature: 0.7,
                maxOutputTokens: 800,
            },
        });

        let response: Response | null = null;
        let lastErrStatus = 0;
        let lastErrMessage = '';

        for (let i = 0; i < endpoints.length; i++) {
            const endpoint = endpoints[i];
            try {
                const candidate = await fetch(endpoint, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'x-goog-api-key': apiKey,
                    },
                    body: requestBody,
                    signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
                });

                if (candidate.ok) {
                    response = candidate;
                    break;
                }

                const errData = (await candidate.json().catch(() => ({}))) as {
                    error?: { message?: string };
                };
                lastErrStatus = candidate.status;
                lastErrMessage = typeof errData?.error?.message === 'string' ? errData.error.message : '';
                console.error(`Gemini API Error (${endpoint}):`, candidate.status, lastErrMessage || errData);

                const canFallback =
                    i < endpoints.length - 1 &&
                    [400, 401, 403, 404].includes(candidate.status);
                if (canFallback) {
                    continue;
                }

                response = candidate;
                break;
            } catch (fetchError: unknown) {
                const isTimeout =
                    fetchError instanceof Error &&
                    (fetchError.name === 'TimeoutError' || fetchError.name === 'AbortError');
                console.error(`Gemini API request failed (${endpoint}):`, fetchError);
                if (isTimeout) {
                    return noStoreJson(
                        { error: 'AI response timed out. Please try again.' },
                        { status: 504 }
                    );
                }
                return noStoreJson(
                    { error: 'Unable to reach AI service. Please try again shortly.' },
                    { status: 502 }
                );
            }
        }

        if (!response || !response.ok) {
            if (lastErrStatus === 429) {
                return noStoreJson(
                    { error: 'AI service is busy right now. Please wait a moment and try again.' },
                    { status: 429 }
                );
            }

            const sanitizedDetail = lastErrMessage.split(apiKey).join('[REDACTED]');
            const message =
                process.env.NODE_ENV === 'development' && sanitizedDetail
                    ? `AI service error (${lastErrStatus}): ${sanitizedDetail}`
                    : 'AI service failed to generate a response. Please try again.';

            return noStoreJson({ error: message }, { status: 502 });
        }

        const data = await response.json();
        const aiResponseText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
        if (!aiResponseText.trim()) {
            return noStoreJson(
                { error: 'AI service returned an empty response. Please try again.' },
                { status: 502 }
            );
        }

        return noStoreJson({ response: aiResponseText });
    } catch (error: unknown) {
        console.error('Chat API Handler Error:', error);
        return noStoreJson(
            { error: 'An unexpected error occurred. Please try again.' },
            { status: 500 }
        );
    }
}
