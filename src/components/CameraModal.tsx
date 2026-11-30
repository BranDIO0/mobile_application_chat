import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  ImagePlus,
  Loader2,
  RotateCcw,
  SendHorizontal,
  SwitchCamera,
  Trash2,
  X,
} from 'lucide-react';
import { formatFileSize } from '../utils/roomParser';

export interface CapturedPhoto {
  file: File;
  previewUrl: string;
  sizeLabel: string;
}

interface CameraModalProps {
  channelName: string;
  initialCaptured?: CapturedPhoto | null;
  onClose: () => void;
  onSendPhoto: (file: File, captionText?: string) => Promise<void>;
}

/**
 * AC 1 & AC 2: Direct camera capture modal with:
 * - Live camera viewfinder (`getUserMedia`) + front/rear switch (`facingMode`)
 * - Clear error feedback & fallback to gallery / native `<input capture="environment">`
 *   when camera permission is denied or no camera device is available (AC 2)
 * - Photo preview before sending with optional caption text, discard/retake, and send (AC 1)
 */
export function CameraModal({
  channelName,
  initialCaptured = null,
  onClose,
  onSendPhoto,
}: CameraModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const nativeCaptureInputRef = useRef<HTMLInputElement>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [startingCamera, setStartingCamera] = useState<boolean>(!initialCaptured);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [captured, setCaptured] = useState<CapturedPhoto | null>(initialCaptured);
  const [caption, setCaption] = useState<string>('');
  const [sending, setSending] = useState<boolean>(false);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopCameraStream();
      setStartingCamera(true);
      setCameraError(null);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setStartingCamera(false);
        setCameraError(
          'Dein Browser oder Gerät unterstützt keinen direkten Kamerazugriff. Du kannst stattdessen ein Foto aus der Galerie oder Dateiverwaltung auswählen.',
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setStartingCamera(false);
      } catch (err) {
        setStartingCamera(false);
        const errName = err instanceof DOMException ? err.name : '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setCameraError(
            'Kamerazugriff wurde verweigert. Bitte erlaube den Kamerazugriff im Browser oder wähle ein vorhandenes Bild aus der Galerie aus.',
          );
        } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setCameraError(
            'Keine Kamera an diesem Gerät gefunden. Du kannst ein vorhandenes Foto aus deiner Galerie oder Dateiverwaltung auswählen.',
          );
        } else {
          setCameraError(
            'Kamera konnte nicht gestartet werden (ggf. wird sie von einer anderen App verwendet). Nutze bitte die Galerie-Auswahl als Fallback.',
          );
        }
      }
    },
    [stopCameraStream],
  );

  useEffect(() => {
    if (!captured) {
      const t = window.setTimeout(() => {
        void startCamera(facingMode);
      }, 0);
      return () => {
        window.clearTimeout(t);
        stopCameraStream();
      };
    }
    return () => {
      stopCameraStream();
    };
  }, [facingMode, captured, startCamera, stopCameraStream]);

  const handleToggleFacingMode = () => {
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  const handleTakeSnapshot = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    const maxDim = 1280;
    let w = video.videoWidth;
    let h = video.videoHeight;
    if (w > maxDim || h > maxDim) {
      if (w >= h) {
        h = Math.round((h * maxDim) / w);
        w = maxDim;
      } else {
        w = Math.round((w * maxDim) / h);
        h = maxDim;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, w, h);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const now = new Date();
        const stamp = `${now.getHours().toString().padStart(2, '0')}${now.getMinutes().toString().padStart(2, '0')}${now.getSeconds().toString().padStart(2, '0')}`;
        const fileName = `Kamera_${stamp}.jpg`;
        const file = new File([blob], fileName, { type: 'image/jpeg' });
        stopCameraStream();
        setCaptured({
          file,
          previewUrl: dataUrl,
          sizeLabel: formatFileSize(file.size),
        });
      },
      'image/jpeg',
      0.84,
    );
  };

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      stopCameraStream();
      setCaptured({
        file: f,
        previewUrl: typeof reader.result === 'string' ? reader.result : '',
        sizeLabel: formatFileSize(f.size),
      });
    };
    reader.readAsDataURL(f);
  };

  const handleDiscard = () => {
    if (initialCaptured) {
      onClose();
      return;
    }
    setCaptured(null);
    setCaption('');
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!captured || sending) return;
    setSending(true);
    try {
      await onSendPhoto(captured.file, caption.trim() || undefined);
      onClose();
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cam-modal-title"
    >
      <div className="modal-sheet camera-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-handle" aria-hidden />
        <div className="camera-sheet-head">
          <div>
            <h2 id="cam-modal-title" className="modal-title">
              {captured ? 'Foto prüfen & senden' : 'Foto aufnehmen'}
            </h2>
            <div className="modal-sub" style={{ marginTop: 2 }}>
              in {channelName}
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="Kamera schließen"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        {/* Hidden file inputs for native capture & gallery fallback (AC 1 & AC 2) */}
        <input
          ref={nativeCaptureInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          style={{ display: 'none' }}
          onChange={handleFilePicked}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleFilePicked}
        />

        {!captured ? (
          <div className="camera-stage">
            {cameraError ? (
              <div className="camera-fallback-box" role="alert">
                <div className="camera-fallback-icon">
                  <CameraOff size={28} strokeWidth={2} />
                </div>
                <strong>Kamerazugriff nicht verfügbar</strong>
                <p>{cameraError}</p>
                <div className="camera-fallback-actions">
                  <button
                    type="button"
                    className="btn-primary md"
                    onClick={() => galleryInputRef.current?.click()}
                  >
                    <ImagePlus size={18} />
                    <span>Bild aus Galerie / Dateien wählen</span>
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => nativeCaptureInputRef.current?.click()}
                  >
                    <Camera size={18} />
                    <span>Geräte-Kamera öffnen (Fallback)</span>
                  </button>
                  <button
                    type="button"
                    className="toolbar-text-btn"
                    style={{ justifyContent: 'center', color: 'var(--navy)' }}
                    onClick={() => void startCamera(facingMode)}
                  >
                    <RotateCcw size={14} />
                    <span>Kamerazugriff erneut prüfen</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="camera-viewfinder-wrap">
                  <video
                    ref={videoRef}
                    className="camera-video"
                    playsInline
                    muted
                    autoPlay
                  />
                  {startingCamera && (
                    <div className="camera-loading-overlay">
                      <Loader2 size={26} className="spin-icon" />
                      <span>Kamera wird gestartet…</span>
                    </div>
                  )}
                </div>

                <div className="camera-controls-bar">
                  <button
                    type="button"
                    className="camera-side-btn"
                    onClick={() => galleryInputRef.current?.click()}
                    title="Vorhandenes Bild aus Galerie wählen"
                  >
                    <ImagePlus size={18} />
                    <span>Galerie</span>
                  </button>

                  <button
                    type="button"
                    className="camera-shutter-btn"
                    onClick={handleTakeSnapshot}
                    disabled={startingCamera}
                    aria-label="Foto auslösen"
                    title="Foto aufnehmen"
                  >
                    <span className="camera-shutter-inner" />
                  </button>

                  <button
                    type="button"
                    className="camera-side-btn"
                    onClick={handleToggleFacingMode}
                    disabled={startingCamera}
                    title="Kamera wechseln (Front / Rück)"
                  >
                    <SwitchCamera size={18} />
                    <span>Wechseln</span>
                  </button>
                </div>

                <div style={{ textAlign: 'center' }}>
                  <button
                    type="button"
                    className="camera-sim-deny-btn"
                    onClick={() => {
                      stopCameraStream();
                      setCameraError(
                        'Kamerazugriff wurde verweigert (Berechtigung abgelehnt). Du kannst weiterhin ein vorhandenes Bild aus der Galerie oder Dateiverwaltung auswählen.',
                      );
                    }}
                  >
                    Berechtigung verweigert testen (AC 2)
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <form className="camera-preview-form" onSubmit={handleSend}>
            <div className="camera-preview-frame">
              <img src={captured.previewUrl} alt="Aufgenommenes Foto" />
              <div className="camera-preview-meta">
                <span>{captured.file.name}</span>
                <span>{captured.sizeLabel}</span>
              </div>
            </div>

            <div className="field">
              <label htmlFor="cam-caption">Nachricht zum Foto (optional)</label>
              <input
                id="cam-caption"
                type="text"
                placeholder="z. B. Tafelbild aus der Vorlesung…"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                disabled={sending}
                autoFocus
              />
            </div>

            <div className="camera-preview-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={handleDiscard}
                disabled={sending}
              >
                {initialCaptured ? <Trash2 size={17} /> : <RotateCcw size={17} />}
                <span>{initialCaptured ? 'Verwerfen' : 'Neu aufnehmen'}</span>
              </button>
              <button type="submit" className="btn-primary md" disabled={sending}>
                <SendHorizontal size={17} />
                <span>{sending ? 'Sende…' : 'Foto senden'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
