import React, { useState } from 'react';
import type { AppLang } from '../data/i18n';
import { sound } from '../utils/sound';
import { PixelIcon } from './PixelSprite';

interface LandscapeFullscreenCoverProps {
  visible: boolean;
  isManualGuide: boolean;
  supportsFullscreen: boolean;
  lang?: AppLang;
  onEnterFullscreen: () => Promise<{ ok: boolean; reason?: 'unsupported' | 'failed' }>;
  onDismiss: () => void;
}

export const LandscapeFullscreenCover: React.FC<LandscapeFullscreenCoverProps> = ({
  visible,
  isManualGuide,
  supportsFullscreen,
  lang = 'zh',
  onEnterFullscreen,
  onDismiss,
}) => {
  const [fallbackHint, setFallbackHint] = useState(false);

  if (!visible) return null;

  const l = (zh: string, en: string, ja: string) => (lang === 'en' ? en : lang === 'ja' ? ja : zh);
  const canDirectFullscreen = supportsFullscreen && !fallbackHint;

  const handleEnter = async () => {
    sound.play('confirm');
    const res = await onEnterFullscreen();
    if (res.ok) {
      setFallbackHint(false);
    } else {
      setFallbackHint(true);
    }
  };

  return (
    <div
      className="fs-landscape-cover"
      role="dialog"
      aria-modal="true"
      aria-label={l('横屏全屏提示', 'Landscape Fullscreen Tip', '横画面フルスクリーン案内')}
    >
      <div className="fs-landscape-card">
        <div className="fs-landscape-head">
          <span className="fs-landscape-badge">
            <PixelIcon name="fullscreen" size={12} />
            <span>
              {isManualGuide
                ? l('全屏显示指引', 'Fullscreen Guide', 'フルスクリーン案内')
                : l('检测到横屏模式', 'Landscape Detected', '横画面を検出')}
            </span>
          </span>
          <button
            type="button"
            className="lcd-mini-close"
            onClick={() => {
              sound.play('cancel');
              setFallbackHint(false);
              onDismiss();
            }}
          >
            {l('跳过', 'Skip', 'スキップ')}
          </button>
        </div>

        <h3 className="fs-landscape-title">
          {canDirectFullscreen
            ? l('建议开启浏览器全屏游玩', 'Play in Browser Fullscreen', 'フルスクリーンでのプレイを推奨')
            : l('开启全屏获得完整掌机视野', 'Go Fullscreen for Full Handheld View', 'フルスクリーンで広い視野を確保')}
        </h3>

        {canDirectFullscreen ? (
          <p className="fs-landscape-desc">
            {l(
              '已检测到当前为横屏界面！开启全屏模式可隐藏浏览器地址栏与工具栏，获得完整宽屏 3D 像素视野与更顺手的摇杆操作。',
              'Landscape mode detected! Enter fullscreen to hide the browser bar for a widescreen 3D pixel view and smoother stick controls.',
              '横画面モードを検出しました！フルスクリーンでブラウザバーを隠し、ワイドな3Dピクセル視野と快適な操作を楽しめます。',
            )}
          </p>
        ) : (
          <div className="fs-landscape-ios-tip">
            <p>
              {l(
                '当前浏览器暂不支持网页一键全屏（如 iOS Safari），推荐用以下任一方式获得真全屏体验：',
                'This browser does not support 1-tap web fullscreen (e.g. iOS Safari). Try either option for true fullscreen:',
                'このブラウザはワンタップ全画面に未対応（iOS Safariなど）です。以下の方法をお試しください：',
              )}
            </p>
            <ul>
              <li>
                {lang === 'zh' ? (
                  <>轻点地址栏左侧 <strong>「AA / 大小」</strong> → 选择 <strong>「隐藏工具栏」</strong></>
                ) : lang === 'ja' ? (
                  <>アドレスバー左の <strong>「ぁあ / AA」</strong> → <strong>「ツールバーを非表示」</strong> を選択</>
                ) : (
                  <>Tap <strong>"AA"</strong> on the address bar → select <strong>"Hide Toolbar"</strong></>
                )}
              </li>
              <li>
                {lang === 'zh' ? (
                  <>或点击底部 <strong>「分享」</strong> → <strong>「添加到主屏幕」</strong> 以独立掌机 App 启动</>
                ) : lang === 'ja' ? (
                  <>または下部の <strong>「共有」</strong> → <strong>「ホーム画面に追加」</strong> でアプリ起動</>
                ) : (
                  <>Or tap <strong>"Share"</strong> → <strong>"Add to Home Screen"</strong> to launch as a standalone app</>
                )}
              </li>
            </ul>
          </div>
        )}

        <div className="fs-landscape-actions">
          {canDirectFullscreen ? (
            <>
              <button
                type="button"
                className="fs-landscape-btn is-primary"
                onClick={handleEnter}
              >
                <PixelIcon name="fullscreen" size={14} />
                <span>{l('一键进入横屏全屏', 'Enter Fullscreen', 'フルスクリーンにする')}</span>
              </button>
              <button
                type="button"
                className="fs-landscape-btn"
                onClick={() => {
                  sound.play('cancel');
                  onDismiss();
                }}
              >
                {l('暂不开启，继续游玩', 'Not Now, Keep Playing', '今はしない')}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="fs-landscape-btn is-primary"
              onClick={() => {
                sound.play('confirm');
                setFallbackHint(false);
                onDismiss();
              }}
            >
              {l('我知道了，继续游玩', 'Got It, Continue', 'OK・続ける')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
