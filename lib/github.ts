import { cache } from 'react';
import { getProjectThumbnail } from './project-thumbnail';
import { stripMarkdownAndHtml } from './markdown';
import { sanitizeHttpUrl } from './utils';
import {
    buildFallbackOverviewMarkdown,
    curateRepositories,
    formatRepoTitle,
    getCuratedDescription,
    getCuratedTech,
    isBoilerplateReadme,
} from './project-curation';

export const GITHUB_OWNER = 'ChamikaShashipriya99';

export interface ProjectDetails {
    slug: string;
    name: string;
    description: string;
    readme: string;
    stars: number;
    watchers: number;
    forks: number;
    openIssues: number;
    updatedAt: string | null;
    license: string | null;
    readmeStatus: 'custom' | 'starter' | 'missing';
    tech: string[];
    github: string;
    live: string;
    image: string;
    defaultBranch: string;
}

interface GitHubRepo {
    name: string;
    description: string | null;
    stargazers_count: number;
    watchers_count: number;
    forks_count?: number;
    open_issues_count?: number;
    updated_at?: string;
    license?: { spdx_id?: string | null } | null;
    language: string | null;
    html_url: string;
    homepage: string | null;
    default_branch: string;
    fork?: boolean;
    archived?: boolean;
}

const SLUG_PATTERN = /^[A-Za-z0-9._-]{1,100}$/;

export function isValidRepoSlug(slug: string): boolean {
    return SLUG_PATTERN.test(slug);
}

function githubHeaders(): HeadersInit {
    return {
        Accept: 'application/vnd.github+json',
        ...(process.env.GITHUB_PAT ? { Authorization: `Bearer ${process.env.GITHUB_PAT}` } : {}),
    };
}

export async function fetchRepoReadme(slug: string, defaultBranch?: string): Promise<string> {
    if (!isValidRepoSlug(slug)) return '';
    const branches = Array.from(
        new Set([defaultBranch, 'main', 'master'].filter((b): b is string => Boolean(b)))
    );

    for (const branch of branches) {
        try {
            const res = await fetch(
                `https://raw.githubusercontent.com/${GITHUB_OWNER}/${encodeURIComponent(slug)}/${encodeURIComponent(branch)}/README.md`,
                {
                    next: { revalidate: 3600 },
                    signal: AbortSignal.timeout(5000),
                }
            );
            if (res.ok) {
                return await res.text();
            }
        } catch {
            // Try the next candidate branch.
        }
    }

    return '';
}

function normalizeLicense(license: GitHubRepo['license']): string | null {
    const spdx = license?.spdx_id?.trim();
    if (!spdx || spdx.toUpperCase() === 'NOASSERTION') return null;
    return spdx;
}

export const getProjectData = cache(async (slug: string): Promise<ProjectDetails | null> => {
    if (!isValidRepoSlug(slug)) return null;

    try {
        const repoRes = await fetch(
            `https://api.github.com/repos/${GITHUB_OWNER}/${encodeURIComponent(slug)}`,
            {
                headers: githubHeaders(),
                next: { revalidate: 3600 },
                signal: AbortSignal.timeout(6000),
            }
        );

        if (!repoRes.ok) return null;

        const repoData: GitHubRepo = await repoRes.json();
        const canonicalBranch = repoData.default_branch || 'main';
        const displayTitle = formatRepoTitle(repoData.name);
        const description = getCuratedDescription(
            repoData.name,
            repoData.description,
            repoData.language
        );
        const tech = getCuratedTech(repoData.name, repoData.language);
        const live = sanitizeHttpUrl(repoData.homepage) ?? repoData.html_url;

        const [rawReadme, image] = await Promise.all([
            fetchRepoReadme(repoData.name, canonicalBranch),
            getProjectThumbnail(repoData.name, canonicalBranch),
        ]);

        let readmeStatus: 'custom' | 'starter' | 'missing' = 'custom';
        let readme = rawReadme;

        if (!rawReadme.trim()) {
            readmeStatus = 'missing';
            readme = buildFallbackOverviewMarkdown({
                name: displayTitle,
                description,
                tech,
                github: repoData.html_url,
                live,
            });
        } else if (isBoilerplateReadme(rawReadme)) {
            readmeStatus = 'starter';
            readme = buildFallbackOverviewMarkdown({
                name: displayTitle,
                description,
                tech,
                github: repoData.html_url,
                live,
                isStarterTemplate: true,
            });
        }

        return {
            slug: repoData.name,
            name: displayTitle,
            description,
            readme,
            stars: repoData.stargazers_count,
            watchers: repoData.watchers_count,
            forks: repoData.forks_count ?? 0,
            openIssues: repoData.open_issues_count ?? 0,
            updatedAt: repoData.updated_at ?? null,
            license: normalizeLicense(repoData.license),
            readmeStatus,
            tech,
            github: repoData.html_url,
            live,
            image,
            defaultBranch: canonicalBranch,
        };
    } catch (error) {
        console.error('Error fetching project:', error);
        return null;
    }
});

export async function getRelatedProjects(excludeSlug: string): Promise<ProjectDetails[]> {
    try {
        const response = await fetch(
            `https://api.github.com/users/${GITHUB_OWNER}/repos?sort=updated&per_page=100`,
            {
                headers: githubHeaders(),
                next: { revalidate: 3600 },
                signal: AbortSignal.timeout(6000),
            }
        );
        if (!response.ok) return [];

        const data: GitHubRepo[] = await response.json();
        if (!Array.isArray(data)) return [];

        const candidates = curateRepositories(
            data.filter((repo) => repo.name.toLowerCase() !== excludeSlug.toLowerCase()),
            { limit: 3 }
        );

        const enhancedProjects = await Promise.all(
            candidates.map(async (repo): Promise<ProjectDetails> => {
                const canonicalBranch = repo.default_branch || 'main';
                const [thumbnailUrl, fullReadme] = await Promise.all([
                    getProjectThumbnail(repo.name, canonicalBranch),
                    fetchRepoReadme(repo.name, canonicalBranch),
                ]);

                let readmeStatus: 'custom' | 'starter' | 'missing' = 'missing';
                let snippet = repo.description;

                if (fullReadme.trim()) {
                    if (isBoilerplateReadme(fullReadme)) {
                        readmeStatus = 'starter';
                    } else {
                        readmeStatus = 'custom';
                        const cleaned = stripMarkdownAndHtml(fullReadme, 160);
                        if (cleaned) {
                            snippet = cleaned;
                        }
                    }
                }

                return {
                    slug: repo.name,
                    name: repo.displayTitle,
                    description: snippet,
                    readme: '',
                    stars: repo.stargazers_count,
                    watchers: repo.watchers_count,
                    forks: repo.forks_count ?? 0,
                    openIssues: repo.open_issues_count ?? 0,
                    updatedAt: repo.updated_at ?? null,
                    license: normalizeLicense(repo.license),
                    readmeStatus,
                    tech: repo.tech,
                    github: repo.html_url,
                    live: sanitizeHttpUrl(repo.homepage) ?? repo.html_url,
                    image: thumbnailUrl,
                    defaultBranch: canonicalBranch,
                };
            })
        );

        return enhancedProjects;
    } catch {
        return [];
    }
}
