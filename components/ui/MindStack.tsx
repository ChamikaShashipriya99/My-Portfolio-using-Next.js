import Image from 'next/image';
import { ArrowUpRight } from 'lucide-react';
import mindStackPoster from '@/public/images/MindStack.png';

export default function MindStack() {
    return (
        <section id="services" aria-labelledby="mindstack-title" className="relative scroll-mt-24 py-12 sm:py-16 5xl:py-20 overflow-hidden">
            <span aria-hidden="true" className="pointer-events-none select-none absolute bottom-8 right-6 font-black text-white/[0.03] text-[8rem] sm:text-[10rem] md:text-[14rem] lg:text-[18rem] leading-none tracking-tighter">05</span>
            <div className="container mx-auto px-6 relative">
                <div className="mx-auto grid max-w-4xl items-center gap-8 border-y border-white/10 py-8 md:grid-cols-[minmax(0,1fr)_17rem] md:gap-12 lg:grid-cols-[minmax(0,1fr)_20rem] lg:py-10">
                    <div className="min-w-0">
                        <p className="mb-3 font-mono text-xs uppercase tracking-[0.25em] text-blue-400">Portfolio services</p>
                        <h2 id="mindstack-title" className="text-4xl font-black uppercase leading-tight tracking-tighter text-white sm:text-5xl lg:text-6xl 3xl:text-7xl">
                            Mind<span className="text-blue-500">Stack</span>
                        </h2>
                        <div aria-hidden="true" className="mt-4 h-1 w-24 rounded-full bg-blue-600" />
                        <p className="mt-5 max-w-md text-sm leading-relaxed text-gray-400 sm:text-base">
                            Custom, responsive portfolio websites for students, developers, and independent professionals.
                        </p>
                        <a
                            href="https://mind-stack-by-chamika.vercel.app/"
                            className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl border border-blue-600/20 bg-blue-600/10 px-4 py-3 text-xs font-bold uppercase tracking-widest text-blue-400 transition-colors hover:bg-blue-600 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
                        >
                            Visit MindStack <ArrowUpRight size={15} aria-hidden="true" />
                        </a>
                    </div>
                    <a
                        href="/images/MindStack.png"
                        aria-label="View the full MindStack poster"
                        className="group block w-full max-w-68 rounded-2xl border border-white/10 bg-neutral-950/70 p-2 transition-colors hover:border-blue-400/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 lg:max-w-80"
                    >
                        <Image
                            src={mindStackPoster}
                            sizes="(max-width: 319px) calc(100vw - 66px), (max-width: 1023px) 254px, 302px"
                            alt=""
                            className="h-auto w-full rounded-xl"
                        />
                        <span aria-hidden="true" className="flex items-center justify-between px-2 pb-1 pt-3 text-xs font-medium text-gray-400 transition-colors group-hover:text-blue-300">
                            View poster <ArrowUpRight size={14} />
                        </span>
                    </a>
                </div>
            </div>
        </section>
    );
}
