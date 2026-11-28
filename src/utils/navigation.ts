import type { AppPage } from '../types/workspace';

export const PAGE_PATHS: Record<AppPage, string> = {
  home: '/',
  summarizer: '/summarizer',
  analysis: '/analysis',
  study: '/study',
  history: '/history',
};

const PATH_TO_PAGE: Record<string, AppPage> = {
  '/': 'home',
  '/home': 'home',
  '/summarizer': 'summarizer',
  '/analysis': 'analysis',
  '/study': 'study',
  '/history': 'history',
};

export function getPageFromPath(pathname: string): AppPage {
  const normalized = pathname.trim().toLowerCase().replace(/\/+$/, '') || '/';
  return PATH_TO_PAGE[normalized] ?? 'home';
}

export function getPathForPage(page: AppPage): string {
  return PAGE_PATHS[page] ?? '/';
}

export function pushPageUrl(page: AppPage): void {
  if (typeof window === 'undefined' || !window.history?.pushState) return;
  const targetPath = getPathForPage(page);
  if (window.location.pathname !== targetPath) {
    window.history.pushState({ page }, '', targetPath);
  }
}
