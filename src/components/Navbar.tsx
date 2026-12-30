import React, { useState } from 'react';
import {
  Heart,
  LayoutGrid,
  Menu,
  Send,
  Tag,
  X,
} from 'lucide-react';
import { ShopSettings } from '../types/wedding';
import { buildTelegramUrl, resolveAssetUrl } from '../utils/storage';
import { KhmerTopRibbon } from './KhmerOrnament';

interface NavbarProps {
  settings: ShopSettings;
  favoritesCount: number;
  onOpenFavorites: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  settings,
  favoritesCount,
  onOpenFavorites,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const telegramUrl = buildTelegramUrl(
    settings.telegramUsername,
    `សួស្តី ${settings.shopName}! ខ្ញុំចង់សាកសួរព័ត៌មានអំពីម៉ូដធៀប និងតម្លៃ។`
  );

  const handleMobileNavClick = (id: string) => {
    setMobileMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <>
      <header className="navbar">
        <KhmerTopRibbon />
        <div className="container navbar-inner">
          <a href="#top" className="brand">
            <img
              src={resolveAssetUrl(
                settings.logoUrl || '/images/logo-ratana.png'
              )}
              alt={settings.shopName}
              className="brand-logo-img"
              width={54}
              height={54}
            />
            <div className="brand-text">
              <span className="brand-title font-moul">{settings.shopName}</span>
              <span className="brand-subtitle">{settings.shopSubtitle}</span>
            </div>
          </a>

          <nav className="nav-links" aria-label="តំណភ្ជាប់សំខាន់ៗ">
            <a href="#catalog" className="nav-link">
              ម៉ូដធៀបទាំងអស់
            </a>
            <a href="#pricing-guide" className="nav-link">
              តារាងតម្លៃ
            </a>
            <a href="#how-to-order" className="nav-link">
              របៀបកុម្ម៉ង់
            </a>
            <a href="#contact" className="nav-link">
              ទំនាក់ទំនង
            </a>
          </nav>

          <div className="nav-actions">
            <button
              type="button"
              className="icon-pill-btn"
              onClick={onOpenFavorites}
              aria-label="មើលម៉ូដពេញចិត្ត"
            >
              <Heart
                size={17}
                color="#7a2631"
                fill={favoritesCount > 0 ? '#7a2631' : 'none'}
              />
              <span className="hide-sm">ពេញចិត្ត</span>
              {favoritesCount > 0 && (
                <span className="fav-count-badge">{favoritesCount}</span>
              )}
            </button>

            <a
              href={telegramUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn-gold btn-sm hide-mobile-order"
            >
              <Send size={15} />
              <span>កុម្ម៉ង់តាម Telegram</span>
            </a>

            <button
              type="button"
              className="icon-pill-btn mobile-menu-toggle"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="បើកម៉ឺនុយ"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="mobile-menu-panel">
            <div className="container mobile-menu-list">
              <button
                type="button"
                className="mobile-menu-item"
                onClick={() => handleMobileNavClick('catalog')}
              >
                ម៉ូដធៀបទាំងអស់
              </button>
              <button
                type="button"
                className="mobile-menu-item"
                onClick={() => handleMobileNavClick('pricing-guide')}
              >
                តារាងតម្លៃសង្ខេប
              </button>
              <button
                type="button"
                className="mobile-menu-item"
                onClick={() => handleMobileNavClick('how-to-order')}
              >
                របៀបកុម្ម៉ង់ធៀប
              </button>
              <button
                type="button"
                className="mobile-menu-item"
                onClick={() => handleMobileNavClick('contact')}
              >
                ព័ត៌មានទំនាក់ទំនង
              </button>
              <div className="mobile-menu-actions">
                <a
                  href={telegramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn-gold btn-sm"
                  onClick={() => setMobileMenuOpen(false)}
                  style={{ flex: 1 }}
                >
                  <Send size={15} />
                  <span>ទំនាក់ទំនង / កុម្ម៉ង់តាម Telegram</span>
                </a>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Smartphone Sticky Bottom Navigation Bar (4 balanced items) */}
      <nav className="mobile-bottom-bar" aria-label="របាររហ័សសម្រាប់ទូរស័ព្ទ">
        <a href="#catalog" className="mobile-bottom-btn">
          <LayoutGrid size={19} />
          <span>ម៉ូដធៀប</span>
        </a>
        <a href="#pricing-guide" className="mobile-bottom-btn">
          <Tag size={19} />
          <span>តារាងតម្លៃ</span>
        </a>
        <button
          type="button"
          className="mobile-bottom-btn"
          onClick={onOpenFavorites}
        >
          <span style={{ position: 'relative', display: 'inline-flex' }}>
            <Heart
              size={19}
              color={favoritesCount > 0 ? '#7a2631' : 'currentColor'}
              fill={favoritesCount > 0 ? '#7a2631' : 'none'}
            />
            {favoritesCount > 0 && (
              <span className="mobile-bottom-badge">{favoritesCount}</span>
            )}
          </span>
          <span>ពេញចិត្ត</span>
        </button>
        <a
          href={telegramUrl}
          target="_blank"
          rel="noreferrer"
          className="mobile-bottom-btn mobile-bottom-cta"
        >
          <Send size={19} />
          <span>កុម្ម៉ង់ Telegram</span>
        </a>
      </nav>
    </>
  );
};
