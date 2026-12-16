import React from 'react';
import { ThemeProvider } from './context/ThemeContext';
import { AppShell } from './components/layout/AppShell';
import { HomePage } from './pages/HomePage';
import { ResearchPage } from './pages/ResearchPage';
import { PublicationsPage } from './pages/PublicationsPage';
import { PeoplePage } from './pages/PeoplePage';
import { PIPage } from './pages/PIPage';
import { GalleryPage } from './pages/GalleryPage';
import { JoinUsPage } from './pages/JoinUsPage';
import { BlogPage } from './pages/BlogPage';
import { BlogPostPage } from './pages/BlogPostPage';

export const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AppShell>
        {({ currentPage, blogSlug, onNavigate, onOpenBibtex }) => {
          switch (currentPage) {
            case 'research':
              return <ResearchPage onNavigate={onNavigate} />;
            case 'pi':
            case 'professor':
              return <PIPage onNavigate={onNavigate} />;
            case 'members':
            case 'people':
              return <PeoplePage onNavigate={onNavigate} />;
            case 'publications':
              return <PublicationsPage onOpenBibtex={onOpenBibtex} />;
            case 'notes':
            case 'blog':
              return blogSlug ? (
                <BlogPostPage slug={blogSlug} onNavigate={onNavigate} />
              ) : (
                <BlogPage onNavigate={onNavigate} />
              );
            case 'gallery':
              return <GalleryPage />;
            case 'join':
              return <JoinUsPage />;
            case 'home':
            default:
              return <HomePage onNavigate={onNavigate} onOpenBibtex={onOpenBibtex} />;
          }
        }}
      </AppShell>
    </ThemeProvider>
  );
};

export default App;
