'use client';

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useInView } from 'framer-motion';
import GlassCard from './GlassCard';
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
    <GlassCard className="h-full flex flex-col p-4 3xl:p-8 animate-pulse">
        <div className="aspect-video mb-6 rounded-2xl bg-white/5 border border-white/5" />
        <div className="h-7 w-2/3 bg-white/10 rounded-lg mb-4" />
        <div className="space-y-2 mb-6">
            <div className="h-4 w-full bg-white/5 rounded-lg" />
            <div className="h-4 w-5/6 bg-white/5 rounded-lg" />
        </div>
        <div className="flex gap-2 mb-8">
            <div className="h-6 w-12 bg-blue-500/5 rounded border border-white/5" />
            <div className="h-6 w-16 bg-blue-500/5 rounded border border-white/5" />
        </div>
        <div className="mt-auto pt-6 border-t border-white/5 space-y-4">
            <div className="h-4 w-24 bg-white/5 rounded-lg" />
            <div className="h-12 w-full bg-white/5 rounded-xl" />
        </div>
    </GlassCard>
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
        ? 'Syncing GitHub Core...'
        : selectedLanguage === 'All'
            ? `Showing ${visibleProjects.length} of ${activePool.length} ${noun}`
            : `Showing ${visibleProjects.length} of ${filteredProjects.length} ${noun} (${selectedLanguage})`;

    return (
        <section ref={sectionRef} id="projects" className="py-12 sm:py-16 5xl:py-20 relative">
            <span aria-hidden="true" className="pointer-events-none select-none absolute bottom-8 right-6 font-black text-white opacity-[0.03] text-[8rem] sm:text-[10rem] md:text-[14rem] lg:text-[18rem] leading-none tracking-tighter">04</span>
            <div className="container mx-auto px-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-10 gap-6">
                    <div className="space-y-4">
                        <h2 className="text-3xl sm:text-5xl lg:text-6xl 3xl:text-7xl font-black text-white tracking-tighter uppercase leading-tight">
                            Project <span className="text-blue-500">Inventory</span>
                        </h2>
                        <div className="h-1.5 w-24 bg-blue-600 rounded-full" />
                        <p className="text-gray-500 font-mono text-xs md:text-sm 3xl:text-base uppercase tracking-[0.4em]">
                            {countLabel}
                        </p>
                    </div>

                    {!loading && featuredProjects.length > 0 && (
                        <div
                            role="tablist"
                            aria-label="Project collection view"
                            className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 p-1 shrink-0"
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
                                            className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                                                isActive ? 'bg-white/20 text-white' : 'bg-white/10 text-gray-400'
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
                    <div className="flex items-center gap-3 overflow-x-auto pb-6 mb-12 select-none -mx-6 px-6 md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                        {languages.map((lang) => {
                            const isActive = selectedLanguage === lang;
                            return (
                                <button
                                    key={lang}
                                    onClick={() => {
                                        setSelectedLanguage(lang);
                                        setDisplayCount(12);
                                    }}
                                    className={`relative px-5 py-2.5 rounded-full text-xs font-semibold tracking-wider uppercase transition-all duration-300 flex items-center gap-2 shrink-0 border ${
                                        isActive
                                            ? 'text-white border-blue-500/30 shadow-lg shadow-blue-500/10'
                                            : 'text-gray-400 border-white/5 bg-white/5 hover:text-white hover:border-white/10'
                                    }`}
                                >
                                    {isActive && (
                                        <motion.div
                                            layoutId="activeProjectFilter"
                                            className="absolute inset-0 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-full -z-10"
                                            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                                        />
                                    )}
                                    <span>{lang}</span>
                                    <span className={`text-[10px] font-mono rounded-full px-1.5 py-0.5 ${
                                        isActive ? 'bg-white/20 text-white' : 'bg-white/10 text-gray-400'
                                    }`}>
                                        {counts[lang]}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                )}

                <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 5xl:grid-cols-5 2k:grid-cols-6 gap-6 md:gap-8 3xl:gap-12">
                    <AnimatePresence>
                        {loading ? (
                            // Render Skeletons
                            Array.from({ length: 8 }).map((_, i) => (
                                <motion.div
                                    key={`skeleton-${i}`}
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    transition={{ duration: 0.5, delay: i * 0.1 }}
                                >
                                    <ProjectSkeleton />
                                </motion.div>
                            ))
                        ) : (
                            // Render Actual Projects
                            visibleProjects.map((project) => (
                                <motion.div
                                    key={project.slug}
                                    layout
                                    initial={{ opacity: 0, scale: 0.9 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.9 }}
                                    transition={{ duration: 0.4 }}
                                >
                                    <GlassCard className="h-full flex flex-col group p-4 3xl:p-8">
                                        <div className="aspect-video mb-6 rounded-2xl overflow-hidden bg-neutral-900 border border-white/5 relative">
                                            <Image
                                                unoptimized={/^https?:/.test(project.image)}
                                                src={project.image}
                                                fill
                                                sizes="(max-width: 639px) calc(100vw - 80px), (max-width: 1023px) 45vw, 30vw"
                                                alt={project.title}
                                                className="w-full h-full object-cover grayscale group-hover:grayscale-0 transition-all duration-500 scale-105 group-hover:scale-100"
                                                onError={(e) => {
                                                    const image = e.currentTarget;
                                                    if (image.dataset.fallback) return;
                                                    image.dataset.fallback = 'true'; image.removeAttribute('srcset');
                                                    image.src = '/project-placeholder.svg';
                                                }}
                                            />
                                            <div className="absolute inset-0 bg-blue-500/10 group-hover:bg-transparent transition-colors" />
                                            {project.featured && (
                                                <span className="absolute top-3 left-3 rounded-full border border-blue-400/30 bg-black/75 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-blue-300 backdrop-blur-md">
                                                    Featured
                                                </span>
                                            )}
                                        </div>

                                        <h3 className="text-lg md:text-xl 3xl:text-2xl font-bold text-white mb-2">{project.title}</h3>
                                        <p className="text-gray-400 text-xs md:text-sm 3xl:text-lg mb-6 flex-grow line-clamp-3 opacity-80">{project.description}</p>

                                        <div className="flex flex-wrap gap-2 mb-6">
                                            {project.tech.map(t => (
                                                <span key={t} className="text-[10px] 3xl:text-xs font-mono text-blue-400 px-2 py-1 rounded bg-blue-400/10 border border-blue-400/20">
                                                    {t}
                                                </span>
                                            ))}
                                        </div>

                                        <div className="flex flex-col gap-4 pt-4 border-t border-white/5">
                                            <div className="flex items-center gap-4">
                                                <a href={project.github} target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-white transition-colors flex items-center gap-2 text-xs md:text-sm 3xl:text-base font-medium">
                                                    <FaGithub /> Source
                                                </a>
                                                {project.link !== project.github && (
                                                    <a href={project.link} target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-white transition-colors flex items-center gap-2 text-xs md:text-sm 3xl:text-base font-medium">
                                                        <FaExternalLinkAlt /> Live
                                                    </a>
                                                )}
                                            </div>
                                            <button
                                                onClick={() => setSelectedSlug(project.slug)}
                                                className="w-full py-3 px-2 bg-blue-600/10 border border-blue-600/20 text-blue-500 rounded-xl text-[10px] sm:text-xs font-bold uppercase tracking-widest text-center hover:bg-blue-600 hover:text-white transition-all break-words cursor-pointer"
                                            >
                                                View Project Intel
                                            </button>
                                        </div>
                                    </GlassCard>
                                </motion.div>
                            ))
                        )}
                    </AnimatePresence>
                </div>

                {!loading && hasMore && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        whileInView={{ opacity: 1 }}
                        className="mt-16 md:mt-24 text-center"
                    >
                        <button
                            onClick={() => setDisplayCount(filteredProjects.length)}
                            className="px-8 py-4 md:px-12 md:py-6 glassmorphism border-white/10 text-white font-bold uppercase tracking-widest text-xs md:text-sm 3xl:text-lg hover:bg-white hover:text-black transition-all transform hover:scale-105 active:scale-95 shadow-2xl"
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
