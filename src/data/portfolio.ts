import type { DestinationId } from '../core/types';

export interface PortfolioLink {
  label: string;
  url: string;
}

export interface PortfolioProject {
  id: string;
  title: string;
  description: string;
  year: string;
  technologies: readonly string[];
  githubUrl: string;
  liveUrl?: string;
  imageUrl?: string;
}

export interface PortfolioAchievement {
  id: string;
  title: string;
  year: string;
  sourceUrl?: string;
}

export interface PortfolioPost {
  id: string;
  title: string;
  description: string;
  date: string;
  url: string;
}

export interface DestinationDefinition {
  id: DestinationId;
  label: string;
  shortLabel: string;
  position: readonly [number, number, number];
  color: number;
  accent: number;
  radius: number;
  interactionRadius: number;
  orbitRadius: number;
}

export const portfolio = {
  name: 'Cosmic Crusader',
  identity: 'developer and ctfer',
  bio: "Hi! I'm CosmicCrusader [Edwin Chan], a competitive programmer and CTF player from Hong Kong :)",
  instruction: 'Pilot the scout ship or open the menu to explore.',
  teams: [
    { label: 'Black Bauhinia', url: 'https://b6a.black/' },
    {
      label: 'Marco The Dog',
      url: 'https://m4rc0th3d0g-ctrl.github.io/marcothedog.github.io/',
    },
  ] satisfies readonly PortfolioLink[],
  projects: [
    {
      id: 'mac-live-engine',
      title: 'MacLiveEngine',
      description: 'Live wallpaper engine for macOS — videos, web scenes, and more on your desktop.',
      year: '2026',
      technologies: ['Swift', 'Shell'],
      githubUrl: 'https://github.com/CosmicCrusader23/MacLiveEngine',
    },
    {
      id: 'ib-question-bank',
      title: 'IB question bank',
      description: 'Curated, merged IB Mathematics question bank (AA+AI, HL+SL) and Physics grouped by syllabus topic for revision.',
      year: '2026',
      technologies: ['TypeScript', 'Python', 'CSS', 'JavaScript'],
      githubUrl: 'https://github.com/CosmicCrusader23/ib-question-bank',
      liveUrl: 'https://ib.mycosmic.dev/',
    },
    {
      id: 'dbsmo-website',
      title: 'DBSMO website',
      description: 'Math training platform for DBS complete with many features such as answer-only problem sets, automatic grading, progress tracking, teaching videos, solution links, feedback reports, and teacher analytics.',
      year: '2026',
      technologies: ['TypeScript', 'Python', 'CSS', 'HTML', 'Shell', 'JavaScript'],
      githubUrl: 'https://github.com/CosmicCrusader23/dbsmo',
      liveUrl: 'https://dbsmo.mycosmic.dev/',
    },
  ] satisfies readonly PortfolioProject[],
  achievements: [
    {
      id: 'polyu-nuttyshell-2026',
      title: 'First place — PolyU x NuttyShell 2026 CTF Secondary Division',
      year: '2026',
    },
    {
      id: 'hkcert-2026',
      title: 'Third place — HKCERT CTF Finals 2026 Secondary Division',
      year: '2026',
    },
  ] satisfies readonly PortfolioAchievement[],
  posts: [] as readonly PortfolioPost[],
  writingPlaceholder: 'CTF notes, macOS projects, and random engineering thoughts will land here.',
  social: [
    { label: 'Email', url: 'mailto:edwinchansjps@gmail.com' },
    { label: 'GitHub', url: 'https://github.com/CosmicCrusader23' },
    { label: 'YouTube', url: 'https://www.youtube.com/@Edgelord511' },
  ] satisfies readonly PortfolioLink[],
  footer: '© 2026 Cosmic Crusader.',
} as const;

export const destinations: readonly DestinationDefinition[] = [
  {
    id: 'home',
    label: 'Cosmic Crusader',
    shortLabel: 'Sun',
    position: [0, 0, 0],
    color: 0xffa93b,
    accent: 0xffe0a3,
    radius: 7,
    interactionRadius: 18,
    orbitRadius: 0,
  },
  {
    id: 'about',
    label: 'About',
    shortLabel: 'Profile',
    position: [-35, 6, -27],
    color: 0x345c88,
    accent: 0x8bd8ff,
    radius: 4.2,
    interactionRadius: 13,
    orbitRadius: 44,
  },
  {
    id: 'projects',
    label: 'Projects',
    shortLabel: 'Projects',
    position: [31, 7, -34],
    color: 0x29465d,
    accent: 0x5ff7ff,
    radius: 5.2,
    interactionRadius: 15,
    orbitRadius: 47,
  },
  {
    id: 'achievements',
    label: 'Achievements',
    shortLabel: 'Achievements',
    position: [50, -4, 2],
    color: 0x44384f,
    accent: 0xffa24d,
    radius: 4.3,
    interactionRadius: 13,
    orbitRadius: 50,
  },
  {
    id: 'writing',
    label: 'Writing',
    shortLabel: 'Archive',
    position: [-44, -7, 18],
    color: 0x2c2f58,
    accent: 0xb88cff,
    radius: 4.6,
    interactionRadius: 14,
    orbitRadius: 49,
  },
  {
    id: 'contact',
    label: 'Contact',
    shortLabel: 'Comms',
    position: [30, -10, 29],
    color: 0x283741,
    accent: 0x77ffd0,
    radius: 3.8,
    interactionRadius: 13,
    orbitRadius: 43,
  },
] as const;

export const destinationById = Object.fromEntries(
  destinations.map((destination) => [destination.id, destination]),
) as Record<DestinationId, DestinationDefinition>;
