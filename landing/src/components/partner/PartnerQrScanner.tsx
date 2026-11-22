import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';

interface DetectedCode { rawValue: string; }
interface Detector { detect: (source: HTMLVideoElement) => Promise<DetectedCode[]>; }
interface DetectorConstructor { new(options: { formats: string[] }): Detector; }

interface Props { onScan: (value: string) => void; onClose: () => void; }

export function PartnerQrScanner({ onScan, onClose }: Props) {
  const { t } = useLanguage();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameRef = useRef<number | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let stopped = false;
    const stop = () => {
      stopped = true;
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
    const start = async () => {
      const BarcodeDetectorApi = (window as unknown as { BarcodeDetector?: DetectorConstructor }).BarcodeDetector;
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) { setError(t('partnerDashboard.cameraSecureContext')); return; }
      if (!BarcodeDetectorApi) { setError(t('partnerDashboard.cameraUnsupported')); return; }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (stopped) { stream.getTracks().forEach((track) => track.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
        const detector = new BarcodeDetectorApi({ formats: ['qr_code'] });
        const scan = async () => {
          if (stopped || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            const value = codes[0]?.rawValue;
            if (value) { onScan(value); return; }
          } catch {
            setError(t('partnerDashboard.cameraReadError'));
            stopped = true;
            streamRef.current?.getTracks().forEach((track) => track.stop());
          }
          frameRef.current = requestAnimationFrame(() => void scan());
        };
        frameRef.current = requestAnimationFrame(() => void scan());
      } catch { if (!stopped) setError(t('partnerDashboard.cameraPermissionError')); }
    };
    void start();
    return stop;
  }, [onScan, t]);

  return <div className="partner-qr-scanner"><video ref={videoRef} muted playsInline aria-label={t('partnerDashboard.cameraPreview')} />
    {error && <p role="status">{error}</p>}<button type="button" className="partner-secondary-button" onClick={onClose}>{t('partnerDashboard.closeScanner')}</button></div>;
}
