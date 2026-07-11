import type { DestinationId } from '../core/types';
import {
  portfolio,
  type PortfolioAchievement,
  type PortfolioProject,
} from '../data/portfolio';
import {
  createElement,
  requiredElement,
  setDialogOpenState,
  trapFocus,
} from '../utils/dom';

interface ContentPanelCallbacks {
  onPauseChange(paused: boolean): void;
  onOpen?(): void;
  onClose?(): void;
}

type HistoryMode = 'push' | 'replace' | 'none';

export class ContentPanel {
  readonly dialog = requiredElement<HTMLDialogElement>('content-dialog');

  private readonly selector = requiredElement<HTMLElement>('content-selector');
  private readonly body = requiredElement<HTMLElement>('content-body');
  private readonly title = requiredElement<HTMLElement>('content-title');
  private readonly kicker = requiredElement<HTMLElement>('content-kicker');
  private destination: DestinationId = 'home';
  private contentId: string | undefined;
  private previousFocus: HTMLElement | null = null;

  constructor(private readonly callbacks: ContentPanelCallbacks) {
    this.dialog.querySelector<HTMLElement>('[data-close-dialog]')?.addEventListener('click', () => this.close());
    this.dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      this.close();
    });
    this.dialog.addEventListener('keydown', this.onKeyDown);
  }

  get isOpen(): boolean {
    return this.dialog.open;
  }

  open(destination: DestinationId, contentId?: string, historyMode: HistoryMode = 'push'): void {
    this.destination = destination;
    this.contentId = contentId;
    this.render();

    if (!this.dialog.open) {
      this.previousFocus = document.activeElement as HTMLElement | null;
      this.dialog.showModal();
      setDialogOpenState(true);
      this.callbacks.onPauseChange(true);
      this.callbacks.onOpen?.();
      requestAnimationFrame(() => {
        const first = this.selector.querySelector<HTMLElement>('[aria-current="true"]');
        (first ?? this.body).focus();
      });
    }

    if (historyMode !== 'none') this.updateRoute(historyMode);
  }

  close(historyMode: HistoryMode = 'push'): void {
    if (!this.dialog.open) return;
    this.dialog.close();
    setDialogOpenState(false);
    this.callbacks.onPauseChange(false);
    this.callbacks.onClose?.();
    const focusIsVisible = Boolean(
      this.previousFocus &&
      this.previousFocus.isConnected &&
      !this.previousFocus.closest('[inert], [aria-hidden="true"]') &&
      this.previousFocus.getClientRects().length,
    );
    if (focusIsVisible) this.previousFocus!.focus();
    else requiredElement<HTMLButtonElement>('top-menu-button').focus();
    if (historyMode !== 'none') {
      const url = new URL(window.location.href);
      url.searchParams.delete('destination');
      url.searchParams.delete('item');
      history[historyMode === 'replace' ? 'replaceState' : 'pushState']({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }

  private render(): void {
    this.selector.replaceChildren();
    this.body.replaceChildren();
    this.body.append(this.title);
    this.kicker.textContent = `${this.destination[0]!.toUpperCase()}${this.destination.slice(1)}`;

    switch (this.destination) {
      case 'home':
        this.renderHome();
        break;
      case 'about':
        this.renderAbout();
        break;
      case 'projects':
        this.renderProjects();
        break;
      case 'achievements':
        this.renderAchievements();
        break;
      case 'writing':
        this.renderWriting();
        break;
      case 'contact':
        this.renderContact();
        break;
      default:
        this.title.textContent = portfolio.name;
    }
  }

  private renderHome(): void {
    this.title.textContent = portfolio.name;
    const identity = createElement('p', 'content-year', portfolio.identity);
    const bio = createElement('p', 'content-description', portfolio.bio);
    const heading = createElement('h3', undefined, 'Current orbit');
    const teamLine = createElement('p', 'content-note');
    teamLine.append('CTFing with ');
    portfolio.teams.forEach((team, index) => {
      teamLine.append(this.createLink(team.label, team.url));
      if (index < portfolio.teams.length - 1) teamLine.append(' and ');
    });
    const instruction = createElement('p', 'content-note', portfolio.instruction);
    this.body.append(identity, bio, heading, teamLine, instruction);
  }

  private renderAbout(): void {
    this.title.textContent = 'About';
    this.body.append(
      createElement('p', 'content-description', portfolio.bio),
      createElement('h3', undefined, 'Current teams'),
    );
    const links = createElement('div', 'content-links');
    portfolio.teams.forEach((team) => links.append(this.createLink(team.label, team.url)));
    this.body.append(links);
  }

  private renderProjects(): void {
    const selected = portfolio.projects.find((project) => project.id === this.contentId) ?? portfolio.projects[0]!;
    this.contentId = selected.id;
    portfolio.projects.forEach((project, index) => {
      const button = this.createSelectorButton(index, project.title, project.id === selected.id);
      button.addEventListener('click', () => this.open('projects', project.id, 'replace'));
      this.selector.append(button);
    });
    this.renderProject(selected);
  }

  private renderProject(project: PortfolioProject): void {
    this.title.textContent = project.title;
    this.body.append(
      createElement('time', 'content-year', project.year),
      createElement('p', 'content-description', project.description),
      createElement('h3', undefined, 'Technology'),
    );
    const technologies = createElement('ul', 'technology-tags');
    project.technologies.forEach((technology) => technologies.append(createElement('li', undefined, technology)));
    const links = createElement('div', 'content-links');
    links.append(this.createLink('View on GitHub', project.githubUrl));
    if (project.liveUrl) links.append(this.createLink('Open live project', project.liveUrl));
    this.body.append(technologies, links);
  }

  private renderAchievements(): void {
    const selected = portfolio.achievements.find((achievement) => achievement.id === this.contentId);
    portfolio.achievements.forEach((achievement, index) => {
      const button = this.createSelectorButton(index, achievement.title, achievement.id === selected?.id);
      button.addEventListener('click', () => this.open('achievements', achievement.id, 'replace'));
      this.selector.append(button);
    });

    if (selected) {
      this.renderAchievement(selected);
      return;
    }

    this.title.textContent = 'Achievements';
    this.body.append(createElement('p', 'content-description', 'Competition results from the current portfolio.'));
    const list = createElement('ul', 'achievement-content-list');
    portfolio.achievements.forEach((achievement) => {
      const item = createElement('li');
      item.append(createElement('time', undefined, achievement.year), document.createTextNode(achievement.title));
      list.append(item);
    });
    this.body.append(list);
  }

  private renderAchievement(achievement: PortfolioAchievement): void {
    this.title.textContent = achievement.title;
    this.body.append(createElement('time', 'content-year', achievement.year));
    if (achievement.sourceUrl) {
      const links = createElement('div', 'content-links');
      links.append(this.createLink('Open source', achievement.sourceUrl));
      this.body.append(links);
    }
  }

  private renderWriting(): void {
    this.title.textContent = 'Writing';
    this.body.append(createElement('p', 'content-description', portfolio.writingPlaceholder));
    const links = createElement('div', 'content-links');
    links.append(this.createLink('Open writing archive', `${import.meta.env.BASE_URL}posts.html`));
    this.body.append(links);
  }

  private renderContact(): void {
    this.title.textContent = 'Find me';
    this.body.append(createElement('p', 'content-description', 'Open a communications channel.'));
    const links = createElement('div', 'content-links');
    portfolio.social.forEach((social) => links.append(this.createLink(social.label, social.url)));
    this.body.append(links);
  }

  private createSelectorButton(index: number, label: string, current: boolean): HTMLButtonElement {
    const button = createElement('button');
    button.type = 'button';
    button.setAttribute('aria-current', current ? 'true' : 'false');
    button.append(createElement('span', undefined, String(index + 1).padStart(2, '0')), document.createTextNode(label));
    return button;
  }

  private createLink(label: string, url: string): HTMLAnchorElement {
    const link = createElement('a', undefined, label);
    link.href = url;
    if (url.startsWith('http')) {
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
    return link;
  }

  private updateRoute(mode: Exclude<HistoryMode, 'none'>): void {
    const url = new URL(window.location.href);
    url.searchParams.set('destination', this.destination);
    if (this.contentId) url.searchParams.set('item', this.contentId);
    else url.searchParams.delete('item');
    history[mode === 'replace' ? 'replaceState' : 'pushState']({}, '', `${url.pathname}${url.search}${url.hash}`);
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    trapFocus(event, this.dialog);
    if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return;
    const buttons = Array.from(this.selector.querySelectorAll<HTMLButtonElement>('button'));
    if (!buttons.length) return;
    const currentIndex = buttons.findIndex((button) => button.getAttribute('aria-current') === 'true');
    const direction = event.key === 'ArrowDown' ? 1 : -1;
    const nextIndex = (Math.max(0, currentIndex) + direction + buttons.length) % buttons.length;
    event.preventDefault();
    buttons[nextIndex]!.click();
    buttons[nextIndex]!.focus();
  };
}
