'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence, useInView } from 'framer-motion';
import { FaGithub, FaExternalLinkAlt } from 'react-icons/fa';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { sanitizeHttpUrl } from '@/lib/utils';
const ProjectInspectorModal = dynamic(() => import('./ProjectInspectorModal'), { ssr: false });

interface Project {
    slug: string;
    title: string;
    description: string;
    tech: string[];
    featured: boolean;
    link: string;
    github: string;
    image: string;
}

const ProjectSkeleton = () => (
    <div className="h-full flex flex-col rounded-2xl border border-white/10 bg-neutral-950/70 p-4 sm:p-5 animate-pulse">
        <div className="aspect-video mb-5 rounded-xl bg-white/5 border border-white/5" />
        <div className="h-6 w-2/3 bg-white/10 rounded-lg mb-3" />
        <div className="space-y-2 mb-5">
            <div className="h-4 w-full bg-white/5 rounded-lg" />
            <div className="h-4 w-5/6 bg-white/5 rounded-lg" />
        </div>
        <div className="flex gap-2 mb-6">
            <div className="h-6 w-12 bg-blue-500/5 rounded border border-white/5" />
            <div className="h-6 w-16 bg-blue-500/5 rounded border border-white/5" />
        </div>
        <div className="mt-auto pt-4 border-t border-white/10 space-y-3">
            <div className="h-4 w-24 bg-white/5 rounded-lg" />
            <div className="h-11 w-full bg-white/5 rounded-xl" />
        </div>
    </div>
);

export default function Projects() {
    const sectionRef = useRef<HTMLElement>(null);
    const near = useInView(sectionRef, { once: true, margin: '600px' });
    const [projects, setProjects] = useState<Project[]>([]);
    const [loading, setLoading] = useState(true);
    const [viewMode, setViewMode] = useState<'featured' | 'all'>('featured');
    const [displayCount, setDisplayCount] = useState(12);
    const [selectedLanguage, setSelectedLanguage] = useState('All');
    const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

    useEffect(() => {
        if (!near) return;
        const fetchRepos = async () => {
            try {
                const response = await fetch('/api/github-projects');
                if (!response.ok) throw new Error('Projects unavailable');
                const data = await response.json();
                const projectData: Project[] = data.projects.map(
                    (repo: {
                        name: string;
                        displayTitle?: string;
                        description: string | null;
                        language: string | null;
                        tech?: string[];
                        featured?: boolean;
                        homepage: string | null;
                        html_url: string;
                        image: string;
                    }) => ({
                        slug: repo.name,
                        title: repo.displayTitle || repo.name.replace(/[-_]/g, ' '),
                        description:
                            repo.description || `${repo.language || 'Web'} project repository on GitHub.`,
                        tech:
                            Array.isArray(repo.tech) && repo.tech.length > 0
                                ? repo.tech
                                : [repo.language || 'Web'],
                        featured: Boolean(repo.featured),
                        link: sanitizeHttpUrl(repo.homepage) ?? repo.html_url,
                        github: repo.html_url,
                        image: repo.image,
                    })
                );

                setProjects(projectData);
                if (!projectData.some((p) => p.featured)) {
                    setViewMode('all');
                }
            } catch (error) {
                console.error('Failed to fetch repositories:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchRepos();
    }, [near]);

    const featuredProjects = React.useMemo(
        () => projects.filter((p) => p.featured),
        [projects]
    );

    const activePool = viewMode === 'featured' && featuredProjects.length > 0
        ? featuredProjects
        : projects;

    const { languages, counts } = React.useMemo(() => {
        if (activePool.length === 0) return { languages: ['All'], counts: { All: 0 } as Record<string, number> };
        const langCounts: Record<string, number> = { All: activePool.length };
        activePool.forEach((p) => {
            p.tech.forEach((t) => {
                langCounts[t] = (langCounts[t] || 0) + 1;
            });
        });

        const sorted = Object.keys(langCounts)
            .filter((lang) => lang !== 'All')
            .sort((a, b) => langCounts[b] - langCounts[a]);

        return {
            languages: ['All', ...sorted],
            counts: langCounts,
        };
    }, [activePool]);

    useEffect(() => {
        const handleFilterEvent = (e: Event) => {
            const customEvent = e as CustomEvent<{ tech: string }>;
            const tech = customEvent.detail?.tech;
            if (!tech) return;

            setViewMode('all');
            const allTech = Array.from(new Set(projects.flatMap((p) => p.tech)));
            const matchedTech = allTech.find(
                (lang) => lang.toLowerCase() === tech.toLowerCase()
            );

            setSelectedLanguage(matchedTech || 'All');
            setDisplayCount(12);

            const projectsSection = document.getElementById('projects');
            if (projectsSection) {
                projectsSection.scrollIntoView({ behavior: 'smooth' });
            }
        };

        window.addEventListener('filter-projects', handleFilterEvent);
        return () => window.removeEventListener('filter-projects', handleFilterEvent);
    }, [projects]);

    const filteredProjects = selectedLanguage === 'All'
        ? activePool
        : activePool.filter((p) => p.tech.includes(selectedLanguage));

    const visibleProjects = filteredProjects.slice(0, displayCount);
    const hasMore = filteredProjects.length > displayCount;

    const noun = viewMode === 'featured' ? 'Featured Projects' : 'Repositories';
    const countLabel = loading
        ? 'Loading GitHub repositories...'
        : selectedLanguage === 'All'
            ? `Showing ${visibleProjects.length} of ${activePool.length} ${noun}`
            : `Showing ${visibleProjects.length} of ${filteredProjects.length} ${noun} (${selectedLanguage})`;

    return (
        <section ref={sectionRef} id="projects" aria-labelledby="projects-title" className="py-12 sm:py-16 5xl:py-20 relative overflow-hidden">
            <span aria-hidden="true" className="pointer-events-none select-none absolute bottom-8 right-6 font-black text-white opacity-[0.03] text-[8rem] sm:text-[10rem] md:text-[14rem] lg:text-[18rem] leading-none tracking-tighter">04</span>
            <div className="container mx-auto px-6 relative">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-6">
                    <div className="space-y-3">
                        <p className="font-mono text-xs uppercase tracking-[0.25em] text-blue-400">Selected work</p>
                        <h2 id="projects-title" className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tighter uppercase leading-tight">
                            My <span className="text-blue-500">Projects</span>
                        </h2>
                        <div className="h-1 w-24 bg-blue-600 rounded-full" />
                        <p className="text-gray-400 font-mono text-xs uppercase tracking-[0.2em]">
                            {countLabel}
                        </p>
                    </div>

                    {!loading && featuredProjects.length > 0 && (
                        <div
                            role="tablist"
                            aria-label="Project collection view"
                            className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-neutral-950/70 p-1 shrink-0"
                        >
                            {(
                                [
                                    { id: 'featured', label: 'Featured', count: featuredProjects.length },
                                    { id: 'all', label: 'All Repositories', count: projects.length },
                                ] as const
                            ).map((tab) => {
                                const isActive = viewMode === tab.id;
                                return (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        role="tab"
                                        aria-selected={isActive}
                                        onClick={() => {
                                            setViewMode(tab.id);
                                            setSelectedLanguage('All');
                                            setDisplayCount(12);
                                        }}
                                        className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
                                            isActive
                                                ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                                                : 'text-gray-400 hover:text-white'
                                        }`}
                                    >
                                        <span>{tab.label}</span>
                                        <span
                                            className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] ${
                                                isActive ? 'bg-white/20 text-white' : 'bg-white/10 text-gray-300'
                                            }`}
                                        >
                                            {tab.count}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* ── Language Filter Tabs ── */}
                {!loading && languages.length > 1 && (
                    <div className="flex items-center gap-2.5 overflow-x-auto pb-4 mb-10 select-none -mx-6 px-6 md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                        {languages.map((lang) => {
                            const isActive = selectedLanguage === lang;
                            return (
                                <button
                                    key={lang}
                                    type="button"
                                    onClick={() => {
                                        setSelectedLanguage(lang);
                                        setDisplayCount(12);
                                    }}
                                    className={`relative px-4 py-2 rounded-full text-xs font-semibold tracking-wider uppercase transition-all duration-300 flex items-center gap-2 shrink-0 border cursor-pointer ${
                                        isActive
                                            ? 'text-white border-blue-500/40 shadow-lg shadow-blue-500/10'
                                            : 'text-gray-300 border-white/10 bg-neutral-950/60 hover:text-white hover:border-white/20'
                                    }`}
                                >
                                    {isActive && (
                                        <motion.div
                                            layoutId="activeProjectFilter"
                                            className="absolute inset-0 bg-blue-600 rounded-full -z-10"
                                            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                                        />
                                    )}
                                    <span>{lang}</span>
                                    <span className={`text-[11px] font-mono rounded-full px-1.5 py-0.5 ${
                                        isActive ? 'bg-white/20 text-white' : 'bg-white/10 text-gray-300'
                                    }`}>
                                        {counts[lang]}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                )}

                <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 5xl:grid-cols-5 2k:grid-cols-6 gap-6">
                    <AnimatePresence>
                        {loading ? (
                            Array.from({ length: 6 }).map((_, i) => (
                                <motion.div
                                    key={`skeleton-${i}`}
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    transition={{ duration: 0.35, delay: i * 0.05 }}
                                >
                                    <ProjectSkeleton />
                                </motion.div>
                            ))
                        ) : (
                            visibleProjects.map((project) => (
                                <motion.div
                                    key={project.slug}
                                    layout
                                    initial={{ opacity: 0, scale: 0.96 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.96 }}
                                    transition={{ duration: 0.3 }}
                                >
                                    <article className="h-full flex flex-col rounded-2xl border border-white/10 bg-neutral-950/70 hover:border-blue-500/35 transition-colors p-4 sm:p-5 group">
                                        <Link
                                            href={`/project/${encodeURIComponent(project.slug)}`}
                                            aria-label={`View ${project.title}`}
                                            className="block aspect-video mb-5 rounded-xl overflow-hidden bg-neutral-900 border border-white/10 relative focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-400"
                                        >
                                            <Image
                                                unoptimized={/^https?:/.test(project.image)}
                                                src={project.image}
                                                fill
                                                sizes="(max-width: 639px) calc(100vw - 80px), (max-width: 1023px) 45vw, 30vw"
                                                alt={project.title}
                                                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                                onError={(e) => {
                                                    const image = e.currentTarget;
                                                    if (image.dataset.fallback) return;
                                                    image.dataset.fallback = 'true';
                                                    image.removeAttribute('srcset');
                                                    image.src = '/project-placeholder.svg';
                                                }}
                                            />
                                            {project.featured && (
                                                <span className="absolute top-3 left-3 rounded-full border border-blue-400/35 bg-black/80 px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-blue-300 backdrop-blur-md">
                                                    Featured
                                                </span>
                                            )}
                                        </Link>

                                        <h3 className="text-lg font-bold text-white mb-2 leading-snug">
                                            <Link
                                                href={`/project/${encodeURIComponent(project.slug)}`}
                                                className="hover:text-blue-300 transition-colors focus-visible:outline focus-visible:outline-blue-400 rounded"
                                            >
                                                {project.title}
                                            </Link>
                                        </h3>
                                        <p className="text-gray-400 text-sm leading-relaxed mb-5 flex-grow line-clamp-3">{project.description}</p>

                                        <div className="flex flex-wrap gap-2 mb-5">
                                            {project.tech.map(t => (
                                                <span key={t} className="text-[11px] font-mono text-blue-300 px-2.5 py-1 rounded-md bg-blue-500/10 border border-blue-500/20">
                                                    {t}
                                                </span>
                                            ))}
                                        </div>

                                        <div className="flex flex-col gap-3.5 pt-4 border-t border-white/10">
                                            <div className="flex items-center gap-4">
                                                <a href={project.github} target="_blank" rel="noopener noreferrer" className="text-gray-300 hover:text-white transition-colors flex items-center gap-1.5 text-xs font-medium">
                                                    <FaGithub aria-hidden="true" /> Source
                                                </a>
                                                {project.link !== project.github && (
                                                    <a href={project.link} target="_blank" rel="noopener noreferrer" className="text-gray-300 hover:text-white transition-colors flex items-center gap-1.5 text-xs font-medium">
                                                        <FaExternalLinkAlt aria-hidden="true" /> Live Demo
                                                    </a>
                                                )}
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setSelectedSlug(project.slug)}
                                                className="w-full py-2.5 px-3 bg-blue-600/10 border border-blue-500/25 text-blue-300 rounded-xl text-xs font-semibold uppercase tracking-wider text-center hover:bg-blue-600 hover:text-white transition-colors cursor-pointer"
                                            >
                                                Quick Preview
                                            </button>
                                        </div>
                                    </article>
                                </motion.div>
                            ))
                        )}
                    </AnimatePresence>
                </div>

                {!loading && hasMore && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        whileInView={{ opacity: 1 }}
                        className="mt-12 text-center"
                    >
                        <button
                            type="button"
                            onClick={() => setDisplayCount(filteredProjects.length)}
                            className="px-8 py-3.5 rounded-xl border border-white/15 bg-neutral-950/70 text-white font-semibold uppercase tracking-widest text-xs hover:bg-white hover:text-black transition-colors cursor-pointer"
                        >
                            Load {filteredProjects.length - displayCount} More Projects ↓
                        </button>
                    </motion.div>
                )}
            </div>

            <AnimatePresence>
                {selectedSlug && (
                    <ProjectInspectorModal
                        slug={selectedSlug}
                        onClose={() => setSelectedSlug(null)}
                    />
                )}
            </AnimatePresence>
        </section>
    );
}
