import React from 'react';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';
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
        notFound();
    }

    return <ProjectPageClient project={project} relatedProjects={relatedProjects} />;
}
