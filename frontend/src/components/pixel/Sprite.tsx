import { clsx } from 'clsx';
import { iconImage, type IconName } from '../../lib/pixel/icons';
import type { PixelImage } from '../../lib/pixel/painter';

/** Ícone de 16×16 ampliado. Use múltiplos de 16 para manter os pixels quadrados. */
export function Icon({ name, size = 32, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <img
      src={iconImage(name).url}
      alt=""
      width={size}
      height={size}
      className={clsx('pixelated shrink-0', className)}
      draggable={false}
    />
  );
}

export function Sprite({ image, scale, className }: { image: PixelImage; scale: number; className?: string }) {
  return (
    <img
      src={image.url}
      alt=""
      width={image.w * scale}
      height={image.h * scale}
      className={clsx('pixelated shrink-0 max-w-none', className)}
      draggable={false}
    />
  );
}
