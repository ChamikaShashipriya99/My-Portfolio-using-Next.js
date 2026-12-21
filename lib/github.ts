import { cache } from 'react';
import { getProjectThumbnail } from './project-thumbnail';

export const GITHUB_OWNER = 'ChamikaShashipriya99';

export interface ProjectDetails {
    slug: string;
    name: string;
    description: string;
    readme: string;
    stars: number;
    watchers: number;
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
    language: string | null;
    html_url: string;
    homepage: string | null;
    default_branch: string;
    fork?: boolean;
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

        const [readmeText, image] = await Promise.all([
            fetchRepoReadme(repoData.name, canonicalBranch),
            getProjectThumbnail(repoData.name, canonicalBranch),
        ]);

        return {
            slug: repoData.name,
            name: repoData.name.replace(/-/g, ' '),
            description: repoData.description || 'No description available.',
            readme: readmeText,
            stars: repoData.stargazers_count,
            watchers: repoData.watchers_count,
            tech: repoData.language ? [repoData.language] : ['Web'],
            github: repoData.html_url,
            live: repoData.homepage || repoData.html_url,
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
            `https://api.github.com/users/${GITHUB_OWNER}/repos?sort=updated&per_page=10`,
            {
                headers: githubHeaders(),
                next: { revalidate: 3600 },
                signal: AbortSignal.timeout(6000),
            }
        );
        if (!response.ok) return [];

        const data: GitHubRepo[] = await response.json();
        if (!Array.isArray(data)) return [];

        const filteredRepos = data
            .filter((repo) => repo.name.toLowerCase() !== excludeSlug.toLowerCase() && !repo.fork)
            .slice(0, 3);

        const enhancedProjects = await Promise.all(
            filteredRepos.map(async (repo): Promise<ProjectDetails> => {
                const canonicalBranch = repo.default_branch || 'main';
                const [thumbnailUrl, fullReadme] = await Promise.all([
                    getProjectThumbnail(repo.name, canonicalBranch),
                    fetchRepoReadme(repo.name, canonicalBranch),
                ]);

                let readmeSnippet = repo.description || 'No description available.';
                if (fullReadme) {
                    const cleaned = fullReadme
                        .replace(/<[^>]+>/g, '')
                        .replace(/#.*?\n/g, '')
                        .replace(/!\[.*?\]\(.*?\)/g, '')
                        .replace(/\[.*?\]\(.*?\)/g, '')
                        .replace(/\s+/g, ' ')
                        .trim();
                    if (cleaned) {
                        readmeSnippet = cleaned.length > 160 ? `${cleaned.slice(0, 160)}...` : cleaned;
                    }
                }

                return {
                    slug: repo.name,
                    name: repo.name.replace(/-/g, ' '),
                    description: readmeSnippet,
                    readme: '',
                    stars: repo.stargazers_count,
                    watchers: repo.watchers_count,
                    tech: repo.language ? [repo.language] : ['Web'],
                    github: repo.html_url,
                    live: repo.homepage || repo.html_url,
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
