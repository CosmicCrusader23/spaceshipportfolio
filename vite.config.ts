import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { portfolio } from './src/data/portfolio';

const escapeHtml = (value: string): string =>
  value.replace(
    /[&<>'"]/g,
    (character) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[
        character
      ] ?? character,
  );

const externalAttributes = (url: string): string =>
  url.startsWith('http') ? ' target="_blank" rel="noopener noreferrer"' : '';

const withBase = (url: string, base: string): string =>
  url.startsWith('/') && !url.startsWith('//') ? `${base}${url.slice(1)}` : url;

const renderLink = (label: string, url: string): string =>
  `<a href="${escapeHtml(url)}"${externalAttributes(url)}>${escapeHtml(label)}</a>`;

const renderPortfolioFallback = (base: string): string => {
  const teams = portfolio.teams
    .map((team) => renderLink(team.label, team.url))
    .join(' and ');
  const projects = portfolio.projects
    .map(
      (project) => `
        <article class="fallback-project" id="project-${escapeHtml(project.id)}">
          <div class="fallback-heading-row">
            <h3>${escapeHtml(project.title)}</h3>
            <time>${escapeHtml(project.year)}</time>
          </div>
          <p>${escapeHtml(project.description)}</p>
          <p class="technology-list" aria-label="Technologies">${project.technologies.map(escapeHtml).join(' · ')}</p>
          <p class="fallback-links">
            ${renderLink('View on GitHub', project.githubUrl)}
            ${project.liveUrl ? renderLink('Open live project', project.liveUrl) : ''}
          </p>
        </article>`,
    )
    .join('');
  const achievements = portfolio.achievements
    .map(
      (achievement) => `
        <li>
          <span>${escapeHtml(achievement.title)}</span>
          <time>${escapeHtml(achievement.year)}</time>
        </li>`,
    )
    .join('');
  const writing = portfolio.posts.length
    ? `<ul>${portfolio.posts
        .map(
          (post) => `<li><a href="${escapeHtml(withBase(post.url, base))}">${escapeHtml(post.title)}</a><time>${escapeHtml(post.date)}</time><p>${escapeHtml(post.description)}</p></li>`,
        )
        .join('')}</ul>`
    : `<p>${escapeHtml(portfolio.writingPlaceholder)}</p>`;
  const social = portfolio.social
    .map((link) => `<li>${renderLink(link.label, link.url)}</li>`)
    .join('');

  return `
    <header class="fallback-intro" id="home">
      <p class="fallback-orbit-label" aria-hidden="true">Home orbit</p>
      <h1>${escapeHtml(portfolio.name)}</h1>
      <p class="fallback-identity">${escapeHtml(portfolio.identity)}</p>
      <p>${escapeHtml(portfolio.bio)}</p>
      <p>Now — CTFing with ${teams}.</p>
    </header>
    <section id="about" aria-labelledby="about-heading">
      <p class="fallback-orbit-label" aria-hidden="true">01</p>
      <h2 id="about-heading">About</h2>
      <p>${escapeHtml(portfolio.bio)}</p>
      <p>${escapeHtml(portfolio.instruction)}</p>
    </section>
    <section id="projects" aria-labelledby="projects-heading">
      <p class="fallback-orbit-label" aria-hidden="true">02</p>
      <h2 id="projects-heading">Projects</h2>
      <div class="fallback-projects">${projects}</div>
    </section>
    <section id="achievements" aria-labelledby="achievements-heading">
      <p class="fallback-orbit-label" aria-hidden="true">03</p>
      <h2 id="achievements-heading">Achievements</h2>
      <ul class="fallback-achievements">${achievements}</ul>
    </section>
    <section id="writing" aria-labelledby="writing-heading">
      <p class="fallback-orbit-label" aria-hidden="true">04</p>
      <h2 id="writing-heading">Writing</h2>
      ${writing}
      <p><a href="${escapeHtml(`${base}posts.html`)}">Open the writing archive</a></p>
    </section>
    <section id="contact" aria-labelledby="contact-heading">
      <p class="fallback-orbit-label" aria-hidden="true">05</p>
      <h2 id="contact-heading">Find me</h2>
      <ul class="fallback-social">${social}</ul>
    </section>
    <footer><p>${escapeHtml(portfolio.footer)}</p></footer>`;
};

const renderPosts = (base: string): string => {
  if (!portfolio.posts.length) {
    return `<li class="post-empty">${escapeHtml(portfolio.writingPlaceholder)}</li>`;
  }

  return portfolio.posts
    .map(
      (post) => `
        <li class="post-entry">
          <a href="${escapeHtml(withBase(post.url, base))}">${escapeHtml(post.title)}</a>
          <time>${escapeHtml(post.date)}</time>
          <p>${escapeHtml(post.description)}</p>
        </li>`,
    )
    .join('');
};

const renderStructuredData = (): string => {
  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': 'https://portfolio.mycosmic.dev/#website',
        url: 'https://portfolio.mycosmic.dev/',
        name: portfolio.name,
        description: portfolio.bio,
      },
      {
        '@type': 'Person',
        '@id': 'https://portfolio.mycosmic.dev/#person',
        name: 'Edwin Chan',
        alternateName: portfolio.name,
        url: 'https://portfolio.mycosmic.dev/',
        description: portfolio.bio,
        sameAs: portfolio.social
          .filter((link) => link.url.startsWith('http'))
          .map((link) => link.url),
      },
      {
        '@type': 'ItemList',
        name: 'Projects by Cosmic Crusader',
        itemListElement: portfolio.projects.map((project, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          item: {
            '@type': 'SoftwareSourceCode',
            name: project.title,
            description: project.description,
            codeRepository: project.githubUrl,
            ...(project.liveUrl ? { url: project.liveUrl } : {}),
            programmingLanguage: [...project.technologies],
          },
        })),
      },
    ],
  };

  return `<script type="application/ld+json">${JSON.stringify(graph).replace(/</g, '\\u003c')}</script>`;
};

const staticContentPlugin = (): Plugin => {
  let base = '/';

  return {
    name: 'portfolio-static-content',
    configResolved(config) {
      base = config.base;
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html, context) {
        if (context.path.endsWith('/posts.html')) {
          return html.replace('<!--POSTS_CONTENT-->', renderPosts(base));
        }

        if (context.path.endsWith('/') || context.path.endsWith('/index.html')) {
          return html
            .replace('<!--PORTFOLIO_FALLBACK-->', renderPortfolioFallback(base))
            .replace('<!--PORTFOLIO_JSONLD-->', renderStructuredData());
        }

        return html;
      },
    },
  };
};

export default defineConfig({
  // Default GitHub project-site path. The Pages workflow overrides this to `/`
  // because a custom domain is always served from the domain root.
  base: '/spaceshipportfolio/',
  plugins: [staticContentPlugin()],
  build: {
    target: 'es2022',
    sourcemap: true,
    // Three.js and its native postprocessing stay in one lazy 3D chunk.
    // The compressed transfer is ~158 kB; keep the warning budget explicit.
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        posts: resolve(import.meta.dirname, 'posts.html'),
        legacyPost: resolve(import.meta.dirname, 'posts/example-post.html'),
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 4174,
    strictPort: true,
  },
});
