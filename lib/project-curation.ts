import { sanitizeHttpUrl } from './utils';

export interface CuratedProjectMeta {
    title: string;
    description: string;
    tech?: string[];
    featured?: boolean;
    featuredRank?: number;
}

export interface RawGitHubRepo {
    name: string;
    description: string | null;
    language: string | null;
    homepage: string | null;
    fork?: boolean;
    archived?: boolean;
    updated_at?: string;
}

export type CuratedRepo<T extends RawGitHubRepo> = Omit<T, 'description'> & {
    displayTitle: string;
    description: string;
    tech: string[];
    featured: boolean;
    featuredRank: number | null;
};

export const EXCLUDED_REPOS = new Set(['chamikashashipriya99']);

export const CURATED_PROJECTS: Record<string, CuratedProjectMeta> = {
    'my-portfolio-using-next.js': {
        title: 'Developer Portfolio (Next.js)',
        description:
            'Personal full-stack portfolio built with Next.js, TypeScript, Tailwind CSS, Framer Motion, and Three.js with live GitHub integration and an AI assistant.',
        tech: ['Next.js', 'TypeScript', 'Tailwind CSS', 'Three.js'],
        featured: true,
        featuredRank: 1,
    },
    'pawtracker_oniline-pet-care-management-system': {
        title: 'PawTracker — Online Pet Care Management',
        description:
            'Full-stack MERN pet care management platform covering appointments, pet records, service listings, and user dashboards.',
        tech: ['MongoDB', 'Express.js', 'React', 'Node.js'],
        featured: true,
        featuredRank: 2,
    },
    'yamaha-mt15-service-recoard-holding-website': {
        title: 'Yamaha MT-15 Service Record Tracker',
        description:
            'Web application for logging motorcycle maintenance history, service intervals, and upkeep records for a Yamaha MT-15.',
        tech: ['Next.js', 'TypeScript', 'Tailwind CSS'],
        featured: true,
        featuredRank: 3,
    },
    'doregister-pluging-for-wordpress-': {
        title: 'DoRegister — WordPress Registration Plugin',
        description:
            'Custom WordPress plugin built with PHP and MySQL for managing user and event registrations with structured admin controls.',
        tech: ['PHP', 'WordPress', 'MySQL'],
        featured: true,
        featuredRank: 4,
    },
    personalfinancetracker: {
        title: 'Personal Finance Tracker (Android)',
        description:
            'Native Android application in Kotlin for tracking daily income, expenses, budgets, and spending summaries.',
        tech: ['Kotlin', 'Android'],
        featured: true,
        featuredRank: 5,
    },
    'it3030-paf-2026-smart-campus-group76': {
        title: 'Smart Campus Management Platform',
        description:
            'Collaborative university full-stack web platform supporting smart campus workflows, resource management, and student services.',
        tech: ['JavaScript', 'React', 'Node.js'],
        featured: true,
        featuredRank: 6,
    },
    'iot-assignment-graeenpulse': {
        title: 'GreenPulse — IoT Plant Monitor',
        description:
            'IoT smart plant monitoring project built in C++ to read environmental sensors and automate plant-care feedback.',
        tech: ['C++', 'IoT'],
    },
    'it23257054-test-automation-itpm': {
        title: 'Automated Web Testing Suite (ITPM)',
        description:
            'End-to-end automated QA testing suite written in Python to validate web application flows and regressions.',
        tech: ['Python', 'Selenium'],
    },
    'notes-app': {
        title: 'Notes App (Android)',
        description:
            'Native Kotlin Android application for creating, editing, and organizing personal notes.',
        tech: ['Kotlin', 'Android'],
    },
    sweetslice: {
        title: 'SweetSlice — Bakery App (Android)',
        description:
            'Native Kotlin Android mobile app showcasing bakery products and customer ordering screens.',
        tech: ['Kotlin', 'Android'],
    },
};

const TYPO_REPLACEMENTS: Array<[RegExp, string]> = [
    [/\brecoard\b/gi, 'Record'],
    [/\boniline\b/gi, 'Online'],
    [/\bgraeenpulse\b/gi, 'GreenPulse'],
    [/\bpluging\b/gi, 'Plugin'],
    [/\bassignmemnt\b/gi, 'Assignment'],
    [/\bportfoloi\b/gi, 'Portfolio'],
];

export function isExcludedRepo(repo: { name: string; fork?: boolean; archived?: boolean }): boolean {
    return Boolean(repo.fork || repo.archived || EXCLUDED_REPOS.has(repo.name.toLowerCase()));
}

export function formatRepoTitle(repoName: string): string {
    const curated = CURATED_PROJECTS[repoName.toLowerCase()];
    if (curated) return curated.title;

    let cleaned = repoName
        .replace(/[-_]+/g, ' ')
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/\s+/g, ' ')
        .trim();

    for (const [pattern, replacement] of TYPO_REPLACEMENTS) {
        cleaned = cleaned.replace(pattern, replacement);
    }

    return cleaned || repoName;
}

export function getCuratedDescription(
    repoName: string,
    githubDescription: string | null | undefined,
    language: string | null | undefined
): string {
    const curated = CURATED_PROJECTS[repoName.toLowerCase()];
    if (curated?.description) return curated.description;

    const trimmed = githubDescription?.trim();
    if (trimmed) return trimmed;

    return `${language || 'Web'} project repository on GitHub.`;
}

export function getCuratedTech(repoName: string, language: string | null | undefined): string[] {
    const curated = CURATED_PROJECTS[repoName.toLowerCase()];
    if (curated?.tech && curated.tech.length > 0) return curated.tech;
    return [language || 'Web'];
}

export function isBoilerplateReadme(readme: string): boolean {
    if (!readme) return false;
    const isCreateNextApp =
        /this is a \[next\.js\]/i.test(readme) &&
        (/bootstrapped with/i.test(readme) ||
            /you can start editing the page by modifying/i.test(readme));
    const isCreateReactApp = /getting started with create react app/i.test(readme);
    return isCreateNextApp || isCreateReactApp;
}

export function buildFallbackOverviewMarkdown(project: {
    name: string;
    description: string;
    tech: string[];
    github: string;
    live: string;
    isStarterTemplate?: boolean;
}): string {
    const lines = [
        `# ${project.name}`,
        '',
        project.description,
        '',
        '## Technologies',
        '',
        ...project.tech.map((item) => `- ${item}`),
        '',
        '## Repository Notes',
        '',
        project.isStarterTemplate
            ? 'This repository currently still uses the default framework starter template README on GitHub, so this concise overview is shown instead.'
            : 'No custom README.md has been published in this repository yet.',
        '',
        '## Links',
        '',
        `- [View source on GitHub](${project.github})`,
    ];

    if (project.live && project.live !== project.github) {
        lines.push(`- [Open live deployment](${project.live})`);
    }

    return lines.join('\n');
}

export function curateRepositories<T extends RawGitHubRepo>(
    repos: T[],
    options?: { featuredOnly?: boolean; limit?: number }
): CuratedRepo<T>[] {
    const enriched = repos
        .filter((repo) => !isExcludedRepo(repo))
        .map((repo, originalIndex) => {
            const meta = CURATED_PROJECTS[repo.name.toLowerCase()];
            const safeHomepage = sanitizeHttpUrl(repo.homepage);
            const hasLive = Boolean(safeHomepage);
            const hasRealDescription = Boolean(meta?.description || repo.description?.trim());
            const updatedAtMs = repo.updated_at ? Date.parse(repo.updated_at) : 0;

            return {
                originalIndex,
                hasLive,
                hasRealDescription,
                updatedAtMs: Number.isNaN(updatedAtMs) ? 0 : updatedAtMs,
                item: {
                    ...repo,
                    homepage: safeHomepage,
                    displayTitle: formatRepoTitle(repo.name),
                    description: getCuratedDescription(repo.name, repo.description, repo.language),
                    tech: getCuratedTech(repo.name, repo.language),
                    featured: Boolean(meta?.featured),
                    featuredRank: meta?.featuredRank ?? null,
                } as CuratedRepo<T>,
            };
        });

    enriched.sort((a, b) => {
        if (a.item.featured !== b.item.featured) {
            return a.item.featured ? -1 : 1;
        }
        if (a.item.featured && b.item.featured) {
            const rankDiff = (a.item.featuredRank ?? 999) - (b.item.featuredRank ?? 999);
            if (rankDiff !== 0) return rankDiff;
        }
        if (a.hasLive !== b.hasLive) {
            return a.hasLive ? -1 : 1;
        }
        if (a.hasRealDescription !== b.hasRealDescription) {
            return a.hasRealDescription ? -1 : 1;
        }
        if (a.updatedAtMs !== b.updatedAtMs) {
            return b.updatedAtMs - a.updatedAtMs;
        }
        return a.originalIndex - b.originalIndex;
    });

    let items = enriched.map((entry) => entry.item);

    if (options?.featuredOnly) {
        const featuredItems = items.filter((item) => item.featured);
        if (featuredItems.length > 0) {
            items = featuredItems;
        }
    }

    if (typeof options?.limit === 'number') {
        items = items.slice(0, options.limit);
    }

    return items;
}
