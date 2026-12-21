'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { HiX, HiStar, HiEye, HiCheck, HiClipboardCopy, HiArrowRight } from 'react-icons/hi';
import { FaGithub, FaExternalLinkAlt } from 'react-icons/fa';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { createHeadingIdAllocator } from '@/lib/markdown';

interface ProjectInspectorModalProps {
    slug: string;
    onClose: () => void;
}

interface ProjectRepoDetails {
    slug: string;
    name: string;
    description: string;
    readme: string;
    stars: number;
    watchers: number;
    forks?: number;
    openIssues?: number;
    updatedAt?: string | null;
    license?: string | null;
    readmeStatus?: 'custom' | 'starter' | 'missing';
    tech: string[];
    github: string;
    live: string;
    defaultBranch?: string;
}

const clientProjectCache = new Map<string, ProjectRepoDetails>();

const getTheme = (tech: string) => {
    const t = (tech || '').toLowerCase();

    const themes: Record<string, any> = {
        yellow: { text: 'text-yellow-400', bg: 'bg-yellow-400', border: 'border-yellow-400', bgLight: 'bg-yellow-400/10', borderLight: 'border-yellow-400/20', glow: 'shadow-yellow-400/20', from: 'from-yellow-400/20' },
        blue: { text: 'text-blue-400', bg: 'bg-blue-400', border: 'border-blue-400', bgLight: 'bg-blue-400/10', borderLight: 'border-blue-400/20', glow: 'shadow-blue-400/20', from: 'from-blue-400/20' },
        green: { text: 'text-green-400', bg: 'bg-green-400', border: 'border-green-400', bgLight: 'bg-green-400/10', borderLight: 'border-green-400/20', glow: 'shadow-green-400/20', from: 'from-green-400/20' },
        orange: { text: 'text-orange-400', bg: 'bg-orange-400', border: 'border-orange-400', bgLight: 'bg-orange-400/10', borderLight: 'border-orange-400/20', glow: 'shadow-orange-400/20', from: 'from-orange-400/20' },
        red: { text: 'text-red-400', bg: 'bg-red-400', border: 'border-red-400', bgLight: 'bg-red-400/10', borderLight: 'border-red-400/20', glow: 'shadow-red-400/20', from: 'from-red-400/20' },
        cyan: { text: 'text-cyan-400', bg: 'bg-cyan-400', border: 'border-cyan-400', bgLight: 'bg-cyan-400/10', borderLight: 'border-cyan-400/20', glow: 'shadow-cyan-400/20', from: 'from-cyan-400/20' },
        emerald: { text: 'text-emerald-400', bg: 'bg-emerald-400', border: 'border-emerald-400', bgLight: 'bg-emerald-400/10', borderLight: 'border-emerald-400/20', glow: 'shadow-emerald-400/20', from: 'from-emerald-400/20' },
        purple: { text: 'text-purple-400', bg: 'bg-purple-400', border: 'border-purple-400', bgLight: 'bg-purple-400/10', borderLight: 'border-purple-400/20', glow: 'shadow-purple-400/20', from: 'from-purple-400/20' },
    };

    if (['javascript', 'js'].includes(t)) return themes.yellow;
    if (['typescript', 'ts', 'next.js'].includes(t)) return themes.blue;
    if (['python'].includes(t)) return themes.green;
    if (['java', 'kotlin'].includes(t)) return themes.orange;
    if (['rust', 'ruby', 'html'].includes(t)) return themes.red;
    if (['css', 'react', 'web'].includes(t)) return themes.cyan;
    if (['vue', 'nuxt', 'mongodb'].includes(t)) return themes.emerald;
    if (['c++', 'c', 'c#', 'php'].includes(t)) return themes.purple;

    return themes.blue;
};

const extractNodeText = (node: React.ReactNode): string => {
    if (node === null || node === undefined || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(extractNodeText).join('');
    if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
        return extractNodeText(node.props.children);
    }
    return '';
};

const formatUpdatedDate = (isoDate?: string | null): string => {
    if (!isoDate) return '—';
    const parsed = new Date(isoDate);
    if (Number.isNaN(parsed.getTime())) return '—';
    return parsed.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
};

const formatReadmeStatus = (status?: ProjectRepoDetails['readmeStatus']): string => {
    if (status === 'custom') return 'Custom';
    if (status === 'starter') return 'Starter template';
    if (status === 'missing') return 'Not provided';
    return '—';
};

const CopyButton = ({ text }: { text: string }) => {
    const [copied, setCopied] = useState(false);

    const handleCopy = () => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 text-gray-400 hover:text-white transition-all text-[10px] font-bold uppercase tracking-widest cursor-pointer"
        >
            {copied ? (
                <>
                    <HiCheck className="text-green-500" /> Copied!
                </>
            ) : (
                <>
                    <HiClipboardCopy /> Copy
                </>
            )}
        </button>
    );
};

export default function ProjectInspectorModal({ slug, onClose }: ProjectInspectorModalProps) {
    const modalRef = useRef<HTMLDivElement>(null);
    const [loading, setLoading] = useState(true);
    const [project, setProject] = useState<ProjectRepoDetails | null>(null);
    const [fetchError, setFetchError] = useState<string | null>(null);
    const [reloadKey, setReloadKey] = useState(0);

    // Block scrolling on document body and close floating chatbot when modal is active
    useEffect(() => {
        window.dispatchEvent(new CustomEvent('close-chatbot'));
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, []);

    // Handle Esc key to close modal
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [onClose]);

    // Fetch cached, authenticated project details via internal API route
    useEffect(() => {
        const cacheKey = slug.toLowerCase();
        const cached = clientProjectCache.get(cacheKey);
        if (cached && reloadKey === 0) {
            setProject(cached);
            setFetchError(null);
            setLoading(false);
            return;
        }

        const controller = new AbortController();
        let active = true;

        const fetchProjectDetails = async () => {
            setLoading(true);
            setFetchError(null);
            try {
                const res = await fetch(`/api/github-project/${encodeURIComponent(slug)}`, {
                    signal: controller.signal,
                });
                if (!res.ok) {
                    const errBody = await res.json().catch(() => ({}));
                    throw new Error(errBody.error || 'Repository data could not be loaded.');
                }
                const data = await res.json();
                const repoData: ProjectRepoDetails | undefined = data.project;
                if (!repoData) {
                    throw new Error('Repository data unavailable.');
                }

                clientProjectCache.set(cacheKey, repoData);
                if (active) {
                    setProject(repoData);
                }
            } catch (e: unknown) {
                if (e instanceof DOMException && e.name === 'AbortError') return;
                console.error(e);
                if (active) {
                    setProject(null);
                    setFetchError(
                        e instanceof Error ? e.message : 'Unable to load project details right now.'
                    );
                }
            } finally {
                if (active) {
                    setLoading(false);
                }
            }
        };

        fetchProjectDetails();

        return () => {
            active = false;
            controller.abort();
        };
    }, [slug, reloadKey]);

    const theme = getTheme(project?.tech[0] || 'Web');
    const nextHeadingId = createHeadingIdAllocator();

    const MarkdownComponents = {
        code({ node: _node, inline, className, children, ...props }: any) {
            const match = /language-(\w+)/.exec(className || '');
            const codeContent = String(children).replace(/\n$/, '');

            return !inline && match ? (
                <div className="rounded-xl overflow-hidden my-6 border border-white/10 shadow-2xl group/code">
                    <div className="bg-white/5 px-4 py-2 border-b border-white/5 flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <span className={`text-[10px] uppercase tracking-widest font-mono ${theme.text}`}>{match[1]}</span>
                            <div className="flex gap-1.5">
                                <div className="w-2.5 h-2.5 rounded-full bg-red-500/20" />
                                <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/20" />
                                <div className="w-2.5 h-2.5 rounded-full bg-green-500/20" />
                            </div>
                        </div>
                        <CopyButton text={codeContent} />
                    </div>
                    <SyntaxHighlighter
                        style={vscDarkPlus}
                        language={match[1]}
                        PreTag="div"
                        className="!m-0 !bg-transparent !p-4 font-mono text-xs md:text-sm leading-relaxed overflow-x-auto"
                        {...props}
                    >
                        {codeContent}
                    </SyntaxHighlighter>
                </div>
            ) : (
                <code className="bg-white/5 text-blue-400 px-1.5 py-0.5 rounded font-mono text-xs md:text-sm" {...props}>
                    {children}
                </code>
            );
        },
        h1: ({ node: _node, ...props }: any) => {
            const id = nextHeadingId(extractNodeText(props.children));
            return <h1 id={id} className={`text-2xl md:text-4xl font-black text-white mt-10 mb-6 uppercase tracking-tighter border-l-4 ${theme.border} pl-4`} {...props} />;
        },
        h2: ({ node: _node, ...props }: any) => {
            const id = nextHeadingId(extractNodeText(props.children));
            return (
                <h2 id={id} className="text-xl md:text-2xl font-black text-white mt-8 mb-4 uppercase tracking-tight flex items-center gap-3">
                    <span className={`h-1 w-6 ${theme.bg} rounded-full`} /> {props.children}
                </h2>
            );
        },
        h3: ({ node: _node, ...props }: any) => {
            const id = nextHeadingId(extractNodeText(props.children));
            return <h3 id={id} className={`text-lg md:text-xl font-bold mt-6 mb-3 tracking-tight ${theme.text}`} {...props} />;
        },
        p: ({ node: _node, children, ...props }: any) => {
            if (React.Children.toArray(children).some((child: any) =>
                child.type === 'div' || (child.props && (child.type === 'img' || child.props.node?.tagName === 'img'))
            )) {
                return <div className="mb-4">{children}</div>;
            }
            return <p className="text-gray-400 leading-relaxed mb-4 text-xs md:text-sm" {...props}>{children}</p>;
        },
        ul: ({ node: _node, ...props }: any) => (
            <ul className="space-y-2 mb-6 ml-4" {...props} />
        ),
        li: ({ node: _node, ...props }: any) => (
            <li className="flex gap-2 text-gray-400 text-xs md:text-sm">
                <span className={`${theme.text}`}>▹</span> <span>{props.children}</span>
            </li>
        ),
        blockquote: ({ node: _node, ...props }: any) => (
            <div className="my-8 p-6 bg-white/5 border border-white/5 rounded-2xl relative overflow-hidden group">
                <div className={`absolute top-0 left-0 w-1.5 h-full ${theme.bg}`} />
                <div className="italic text-gray-300 relative z-10 leading-relaxed text-xs md:text-sm">
                    {props.children}
                </div>
            </div>
        ),
        a: ({ node: _node, ...props }: any) => (
            <a className={`${theme.text} hover:opacity-80 underline decoration-current/30 underline-offset-4 transition-all`} target="_blank" rel="noopener noreferrer" {...props} />
        ),
        img: ({ node: _node, src, alt, ...props }: any) => {
            const isRelative = src && !src.startsWith('http') && !src.startsWith('https') && !src.startsWith('/');
            const branch = project?.defaultBranch || 'main';
            const absoluteSrc = isRelative
                ? `https://raw.githubusercontent.com/ChamikaShashipriya99/${encodeURIComponent(slug)}/${encodeURIComponent(branch)}/${src.replace(/^\.\//, '')}`
                : src;

            return (
                <div className="my-6 rounded-2xl overflow-hidden border border-white/5 shadow-2xl relative">
                    <img
                        src={absoluteSrc}
                        alt={alt || 'Markdown image'}
                        className="w-full h-auto object-contain"
                        {...props}
                    />
                </div>
            );
        },
    };

    if (typeof document === 'undefined') return null;

    const metadataRows = [
        { label: 'Branch', value: project?.defaultBranch || 'main' },
        { label: 'Forks', value: String(project?.forks ?? 0) },
        { label: 'Updated', value: formatUpdatedDate(project?.updatedAt) },
        { label: 'License', value: project?.license || 'Unspecified' },
        { label: 'README', value: formatReadmeStatus(project?.readmeStatus) },
    ];

    return createPortal(
        <div
            onClick={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
            className="fixed inset-0 z-[140] flex items-center justify-center bg-black/90 backdrop-blur-md p-2 sm:p-4 md:p-8"
        >
            {/* Main Modal Frame */}
            <motion.div
                ref={modalRef}
                data-lenis-prevent
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 15 }}
                transition={{ type: 'spring', damping: 26, stiffness: 220 }}
                className="relative w-full max-w-5xl h-[90vh] md:h-[80vh] border border-blue-500/20 bg-[#06080f]/95 rounded-3xl overflow-hidden flex flex-col shadow-[0_0_50px_rgba(59,130,246,0.15)] select-none text-gray-300"
            >
                {/* Header Bar */}
                <div className="px-6 py-4 bg-black/45 border-b border-white/5 flex items-center justify-between shrink-0 font-mono text-[10px] md:text-xs">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="flex gap-1.5 shrink-0">
                            <button
                                type="button"
                                onClick={onClose}
                                aria-label="Close project inspector"
                                className="w-3 h-3 rounded-full bg-red-500/80 hover:bg-red-500 transition-colors flex items-center justify-center text-[7px] text-red-950 font-bold group cursor-pointer"
                            >
                                <span className="opacity-0 group-hover:opacity-100">×</span>
                            </button>
                            <div className="w-3 h-3 rounded-full bg-yellow-500/40" />
                            <div className="w-3 h-3 rounded-full bg-green-500/40" />
                        </div>
                        <span className="text-gray-500">|</span>
                        <span className="text-blue-400 font-bold uppercase tracking-widest shrink-0">Project Inspector</span>
                        <span className="text-gray-500 hidden sm:inline truncate">~/projects/{slug}</span>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close project inspector"
                        className="text-gray-400 hover:text-white transition-colors cursor-pointer p-1 rounded hover:bg-white/5 shrink-0"
                        title="Close Inspector"
                    >
                        <HiX size={18} />
                    </button>
                </div>

                <div className="flex-1 min-h-0 flex flex-col md:flex-row relative">
                    <AnimatePresence mode="wait">
                        {loading ? (
                            <motion.div
                                key="loader"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="flex-1 flex flex-col items-center justify-center p-8 gap-4 font-mono text-xs text-blue-300"
                            >
                                <div className="w-10 h-10 border-2 border-blue-500/20 border-t-blue-500 rounded-full animate-spin" />
                                <p className="uppercase tracking-widest text-[11px] text-gray-400">
                                    Loading repository details...
                                </p>
                            </motion.div>
                        ) : fetchError || !project ? (
                            <motion.div
                                key="error"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-5 font-mono"
                            >
                                <p className="text-red-400 text-xs md:text-sm uppercase tracking-widest">
                                    {fetchError || 'Unable to load repository details.'}
                                </p>
                                <div className="flex flex-wrap items-center justify-center gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setReloadKey((k) => k + 1)}
                                        className="px-5 py-2.5 rounded-xl bg-blue-600/20 border border-blue-500/30 text-blue-300 hover:bg-blue-600 hover:text-white text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
                                    >
                                        Retry
                                    </button>
                                    <a
                                        href={`https://github.com/ChamikaShashipriya99/${encodeURIComponent(slug)}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-gray-200 hover:bg-white/10 text-xs font-bold uppercase tracking-wider transition-all"
                                    >
                                        <FaGithub /> Open on GitHub
                                    </a>
                                </div>
                            </motion.div>
                        ) : (
                            <motion.div
                                key="content"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ duration: 0.25 }}
                                className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden"
                            >
                                {/* Left Content Area (Markdown README or Honest Fallback) */}
                                <div className="flex-1 overflow-y-auto px-6 py-6 md:px-8 select-text relative scrollbar-thin scrollbar-thumb-white/10">
                                    <div className="prose prose-invert max-w-none">
                                        <ReactMarkdown remarkPlugins={[remarkGfm]} components={MarkdownComponents as any}>
                                            {project.readme || ''}
                                        </ReactMarkdown>
                                    </div>
                                </div>

                                {/* Right Sidebar (Real GitHub Telemetry & Metadata) */}
                                <div className="w-full md:w-80 bg-black/30 border-t md:border-t-0 md:border-l border-white/5 p-6 flex flex-col gap-6 shrink-0 font-mono text-xs select-none overflow-y-auto">
                                    {/* Project Stats Panel */}
                                    <div className="space-y-4">
                                        <span className="text-gray-500 uppercase tracking-widest text-[9px] font-bold">Repository Stats</span>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="bg-white/5 border border-white/5 p-3 rounded-2xl flex flex-col items-center justify-center gap-1">
                                                <HiStar className="text-yellow-400 text-lg" />
                                                <span className="text-white font-bold">{project.stars}</span>
                                                <span className="text-[9px] text-gray-500 uppercase">Stars</span>
                                            </div>
                                            <div className="bg-white/5 border border-white/5 p-3 rounded-2xl flex flex-col items-center justify-center gap-1">
                                                <HiEye className="text-blue-400 text-lg" />
                                                <span className="text-white font-bold">{project.watchers}</span>
                                                <span className="text-[9px] text-gray-500 uppercase">Watchers</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Real Repository Details */}
                                    <div className="space-y-3">
                                        <span className="text-gray-500 uppercase tracking-widest text-[9px] font-bold">Repository Details</span>
                                        <dl className="space-y-2.5 bg-white/5 border border-white/5 p-4 rounded-2xl">
                                            {metadataRows.map((row) => (
                                                <div key={row.label} className="flex justify-between items-center gap-3 text-[11px]">
                                                    <dt className="text-gray-400">{row.label}</dt>
                                                    <dd className="text-gray-100 font-semibold text-right truncate">
                                                        {row.value}
                                                    </dd>
                                                </div>
                                            ))}
                                        </dl>
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="mt-auto space-y-3 pt-4 border-t border-white/5">
                                        <a
                                            href={`/project/${encodeURIComponent(project.slug)}`}
                                            className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-blue-600/20 hover:bg-blue-600 border border-blue-500/30 text-blue-300 hover:text-white rounded-xl font-bold uppercase tracking-wider text-[10px] transition-all cursor-pointer"
                                        >
                                            Full Project Page <HiArrowRight className="text-xs" />
                                        </a>
                                        <a
                                            href={project.github}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-xl font-bold uppercase tracking-wider text-[10px] transition-all cursor-pointer"
                                        >
                                            <FaGithub className="text-sm" /> View Repository
                                        </a>
                                        {project.live && project.live !== project.github && (
                                            <a
                                                href={project.live}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className={`w-full flex items-center justify-center gap-2 py-3 px-4 bg-gradient-to-r ${theme.from || 'from-blue-600/20'} to-indigo-600/20 hover:opacity-90 border ${theme.borderLight || 'border-blue-500/20'} ${theme.text} rounded-xl font-bold uppercase tracking-wider text-[10px] transition-all cursor-pointer shadow-lg shadow-blue-500/5`}
                                            >
                                                <FaExternalLinkAlt className="text-xs" /> Live Demo
                                            </a>
                                        )}
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </motion.div>
        </div>,
        document.body
    );
}
