import React from 'react';
import { resolveAssetUrl } from '../utils/storage';

export const KhmerCornerKbach: React.FC<{
  position: 'tl' | 'tr' | 'bl' | 'br';
  size?: number;
}> = ({ position, size = 128 }) => {
  const transforms: Record<'tl' | 'tr' | 'bl' | 'br', string> = {
    tl: 'none',
    tr: 'scaleX(-1)',
    bl: 'scaleY(-1)',
    br: 'scale(-1, -1)',
  };

  return (
    <img
      src={resolveAssetUrl('/images/kbach-corner.png')}
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      className={`khmer-kbach-corner khmer-kbach-${position}`}
      style={{
        width: size,
        height: size,
        transform: transforms[position],
      }}
    />
  );
};

export const KhmerDivider: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <div className={`khmer-divider ${className}`} aria-hidden="true">
    <img
      src={resolveAssetUrl('/images/kbach-divider.png')}
      alt=""
      className="khmer-divider-img"
    />
  </div>
);

export const KhmerTopRibbon: React.FC = () => (
  <div className="khmer-top-ribbon" aria-hidden="true" />
);
