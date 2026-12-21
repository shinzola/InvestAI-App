import { iconImage } from './pixel/icons';

/** Moeda que salta do elemento clicado: confirma um pagamento ou aporte. */
export function coinPop(target: Element | null) {
  if (!target || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = target.getBoundingClientRect();
  const coin = document.createElement('img');
  coin.src = iconImage('coin').url;
  coin.alt = '';
  coin.width = 32;
  coin.height = 32;
  coin.className = 'coin-pop pixelated';
  coin.style.left = `${box.left + box.width / 2 - 16}px`;
  coin.style.top = `${box.top - 12}px`;
  coin.addEventListener('animationend', () => coin.remove());
  document.body.appendChild(coin);
}
