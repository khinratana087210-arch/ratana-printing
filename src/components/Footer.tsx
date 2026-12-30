import React from 'react';
import { Clock, MapPin, Phone, Send } from 'lucide-react';
import { ShopSettings } from '../types/wedding';
import { buildTelegramUrl, resolveAssetUrl } from '../utils/storage';

interface FooterProps {
  settings: ShopSettings;
}

export const Footer: React.FC<FooterProps> = ({ settings }) => {
  const telegramUrl = buildTelegramUrl(
    settings.telegramUsername,
    `សួស្តី ${settings.shopName}! ខ្ញុំចង់សាកសួរព័ត៌មានអំពីម៉ូដធៀប និងតម្លៃ។`
  );

  return (
    <footer id="contact" className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 14,
                marginBottom: 14,
              }}
            >
              <img
                src={resolveAssetUrl('/images/logo-ratana.png')}
                alt={settings.shopName}
                className="footer-logo-img"
                width={68}
                height={68}
              />
              <div>
                <div
                  className="font-moul"
                  style={{ fontSize: 19, color: '#f2e1bc' }}
                >
                  {settings.shopName}
                </div>
                <div style={{ fontSize: 12.5, color: '#d4ae5e' }}>
                  {settings.shopSubtitle}
                </div>
              </div>
            </div>
            <p
              style={{
                margin: '0 0 16px',
                fontSize: 14,
                color: 'rgba(253,249,242,0.75)',
              }}
            >
              មានទទួលរចនា និងបោះពុម្ពធៀបប្រណិតគ្រប់កម្មវិធី ទាំងធៀបការ ធៀបបុណ្យ
              ធៀបឡើងគេហដ្ឋានថ្មី ធៀបខួបកំណើត និងធៀបឌីជីថល ដោយយកចិត្តទុកដាក់ខ្ពស់លើគុណភាព។
            </p>
            <a
              href={telegramUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn-gold btn-sm"
            >
              <Send size={15} />
              <span>
                Telegram: @
                {settings.telegramUsername
                  .replace(/^https?:\/\/(www\.)?t\.me\//i, '')
                  .replace(/^@/, '')}
              </span>
            </a>
          </div>

          <div>
            <h3 className="footer-heading">ព័ត៌មានទំនាក់ទំនង</h3>
            <div style={{ display: 'grid', gap: 10, fontSize: 14 }}>
              <div
                style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}
              >
                <Phone
                  size={16}
                  color="#d4ae5e"
                  style={{ marginTop: 4, flexShrink: 0 }}
                />
                <span>{settings.phone}</span>
              </div>
              <div
                style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}
              >
                <MapPin
                  size={16}
                  color="#d4ae5e"
                  style={{ marginTop: 4, flexShrink: 0 }}
                />
                <span>{settings.address}</span>
              </div>
              <div
                style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}
              >
                <Clock
                  size={16}
                  color="#d4ae5e"
                  style={{ marginTop: 4, flexShrink: 0 }}
                />
                <span>{settings.workingHours}</span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="footer-heading">តំណភ្ជាប់រហ័ស</h3>
            <div style={{ display: 'grid', gap: 8, fontSize: 14 }}>
              <a href="#catalog">មើលម៉ូដធៀបទាំងអស់</a>
              <a href="#pricing-guide">តារាងតម្លៃសង្ខេប</a>
              <a href="#how-to-order">របៀបកុម្ម៉ង់ធៀប</a>
              <a href={telegramUrl} target="_blank" rel="noreferrer">
                ទំនាក់ទំនងផ្ទាល់តាម Telegram
              </a>
            </div>
          </div>
        </div>

        <div
          style={{
            paddingTop: 20,
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: 10,
            fontSize: 13,
            color: 'rgba(253,249,242,0.58)',
          }}
        >
          <span>© ២០២៦ {settings.shopName} — រក្សាសិទ្ធិគ្រប់យ៉ាង</span>
          <span>
            អត្រាប្តូរប្រាក់យោង៖ 1 USD ≈{' '}
            {settings.exchangeRate.toLocaleString()} ៛
          </span>
        </div>
      </div>
    </footer>
  );
};
