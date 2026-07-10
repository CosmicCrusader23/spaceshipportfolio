import { describe, expect, it } from 'vitest';
import { destinations, portfolio } from '../data/portfolio';

describe('portfolio content', () => {
  it('contains only the three real linked projects', () => {
    expect(portfolio.projects.map((project) => project.title)).toEqual([
      'MacLiveEngine',
      'IB question bank',
      'DBSMO website',
    ]);
    expect(portfolio.projects.every((project) => project.githubUrl.startsWith('https://github.com/'))).toBe(true);
  });

  it('does not promote the placeholder post as published writing', () => {
    expect(portfolio.posts).toHaveLength(0);
    expect(portfolio.writingPlaceholder).toContain('will land here');
  });

  it('maps every required portfolio destination', () => {
    expect(destinations.map((destination) => destination.id)).toEqual([
      'home',
      'about',
      'projects',
      'achievements',
      'writing',
      'contact',
    ]);
  });
});
