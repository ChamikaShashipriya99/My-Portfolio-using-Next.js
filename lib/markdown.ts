export interface MarkdownHeading {
    id: string;
    text: string;
    level: number;
}

export function stripInlineMarkdown(text: string): string {
    return text
        .replace(/<[^>]+>/g, '')
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/`([^`]*)`/g, '$1')
        .replace(/(\*\*|__|~~|\*|_)/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

export function slugifyHeading(text: string): string {
    return (
        stripInlineMarkdown(text)
            .toLowerCase()
            .replace(/[^\w\s-]/g, '')
            .trim()
            .replace(/\s+/g, '-') || 'section'
    );
}

export function createHeadingIdAllocator(): (text: string) => string {
    const seenIds = new Set<string>();

    return (text: string) => {
        const base = slugifyHeading(text);
        let id = base;
        let counter = 1;

        while (seenIds.has(id)) {
            id = `${base}-${counter}`;
            counter++;
        }

        seenIds.add(id);
        return id;
    };
}

export function extractMarkdownHeadings(markdown: string): MarkdownHeading[] {
    if (!markdown) return [];

    const lines = markdown.split(/\r?\n/);
    const headings: MarkdownHeading[] = [];
    const nextId = createHeadingIdAllocator();

    let fenceChar: '`' | '~' | null = null;
    let fenceLength = 0;

    for (const line of lines) {
        if (fenceChar === null) {
            const openMatch = line.match(/^\s{0,3}(`{3,}|~{3,})/);
            if (openMatch) {
                fenceChar = openMatch[1][0] as '`' | '~';
                fenceLength = openMatch[1].length;
                continue;
            }
        } else {
            const closePattern = new RegExp(`^\\s{0,3}${fenceChar}{${fenceLength},}\\s*$`);
            if (closePattern.test(line)) {
                fenceChar = null;
                fenceLength = 0;
            }
            continue;
        }

        const headingMatch = line.match(/^(#{1,3})\s+(.+?)\s*#*\s*$/);
        if (!headingMatch) continue;

        const rawText = headingMatch[2].trim();
        const text = stripInlineMarkdown(rawText);
        if (!text) continue;

        headings.push({
            level: headingMatch[1].length,
            text,
            id: nextId(rawText),
        });
    }

    return headings;
}

export function stripMarkdownAndHtml(markdown: string, maxLength = 160): string {
    if (!markdown) return '';

    const cleaned = markdown
        // Remove fenced code blocks (backtick or tilde)
        .replace(/^\s{0,3}(`{3,}|~{3,})[\s\S]*?^\s{0,3}\1\s*$/gm, ' ')
        // Remove HTML comments
        .replace(/<!--[\s\S]*?-->/g, ' ')
        // Remove multiline and inline HTML tags
        .replace(/<[^>]*>/g, ' ')
        // Remove Markdown heading markers
        .replace(/^#{1,6}\s+/gm, '')
        // Remove Markdown images
        .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
        // Replace Markdown links with their visible label
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        // Remove blockquote markers
        .replace(/^\s*>\s?/gm, '')
        // Remove inline formatting characters
        .replace(/(\*\*|__|~~|`|[*_])/g, '')
        // Decode common HTML entities
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'")
        .replace(/&nbsp;/gi, ' ')
        // Collapse whitespace
        .replace(/\s+/g, ' ')
        .trim();

    if (!cleaned) return '';
    return cleaned.length > maxLength ? `${cleaned.slice(0, maxLength).trimEnd()}...` : cleaned;
}
