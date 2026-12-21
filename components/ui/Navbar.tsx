import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence, MotionConfig, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { HiMenuAlt3, HiX, HiTerminal, HiChevronDown } from 'react-icons/hi';
import { FaGithub, FaLinkedin, FaWhatsapp, FaDownload } from 'react-icons/fa';
import { useLenis } from 'lenis/react';

const desktopNavItems = [
    { name: 'Home', href: '#home' },
    { name: 'About', href: '#about' },
    { name: 'Skills', href: '#skills' },
    { name: 'Projects', href: '#projects' },
    { name: 'Services', href: '#services' },
    { name: 'Experience', href: '#experience' },
];

const moreNavItems = [
    { name: 'Activity', href: '#skyline' },
    { name: 'Connect', href: '#business-card' },
    { name: 'Arcade', href: '#arcade' },
];

const allNavItems = [
    { name: 'Home', href: '#home' },
    { name: 'About', href: '#about' },
    { name: 'Skills', href: '#skills' },
    { name: 'Projects', href: '#projects' },
    { name: 'Services', href: '#services' },
    { name: 'Activity', href: '#skyline' },
    { name: 'Experience', href: '#experience' },
    { name: 'Contact', href: '#contact' },
    { name: 'Connect', href: '#business-card' },
    { name: 'Arcade', href: '#arcade' },
];

export default function Navbar() {
    const [isScrolled, setIsScrolled] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [moreOpen, setMoreOpen] = useState(false);
    const [activeTab, setActiveTab] = useState('Home');
    const lenis = useLenis();
    const reducedMotion = useReducedMotion();
    const menuRef = useRef<HTMLDivElement>(null);
    const menuTriggerRef = useRef<HTMLButtonElement>(null);
    const moreRef = useRef<HTMLDivElement>(null);
    const moreTriggerRef = useRef<HTMLButtonElement>(null);
    const navRef = useRef<HTMLElement>(null);

    const isMoreActive = moreNavItems.some(item => item.name === activeTab);

    useEffect(() => {
        if (!moreOpen) return;
        const onPointerDown = (event: MouseEvent) => {
            if (event.target instanceof Node && !moreRef.current?.contains(event.target)) {
                setMoreOpen(false);
            }
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                setMoreOpen(false);
                moreTriggerRef.current?.focus();
            }
        };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [moreOpen]);

    useEffect(() => {
        if (mobileMenuOpen) lenis?.stop();
        else lenis?.start();
    }, [mobileMenuOpen, lenis]);

    useEffect(() => {
        if (!mobileMenuOpen) return;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const frame = requestAnimationFrame(() => menuRef.current?.querySelector<HTMLElement>('button, a[href]')?.focus());
        const handleKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') { event.preventDefault(); setMobileMenuOpen(false); }
            if (event.key !== 'Tab') return;
            const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])') ?? []);
            const first = items[0], last = items[items.length - 1];
            if (!first || !last) return;
            if (event.shiftKey && (document.activeElement === first || !menuRef.current?.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
            else if (!event.shiftKey && (document.activeElement === last || !menuRef.current?.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
        };
        const onResize = () => { if (window.innerWidth >= 1024) setMobileMenuOpen(false); };
        const containFocus = (event: FocusEvent) => {
            if (event.target instanceof Node && !menuRef.current?.contains(event.target)) menuRef.current?.querySelector<HTMLElement>('button, a[href]')?.focus();
        };
        document.addEventListener('focusin', containFocus);
        document.addEventListener('keydown', handleKey);
        window.addEventListener('resize', onResize);
        return () => {
            cancelAnimationFrame(frame);
            document.body.style.overflow = previousOverflow;
            document.removeEventListener('focusin', containFocus);
            document.removeEventListener('keydown', handleKey);
            window.removeEventListener('resize', onResize);
            menuTriggerRef.current?.focus();
        };
    }, [mobileMenuOpen]);

    const syncActiveTab = useCallback(() => {
        setIsScrolled(window.scrollY > 50);
        const navBottom = navRef.current?.getBoundingClientRect().bottom ?? 80;
        const marker = Math.min(window.innerHeight * 0.5, navBottom + 48);
        const sections = Array.from(document.querySelectorAll<HTMLElement>('main section'));
        const current = sections.find(section => {
            const bounds = section.getBoundingClientRect();
            return bounds.height > 0 && bounds.top <= marker && bounds.bottom > marker;
        });
        const name = current ? allNavItems.find(item => item.href === '#' + current.id)?.name ?? '' : 'Home';
        setActiveTab(previous => previous === name ? previous : name);
    }, []);

    useLenis(syncActiveTab);

    useEffect(() => {
        let frame = 0;
        const scheduleSync = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(syncActiveTab);
        };
        const observer = new ResizeObserver(scheduleSync);
        document.querySelectorAll('main, main section').forEach(element => observer.observe(element));
        const mutations = new MutationObserver(scheduleSync);
        const main = document.querySelector('main');
        if (main) mutations.observe(main, { childList: true, subtree: true });
        window.addEventListener('scroll', scheduleSync, { passive: true });
        window.addEventListener('resize', scheduleSync);
        window.addEventListener('hashchange', scheduleSync);
        scheduleSync();
        return () => {
            cancelAnimationFrame(frame);
            observer.disconnect();
            mutations.disconnect();
            window.removeEventListener('scroll', scheduleSync);
            window.removeEventListener('resize', scheduleSync);
            window.removeEventListener('hashchange', scheduleSync);
        };
    }, [syncActiveTab]);

    const handleNavClick = (e: React.MouseEvent, href: string) => {
        e.preventDefault();
        setMobileMenuOpen(false);
        setMoreOpen(false);

        const focusTarget = () => {
            const target = document.querySelector<HTMLElement>(href);
            if (!target) return;
            target.setAttribute('tabindex', '-1');
            target.focus({ preventScroll: true });
        };
        setTimeout(() => {
            if (lenis) {
                lenis.scrollTo(href, {
                    offset: -((navRef.current?.getBoundingClientRect().bottom ?? 80) + 16),
                    duration: reducedMotion ? 0 : 1.2,
                    immediate: !!reducedMotion,
                    onComplete: focusTarget,
                });
            } else {
                const element = document.querySelector(href);
                if (element) {
                    window.scrollTo({ top: window.scrollY + element.getBoundingClientRect().top - (navRef.current?.getBoundingClientRect().bottom ?? 80) - 16, behavior: reducedMotion ? 'instant' : 'smooth' });
                    focusTarget();
                }
            }
            window.history.replaceState(null, '', href);
            syncActiveTab();
        }, reducedMotion ? 0 : 250);
    };

    return (
        <MotionConfig reducedMotion="user">
            <nav ref={navRef} aria-label="Main navigation"
                className={cn('fixed inset-x-0 z-50 px-4 sm:px-6 lg:px-10 transition-all duration-300', isScrolled ? 'top-3' : 'top-5 sm:top-6')}>
                <div className="max-w-[1440px] mx-auto flex items-center justify-between gap-3">
                    <a href="#home" onClick={e => handleNavClick(e, '#home')} aria-label="Chamika.dev — Home"
                        className={cn('shrink-0 rounded-full border border-white/10 bg-black/75 backdrop-blur-2xl px-4 sm:px-5 text-white font-black tracking-tight whitespace-nowrap hover:border-blue-500/40 hover:text-blue-200 transition-all duration-300 shadow-lg shadow-black/20 focus-visible:outline focus-visible:outline-blue-400', isScrolled ? 'py-2.5 text-base sm:text-lg' : 'py-3 text-base sm:text-lg')}>
                        CHAMIKA<span className="text-blue-500">.</span>DEV
                    </a>
                    <div className={cn('hidden lg:flex items-center justify-center gap-1 rounded-full border border-white/10 bg-black/75 backdrop-blur-2xl px-3 shadow-lg shadow-black/20 transition-all duration-300', isScrolled ? 'py-1.5' : 'py-2')}>
                        {desktopNavItems.map(item => <a key={item.name} href={item.href} aria-current={activeTab === item.name ? 'location' : undefined}
                            onClick={e => handleNavClick(e, item.href)}
                            className={cn('relative px-3.5 py-2 text-xs font-medium tracking-wide transition-colors rounded-full focus-visible:outline focus-visible:outline-blue-400 whitespace-nowrap', activeTab === item.name ? 'text-white' : 'text-gray-400 hover:text-white')}>
                            {item.name}
                            {activeTab === item.name && <motion.span layoutId="nav-underline" className="absolute bottom-0.5 left-3.5 right-3.5 h-[2px] rounded-full bg-blue-400" transition={{ type: 'spring', stiffness: 400, damping: 35 }} />}
                        </a>)}
                        <div ref={moreRef} className="relative">
                            <button
                                ref={moreTriggerRef}
                                type="button"
                                aria-haspopup="menu"
                                aria-expanded={moreOpen}
                                onClick={() => setMoreOpen(prev => !prev)}
                                className={cn('relative inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium tracking-wide transition-colors rounded-full focus-visible:outline focus-visible:outline-blue-400 whitespace-nowrap cursor-pointer', isMoreActive || moreOpen ? 'text-white' : 'text-gray-400 hover:text-white')}
                            >
                                <span>More</span>
                                <HiChevronDown aria-hidden="true" className={cn('text-sm transition-transform duration-200', moreOpen && 'rotate-180')} />
                                {isMoreActive && <motion.span layoutId="nav-underline" className="absolute bottom-0.5 left-3.5 right-3.5 h-[2px] rounded-full bg-blue-400" transition={{ type: 'spring', stiffness: 400, damping: 35 }} />}
                            </button>
                            <AnimatePresence>
                                {moreOpen && (
                                    <motion.div
                                        role="menu"
                                        aria-label="More sections"
                                        initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 6, scale: 0.97 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.97 }}
                                        transition={{ duration: reducedMotion ? 0 : 0.16, ease: 'easeOut' }}
                                        className="absolute right-0 top-full mt-3 w-44 rounded-2xl border border-white/15 bg-neutral-950/95 backdrop-blur-2xl shadow-2xl p-1.5 z-50"
                                    >
                                        {moreNavItems.map(item => (
                                            <a
                                                key={item.name}
                                                role="menuitem"
                                                href={item.href}
                                                aria-current={activeTab === item.name ? 'location' : undefined}
                                                onClick={e => handleNavClick(e, item.href)}
                                                className={cn(
                                                    'flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium tracking-wide transition-colors focus-visible:outline focus-visible:outline-blue-400',
                                                    activeTab === item.name ? 'bg-blue-500/15 text-blue-300' : 'text-gray-300 hover:bg-white/10 hover:text-white'
                                                )}
                                            >
                                                <span>{item.name}</span>
                                                {activeTab === item.name && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-blue-400" />}
                                            </a>
                                        ))}
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('toggle-terminal'))} title="Open Developer Console (or press ~)" aria-label="Open developer console"
                            className="hidden lg:flex p-3 rounded-full border border-white/10 bg-black/75 backdrop-blur-2xl text-gray-300 hover:text-blue-300 hover:border-blue-500/40 transition-colors focus-visible:outline focus-visible:outline-blue-400 cursor-pointer"><HiTerminal size={18} /></button>
                        <a href="#contact" onClick={e => handleNavClick(e, '#contact')}
                            className={cn('hidden sm:inline-flex items-center gap-1.5 rounded-full border border-blue-400/30 bg-blue-600 text-white px-5 text-xs font-semibold hover:bg-blue-500 transition-all duration-300 whitespace-nowrap focus-visible:outline focus-visible:outline-blue-300', isScrolled ? 'py-2.5' : 'py-3')}>Let’s talk <span aria-hidden="true">↗</span></a>
                        <button ref={menuTriggerRef} type="button" aria-controls="mobile-navigation" aria-label="Open navigation menu" aria-expanded={mobileMenuOpen} onClick={() => setMobileMenuOpen(true)} className="lg:hidden p-3 rounded-full border border-white/10 bg-black/75 backdrop-blur-2xl text-white text-xl focus-visible:outline focus-visible:outline-blue-400 cursor-pointer"><HiMenuAlt3 /></button>
                    </div>
                </div>
            </nav>

            {/* Mobile Menu Backdrop & Sidebar */}
            <AnimatePresence>
                {mobileMenuOpen && (
                    <>
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            onClick={() => setMobileMenuOpen(false)}
                            className="fixed inset-0 bg-black/80 backdrop-blur-md z-[100] lg:hidden"
                        />

                        <motion.div ref={menuRef} id="mobile-navigation" role="dialog" aria-modal="true" aria-label="Navigation menu"
                            initial={{ x: '-100%' }}
                            animate={{ x: 0 }}
                            exit={{ x: '-100%' }}
                            transition={reducedMotion ? { duration: 0 } : { type: 'spring', damping: 25, stiffness: 200 }}
                            onClick={(e) => e.stopPropagation()}
                            className="fixed top-0 left-0 bottom-0 w-[85%] max-w-[340px] bg-[#050505] z-[101] p-7 flex flex-col border-r border-white/10 lg:hidden shadow-[20px_0_50px_rgba(0,0,0,0.8)] overflow-y-auto"
                        >
                            <div className="flex items-center justify-between mb-8">
                                <span className="text-white text-xl font-black tracking-tight">
                                    CHAMIKA<span className="text-blue-500">.</span>DEV
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setMobileMenuOpen(false)}
                                    aria-label="Close navigation menu"
                                    className="text-white text-2xl hover:text-blue-400 transition-colors p-2 cursor-pointer"
                                >
                                    <HiX />
                                </button>
                            </div>

                            <div className="flex flex-col gap-1">
                                {allNavItems.map((item) => (
                                    <a
                                        key={item.name}
                                        href={item.href}
                                        aria-current={activeTab === item.name ? 'location' : undefined}
                                        onClick={(e) => handleNavClick(e, item.href)}
                                        className={cn(
                                            'text-sm font-semibold uppercase tracking-[0.16em] transition-all relative px-4 py-3.5 rounded-xl flex items-center',
                                            activeTab === item.name ? 'text-white bg-blue-500/10' : 'text-gray-300 hover:text-white hover:bg-white/5'
                                        )}
                                    >
                                        <span className="relative z-10">{item.name}</span>
                                        {activeTab === item.name && (
                                            <motion.div
                                                layoutId="active-tab-mobile"
                                                className="absolute left-0 w-1 h-7 bg-blue-500 rounded-full"
                                            />
                                        )}
                                    </a>
                                ))}
                            </div>

                            <div className="mt-8 space-y-3">
                                <a
                                    href="/resume.pdf"
                                    download="Chamika_Shashipriya_CV.pdf"
                                    target="_blank" rel="noopener noreferrer"
                                    className="w-full flex items-center justify-center gap-3 py-3.5 bg-blue-600 text-white rounded-xl font-bold uppercase tracking-widest text-xs hover:bg-blue-500 transition-colors"
                                >
                                    <FaDownload /> Download CV
                                </a>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setMobileMenuOpen(false);
                                        window.dispatchEvent(new CustomEvent('toggle-terminal'));
                                    }}
                                    className="w-full flex items-center justify-center gap-3 py-3.5 bg-white/5 border border-white/10 text-white rounded-xl font-bold uppercase tracking-widest text-xs hover:bg-white/10 transition-colors cursor-pointer"
                                >
                                    <HiTerminal className="text-base text-blue-400" /> Developer Console
                                </button>
                            </div>

                            <div className="mt-auto pt-8">
                                <div className="space-y-5">
                                    <div className="flex flex-col gap-1.5">
                                        <p className="text-gray-400 text-[11px] uppercase tracking-[0.2em] font-mono font-semibold">Get in Touch</p>
                                        <a href="mailto:chamikashashipriya3@gmail.com" className="text-gray-300 hover:text-white transition-colors text-sm font-medium truncate">
                                            chamikashashipriya3@gmail.com
                                        </a>
                                    </div>

                                    <div className="flex items-center gap-5 pt-1">
                                        <a href="https://github.com/ChamikaShashipriya99" target="_blank" rel="noopener noreferrer" aria-label="GitHub (opens in a new tab)" className="text-gray-400 hover:text-white transition-colors text-xl">
                                            <FaGithub />
                                        </a>
                                        <a href="https://www.linkedin.com/in/chamika-shashipriya-722366321" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn (opens in a new tab)" className="text-gray-400 hover:text-white transition-colors text-xl">
                                            <FaLinkedin />
                                        </a>
                                        <a href="https://wa.me/94750471511" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp (opens in a new tab)" className="text-gray-400 hover:text-white transition-colors text-xl">
                                            <FaWhatsapp />
                                        </a>
                                    </div>

                                    <div className="pt-5 border-t border-white/10">
                                        <p className="text-gray-400 text-[11px] uppercase tracking-[0.15em] font-mono leading-relaxed">
                                            © {new Date().getFullYear()} Chamika Shashipriya · Sri Lanka
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </MotionConfig>
    );
}
