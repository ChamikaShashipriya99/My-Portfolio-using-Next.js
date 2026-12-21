import { NextRequest, NextResponse } from 'next/server';
import { curateRepositories, type CuratedRepo } from '@/lib/project-curation';

interface Repo {
    id: number;
    name: string;
    description: string | null;
    language: string | null;
    default_branch: string;
    html_url: string;
    homepage: string | null;
    fork: boolean;
    archived: boolean;
    stargazers_count?: number;
    updated_at?: string;
}

interface Entry {
    name: string;
    type: string;
    download_url: string | null;
}

type CachedProject = CuratedRepo<Repo> & { image: string };

const CACHE_TTL_MS = 3_600_000;
let cachedCatalog: { expires: number; projects: CachedProject[] } | null = null;

async function github(path: string, signal: AbortSignal) {
    return fetch(`https://api.github.com/${path}`, {
        headers: {
            Accept: 'application/vnd.github+json',
            ...(process.env.GITHUB_PAT ? { Authorization: `Bearer ${process.env.GITHUB_PAT}` } : {}),
        },
        cache: 'no-store',
        signal,
    });
}

function selectResponseProjects(
    catalog: CachedProject[],
    featuredOnly: boolean,
    limit: number
): CachedProject[] {
    let selected = catalog;
    if (featuredOnly) {
        const featured = catalog.filter((project) => project.featured);
        if (featured.length > 0) {
            selected = featured;
        }
    }
    return selected.slice(0, limit);
}

export async function GET(request: NextRequest) {
    const requested = request.nextUrl.searchParams.get('limit');
    const limit = requested === null ? 100 : Number(requested);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        return NextResponse.json({ error: 'Invalid project limit' }, { status: 400 });
    }

    const featuredOnly = request.nextUrl.searchParams.get('featured') === 'true';

    if (cachedCatalog && cachedCatalog.expires > Date.now()) {
        return NextResponse.json(
            { projects: selectResponseProjects(cachedCatalog.projects, featuredOnly, limit) },
            {
                headers: {
                    'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
                },
            }
        );
    }

    // One deadline covers the repository list and all optional thumbnail lookups.
    const signal = AbortSignal.timeout(8000);
    try {
        const response = await github(
            'users/ChamikaShashipriya99/repos?sort=updated&direction=desc&per_page=100',
            signal
        );
        if (!response.ok) {
            return NextResponse.json({ error: 'Projects unavailable' }, { status: 503 });
        }
        const repos: Repo[] = await response.json();
        if (!Array.isArray(repos)) {
            throw new Error('Invalid repository response');
        }

        const curated = curateRepositories(repos);

        // Bound concurrency and preserve curated order.
        const projects: CachedProject[] = [];
        for (let offset = 0; offset < curated.length; offset += 6) {
            projects.push(
                ...(await Promise.all(
                    curated.slice(offset, offset + 6).map(async (repo) => {
                        let image = `https://opengraph.githubassets.com/1/ChamikaShashipriya99/${encodeURIComponent(repo.name)}`;
                        try {
                            signal.throwIfAborted();
                            const contents = await github(
                                `repos/ChamikaShashipriya99/${encodeURIComponent(repo.name)}/contents?ref=${encodeURIComponent(repo.default_branch)}`,
                                signal
                            );
                            if (contents.ok) {
                                const entries: Entry[] = await contents.json();
                                if (Array.isArray(entries)) {
                                    const thumbnail = ['thumbnail.webp', 'thumbnail.png']
                                        .map((name) =>
                                            entries.find(
                                                (entry) =>
                                                    entry.type === 'file' &&
                                                    entry.name.toLowerCase() === name &&
                                                    entry.download_url
                                            )
                                        )
                                        .find(Boolean);
                                    if (thumbnail?.download_url) {
                                        image = thumbnail.download_url;
                                    }
                                }
                            }
                        } catch {
                            /* Repository metadata and GitHub preview remain valid fallbacks. */
                        }
                        return { ...repo, image };
                    })
                ))
            );
        }

        cachedCatalog = { expires: Date.now() + CACHE_TTL_MS, projects };

        return NextResponse.json(
            { projects: selectResponseProjects(projects, featuredOnly, limit) },
            {
                headers: {
                    'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
                },
            }
        );
    } catch {
        return NextResponse.json({ error: 'Projects unavailable' }, { status: 503 });
    }
}
