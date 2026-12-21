import React from 'react';
import { Metadata } from 'next';
import { siteUrl } from '@/lib/site';
import { getProjectData, getRelatedProjects } from '@/lib/github';
import ProjectPageClient from './ProjectPageClient';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const { slug } = await params;
    const project = await getProjectData(slug);

    if (!project) {
        return {
            title: 'Project unavailable',
            robots: { index: false, follow: true },
            description: 'The requested project could not be found.'
        };
    }

    return {
        title: project.name,
        alternates: { canonical: `${siteUrl}/project/${encodeURIComponent(slug)}` },
        description: project.description,
        openGraph: {
            title: `${project.name} | Chamika Shashipriya`,
            description: project.description,
            images: [project.image],
            type: 'website',
            url: `${siteUrl}/project/${encodeURIComponent(slug)}`,
        },
        twitter: {
            card: 'summary_large_image',
            title: `${project.name} | Chamika Shashipriya`,
            description: project.description,
            images: [project.image],
        }
    };
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const [project, relatedProjects] = await Promise.all([
        getProjectData(slug),
        getRelatedProjects(slug),
    ]);

    if (!project) {
        return (
            <div className="min-h-screen bg-black flex items-center justify-center">
                <div className="text-center space-y-6">
                    <h1 className="text-4xl text-white font-black uppercase">Project Not Found</h1>
                    <a href="/#projects" className="px-8 py-4 bg-blue-600 text-white rounded-full font-bold uppercase tracking-widest text-xs inline-block">
                        Return to Base
                    </a>
                </div>
            </div>
        );
    }

    return <ProjectPageClient project={project} relatedProjects={relatedProjects} />;
}
