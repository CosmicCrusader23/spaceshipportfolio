import './styles/base.css';
import './styles/ui.css';
import './styles/fallback.css';
import { requiredElement } from './utils/dom';

const start = async (): Promise<void> => {
  const { PortfolioApp } = await import('./core/PortfolioApp');
  const app = new PortfolioApp();
  await app.initialize();
};

start().catch((error: unknown) => {
  console.error('The interactive portfolio could not start.', error);
  requiredElement<HTMLElement>('loading-status').textContent = 'The 3D engine could not start on this device.';
  requiredElement<HTMLButtonElement>('loading-fallback').hidden = false;
});
