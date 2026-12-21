import { NextResponse } from 'next/server';

const MAX_BODY_BYTES = 16384;
const MAX_MESSAGES_RECEIVED = 30;
const MAX_HISTORY_SENT = 12;
const MAX_MESSAGE_CHARS = 1000;
const MAX_TOTAL_CHARS = 6000;

const BURST_LIMIT = 5;
const BURST_WINDOW_MS = 60_000;
const WINDOW_LIMIT = 20;
const WINDOW_MS = 900_000;
const MAX_TRACKED_IPS = 1000;

const GEMINI_TIMEOUT_MS = 15_000;

const ipBuckets = new Map<string, number[]>();

function getClientIp(req: Request): string {
    const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    return forwarded || req.headers.get('x-real-ip')?.trim() || 'anonymous';
}

function checkRateLimit(ip: string): { allowed: true } | { allowed: false; retryAfter: number } {
    const now = Date.now();
    const cutoff = now - WINDOW_MS;

    if (ipBuckets.size >= MAX_TRACKED_IPS && !ipBuckets.has(ip)) {
        for (const [key, timestamps] of ipBuckets.entries()) {
            const recent = timestamps.filter((t) => t > cutoff);
            if (recent.length === 0) {
                ipBuckets.delete(key);
            } else {
                ipBuckets.set(key, recent);
            }
        }
        while (ipBuckets.size >= MAX_TRACKED_IPS) {
            const oldestKey = ipBuckets.keys().next().value;
            if (oldestKey === undefined) break;
            ipBuckets.delete(oldestKey);
        }
    }

    const recent = (ipBuckets.get(ip) ?? []).filter((t) => t > cutoff);
    const burstCutoff = now - BURST_WINDOW_MS;
    const burst = recent.filter((t) => t > burstCutoff);

    if (burst.length >= BURST_LIMIT) {
        const retryAfter = Math.max(1, Math.ceil((burst[0] + BURST_WINDOW_MS - now) / 1000));
        ipBuckets.set(ip, recent);
        return { allowed: false, retryAfter };
    }

    if (recent.length >= WINDOW_LIMIT) {
        const retryAfter = Math.max(1, Math.ceil((recent[0] + WINDOW_MS - now) / 1000));
        ipBuckets.set(ip, recent);
        return { allowed: false, retryAfter };
    }

    recent.push(now);
    ipBuckets.set(ip, recent);
    return { allowed: true };
}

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
6. SAFE EMAIL DRAFT PROTOCOL: If the user states they want to leave a message, contact Chamika, or hire him:
   - Ask for their Name, Email Address, and Message if they haven't provided all three yet.
   - Once (and ONLY once) the user has genuinely provided their Name, Email Address, and Message to send a message, append this exact tag at the very end of your response on a single line: [DRAFT_EMAIL:{"user_name":"<name_here>","user_email":"<email_here>","message":"<message_here>"}] (using valid JSON with double quotes).
   - Tell the user to review the drafted message and click **Confirm & Send** below to transmit it.
   - NEVER emit the [DRAFT_EMAIL:...] tag unless the user actually provided all three details with the intent to send a message.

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
        const ip = getClientIp(req);
        const limit = checkRateLimit(ip);
        if (!limit.allowed) {
            return NextResponse.json(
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
                return NextResponse.json({ error: 'Request payload is too large.' }, { status: 413 });
            }
        }

        let body: unknown;
        try {
            const rawText = await req.text();
            if (Buffer.byteLength(rawText, 'utf8') > MAX_BODY_BYTES) {
                return NextResponse.json({ error: 'Request payload is too large.' }, { status: 413 });
            }
            body = JSON.parse(rawText);
        } catch {
            return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
        }

        if (!body || typeof body !== 'object' || !('messages' in body)) {
            return NextResponse.json({ error: 'Messages array is required.' }, { status: 400 });
        }

        const rawMessages = (body as { messages: unknown }).messages;
        if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
            return NextResponse.json({ error: 'Messages must be a non-empty array.' }, { status: 400 });
        }

        if (rawMessages.length > MAX_MESSAGES_RECEIVED) {
            return NextResponse.json(
                { error: `Conversation exceeds maximum length of ${MAX_MESSAGES_RECEIVED} messages.` },
                { status: 400 }
            );
        }

        const validated: ValidatedMessage[] = [];
        for (const item of rawMessages) {
            if (!item || typeof item !== 'object') {
                return NextResponse.json({ error: 'Each message must be an object.' }, { status: 400 });
            }
            const { role, content } = item as { role?: unknown; content?: unknown };
            if (role !== 'user' && role !== 'assistant') {
                return NextResponse.json({ error: 'Invalid message role.' }, { status: 400 });
            }
            if (typeof content !== 'string' || content.trim().length === 0) {
                return NextResponse.json({ error: 'Each message must contain non-empty text.' }, { status: 400 });
            }
            if (content.length > MAX_MESSAGE_CHARS) {
                return NextResponse.json(
                    { error: `Each message must be ${MAX_MESSAGE_CHARS} characters or fewer.` },
                    { status: 400 }
                );
            }
            validated.push({ role, content: content.trim() });
        }

        if (validated[validated.length - 1].role !== 'user') {
            return NextResponse.json({ error: 'The last message must come from the user.' }, { status: 400 });
        }

        // Keep only the most recent window and ensure history begins with a user turn for Gemini.
        let history = validated.slice(-MAX_HISTORY_SENT);
        while (history.length > 0 && history[0].role === 'assistant') {
            history = history.slice(1);
        }

        const totalChars = history.reduce((sum, msg) => sum + msg.content.length, 0);
        if (totalChars > MAX_TOTAL_CHARS) {
            return NextResponse.json(
                { error: 'Conversation content exceeds the maximum allowed size.' },
                { status: 400 }
            );
        }

        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) {
            console.error('Missing GEMINI_API_KEY environment variable');
            return NextResponse.json(
                { error: 'AI chat service is currently unavailable. Please use the contact form instead.' },
                { status: 503 }
            );
        }

        const contents = history.map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.content }],
        }));

        let response: Response;
        try {
            response = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents,
                        systemInstruction: {
                            parts: [{ text: SYSTEM_INSTRUCTION }],
                        },
                        generationConfig: {
                            temperature: 0.7,
                            maxOutputTokens: 800,
                        },
                    }),
                    signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
                }
            );
        } catch (fetchError: unknown) {
            const isTimeout =
                fetchError instanceof Error &&
                (fetchError.name === 'TimeoutError' || fetchError.name === 'AbortError');
            console.error('Gemini API request failed:', fetchError);
            if (isTimeout) {
                return NextResponse.json(
                    { error: 'AI response timed out. Please try again.' },
                    { status: 504 }
                );
            }
            return NextResponse.json(
                { error: 'Unable to reach AI service. Please try again shortly.' },
                { status: 502 }
            );
        }

        if (!response.ok) {
            const errData = await response.json().catch(() => ({}));
            console.error('Gemini API Error:', response.status, errData);
            return NextResponse.json(
                { error: 'AI service failed to generate a response. Please try again.' },
                { status: response.status === 429 ? 429 : 502 }
            );
        }

        const data = await response.json();
        const aiResponseText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

        return NextResponse.json({ response: aiResponseText });
    } catch (error: unknown) {
        console.error('Chat API Handler Error:', error);
        return NextResponse.json(
            { error: 'An unexpected error occurred. Please try again.' },
            { status: 500 }
        );
    }
}
