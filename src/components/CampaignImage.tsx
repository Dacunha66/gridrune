// An uploaded campaign picture (world, mission, opponent), positioned like in the editor. A small part of its own,
// so the avatar and the shop can show campaign pictures without loading the whole campaign screen.
import type { ImageRef } from '../game/campaign';
import { imageUrl } from '../game/catalog';
import { DesignImage } from './DesignArt';

export function CampaignImage({ img, className = '' }: { img: ImageRef | null; className?: string }) {
  const src = img ? imageUrl(img.id) : undefined;
  if (!img || !src) return null;
  return <div className={`c-img ${className}`} aria-hidden="true"><DesignImage src={src} fit={img.fit} /></div>;
}
