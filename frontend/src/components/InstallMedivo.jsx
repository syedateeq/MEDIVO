import { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { isNativePlatform } from '../utils/nativeNotifications';
import { useAuth } from '../context/AuthContext';

const APK_PATH = '/downloads/medivo-latest.apk';
const META_PATH = '/downloads/apk-meta.json';
const DISMISS_KEY = 'medivo_install_banner_dismissed';

const COPY = {
  en: {
    bannerTitle: 'Get the MEDIVO Android App',
    bannerSub: 'Reliable medicine alarms & hands-free voice reminders',
    installBtn: 'Install MEDIVO',
    modalTitleAndroid: 'Installing MEDIVO on Android',
    modalTitleDesktop: 'Install MEDIVO on Your Android Phone',
    downloadingNote: 'Your download (MEDIVO.apk) has started!',
    androidSteps: [
      'Open your Downloads folder or tap the MEDIVO.apk notification when finished.',
      'If Android asks for permission, tap Settings and enable "Allow from this source".',
      'Tap Install, then open MEDIVO and allow Notifications & Microphone.',
    ],
    desktopScan: 'Scan this QR code with your Android phone camera to download MEDIVO directly:',
    desktopOr: 'Or download the APK here and transfer it to your Android phone:',
    downloadApk: 'Download MEDIVO.apk',
    downloadAgain: 'Download Again',
    copyLink: 'Copy Link',
    copied: 'Copied!',
    close: 'Close',
  },
  hi: {
    bannerTitle: 'MEDIVO Android ऐप डाउनलोड करें',
    bannerSub: 'सटीक दवा अलार्म और हैंड्स-फ़्री वॉइस रिमाइंडर',
    installBtn: 'Install MEDIVO',
    modalTitleAndroid: 'Android पर MEDIVO इंस्टॉल करें',
    modalTitleDesktop: 'अपने Android फ़ोन पर MEDIVO इंस्टॉल करें',
    downloadingNote: 'आपका डाउनलोड (MEDIVO.apk) शुरू हो गया है!',
    androidSteps: [
      'डाउनलोड पूरा होने पर Downloads फ़ोल्डर खोलें या MEDIVO.apk नोटिफ़िकेशन पर टैप करें।',
      'यदि Android अनुमति मांगे, तो Settings पर टैप करें और "Allow from this source" चालू करें।',
      'Install पर टैप करें, फिर MEDIVO खोलें और Notifications व Microphone की अनुमति दें।',
    ],
    desktopScan: 'अपने Android फ़ोन कैमरे से यह QR कोड स्कैन करें:',
    desktopOr: 'या यहाँ से APK डाउनलोड करके अपने Android फ़ोन में भेजें:',
    downloadApk: 'MEDIVO.apk डाउनलोड करें',
    downloadAgain: 'फिर से डाउनलोड करें',
    copyLink: 'लिंक कॉपी करें',
    copied: 'कॉपी हो गया!',
    close: 'बंद करें',
  },
  te: {
    bannerTitle: 'MEDIVO Android యాప్ పొందండి',
    bannerSub: 'ఖచ్చితమైన మందుల అలారాలు & హ్యాండ్స్-ఫ్రీ వాయిస్ రిమైండర్లు',
    installBtn: 'Install MEDIVO',
    modalTitleAndroid: 'Android లో MEDIVO ఇన్‌స్టాల్ చేయడం',
    modalTitleDesktop: 'మీ Android ఫోన్‌లో MEDIVO ఇన్‌స్టాల్ చేయండి',
    downloadingNote: 'మీ డౌన్‌లోడ్ (MEDIVO.apk) ప్రారంభమైంది!',
    androidSteps: [
      'డౌన్‌లోడ్ పూర్తయ్యాక Downloads ఫోల్డర్ తెరవండి లేదా MEDIVO.apk నోటిఫికేషన్‌పై నొక్కండి.',
      'Android అనుమతి అడిగితే, Settings నొక్కి "Allow from this source" ఆన్ చేయండి.',
      'Install పై నొక్కి, MEDIVO తెరిచి Notifications మరియు Microphone అనుమతి ఇవ్వండి.',
    ],
    desktopScan: 'మీ Android ఫోన్ కెమెరాతో ఈ QR కోడ్‌ని స్కాన్ చేయండి:',
    desktopOr: 'లేదా ఇక్కడి నుండి APK డౌన్‌లోడ్ చేసి మీ Android ఫోన్‌కు పంపండి:',
    downloadApk: 'MEDIVO.apk డౌన్‌లోడ్ చేయండి',
    downloadAgain: 'మళ్ళీ డౌన్‌లోడ్ చేయండి',
    copyLink: 'లింక్ కాపీ చేయండి',
    copied: 'కాపీ అయింది!',
    close: 'మూసివేయండి',
  },
};

function triggerApkDownload(apkUrl) {
  const link = document.createElement('a');
  link.href = apkUrl;
  link.setAttribute('download', 'MEDIVO.apk');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default function InstallMedivo({ dismissible = false, compact = false }) {
  const { language } = useAuth();
  const c = COPY[language] || COPY.en;

  const [dismissed, setDismissed] = useState(
    dismissible && sessionStorage.getItem(DISMISS_KEY) === '1'
  );
  const [showModal, setShowModal] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [apkMeta, setApkMeta] = useState(null);
  const [copied, setCopied] = useState(false);

  const native = isNativePlatform();
  const isAndroid = /android/i.test(navigator.userAgent || '');
  const fullApkUrl = `${window.location.origin}${apkMeta?.downloadUrl || APK_PATH}`;
  const downloadHref = apkMeta?.downloadUrl || APK_PATH;

  useEffect(() => {
    if (native) return;
    fetch(META_PATH)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setApkMeta(data);
      })
      .catch(() => {});
  }, [native]);

  useEffect(() => {
    if (!native && showModal && !isAndroid) {
      QRCode.toDataURL(fullApkUrl, {
        width: 200,
        margin: 2,
        color: { dark: '#0d47a1', light: '#ffffff' },
      })
        .then(setQrDataUrl)
        .catch(() => {});
    }
  }, [native, showModal, isAndroid, fullApkUrl]);

  // Do not show inside the installed Android app
  if (native) return null;

  const handleInstallClick = () => {
    if (isAndroid) {
      triggerApkDownload(downloadHref);
    }
    setShowModal(true);
  };

  const handleDismiss = () => {
    sessionStorage.setItem(DISMISS_KEY, '1');
    setDismissed(true);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullApkUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  if (dismissed) return null;

  return (
    <>
      <div
        data-testid="install-medivo-banner"
        style={{
          background: 'linear-gradient(135deg, #1a73e8 0%, #0d47a1 100%)',
          color: 'white',
          padding: compact ? '10px 14px' : '12px 16px',
          borderRadius: compact ? 12 : 0,
          marginBottom: compact ? 16 : 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
          boxShadow: '0 2px 10px rgba(26, 115, 232, 0.25)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: '1 1 200px', textAlign: 'left' }}>
          <span style={{ fontSize: 26, lineHeight: 1 }}>📱</span>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>{c.bannerTitle}</div>
            <div style={{ fontSize: 12, opacity: 0.9 }}>
              {c.bannerSub}
              {apkMeta?.sizeMB ? ` • ${apkMeta.sizeMB} MB` : ''}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <button
            type="button"
            data-testid="install-medivo-btn"
            onClick={handleInstallClick}
            style={{
              background: '#ffffff',
              color: '#0d47a1',
              border: 'none',
              borderRadius: 8,
              padding: '9px 16px',
              fontSize: 14,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
            }}
          >
            📲 {c.installBtn}
          </button>
          {dismissible && (
            <button
              type="button"
              aria-label="Dismiss"
              onClick={handleDismiss}
              style={{
                background: 'rgba(255,255,255,0.2)',
                color: 'white',
                border: 'none',
                borderRadius: 6,
                padding: '6px 9px',
                cursor: 'pointer',
                fontSize: 13,
              }}
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ textAlign: 'left' }}>
            <div className="modal-title" style={{ color: '#0d47a1', display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>📲</span>
              <span>{isAndroid ? c.modalTitleAndroid : c.modalTitleDesktop}</span>
            </div>

            {isAndroid ? (
              <>
                <div className="success-msg" style={{ fontWeight: 600 }}>
                  ✅ {c.downloadingNote}
                </div>
                <ol style={{ paddingLeft: 20, fontSize: 14, lineHeight: 1.7, color: '#333', marginBottom: 16 }}>
                  {c.androidSteps.map((step, i) => (
                    <li key={i} style={{ marginBottom: 6 }}>{step}</li>
                  ))}
                </ol>
                <div style={{ display: 'flex', gap: 10 }}>
                  <a
                    href={downloadHref}
                    download="MEDIVO.apk"
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1, textAlign: 'center' }}
                  >
                    ⬇️ {c.downloadAgain}
                  </a>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setShowModal(false)}
                  >
                    {c.close}
                  </button>
                </div>
              </>
            ) : (
              <>
                <p style={{ fontSize: 14, color: '#444', marginBottom: 12 }}>{c.desktopScan}</p>
                {qrDataUrl && (
                  <div style={{ textAlign: 'center', marginBottom: 12 }}>
                    <img
                      src={qrDataUrl}
                      alt="QR code to download MEDIVO Android APK"
                      style={{ width: 180, height: 180, border: '1px solid #e0e0e0', borderRadius: 10, padding: 6, background: '#fff' }}
                    />
                  </div>
                )}
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 14 }}>
                  <input
                    className="form-input"
                    readOnly
                    value={fullApkUrl}
                    style={{ fontSize: 12, padding: '8px 10px' }}
                  />
                  <button type="button" className="btn btn-outline btn-sm" onClick={handleCopy}>
                    {copied ? c.copied : c.copyLink}
                  </button>
                </div>

                <p style={{ fontSize: 13, color: '#555', marginBottom: 8 }}>{c.desktopOr}</p>
                <ol style={{ paddingLeft: 20, fontSize: 13, lineHeight: 1.6, color: '#555', marginBottom: 16 }}>
                  {c.androidSteps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>

                <div style={{ display: 'flex', gap: 10 }}>
                  <a
                    href={downloadHref}
                    download="MEDIVO.apk"
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1, textAlign: 'center' }}
                  >
                    ⬇️ {c.downloadApk}{apkMeta?.sizeMB ? ` (${apkMeta.sizeMB} MB)` : ''}
                  </a>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setShowModal(false)}
                  >
                    {c.close}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
