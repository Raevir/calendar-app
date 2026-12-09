import { useState, useRef, useEffect, ChangeEvent } from 'react';
import { FaXmark } from "react-icons/fa6";
import { isTauri } from "../../lib/platform";
import { Task } from '../../types/taskTypes';
import { Button } from '../ui/Button';
import { GradientBorderWrapper } from "../ui/GradientWrapper";
import { parseColors, DEFAULT_COLOR_GRADIENT } from "../../lib/colors";
import { useToast } from "../../contexts/ToastContext";
import { useData } from "../../contexts/DataContext";
import { TaskCardView } from '../features/TaskCardView';
import { encodeBackground, blobToDataUrl, dataUrlBytes, formatBytes } from "../../lib/imageEncode";
import { useIsPhone } from "../../lib/useIsPhone";
import { describeError } from "../../api/errors";
import { useScrollLock } from "../../lib/scrollLock";

const labelClass = "text-xs font-medium text-gray-300";

interface ImageCropperModalProps {
  /** Called when the picker closes; `applied` is false when it was cancelled. */
  hideModal: (applied: boolean) => void;
  task: Task;
  savedCroppedImage: string | null;
  setSavedCroppedImage: React.Dispatch<React.SetStateAction<string | null>>;

}

export function ImageCropperModal({ 
  hideModal,
  task,
  savedCroppedImage,
  setSavedCroppedImage
 } : ImageCropperModalProps) {
  const boxDimension = 300;
  const maxZoom = 200;

  const [minZoom, setMinZoom] = useState(10);
  const [originalImage, setOriginalImage] = useState<string | undefined>(undefined);
  const [originalImageSize, setOriginalImageSize] = useState({ width: 0, height: 0 });
  const [zoomLevel, setZoomLevel] = useState(100);
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  const [overlayBoxPosition, setOverlayBoxPosition] = useState({ x: 0, y: 0 });
  const [croppedImages, setCroppedImages] = useState<string[]>([]);
  
  const modalImageRef = useRef<HTMLImageElement>(null);
  const modalContainerRef = useRef<HTMLDivElement>(null);

  const { showToast } = useToast();
  const { now } = useData();

  // The image when the picker opened; Cancel and Esc go back to it.
  const [initialImage] = useState(savedCroppedImage);

  // The preview shows the card of this screen's layout first; the other is a tap away.
  const isPhone = useIsPhone();
  const [previewLayout, setPreviewLayout] = useState<'phone' | 'desktop'>(isPhone ? 'phone' : 'desktop');

  // Size and format of the crop as it will be uploaded.
  const [savedImageInfo, setSavedImageInfo] = useState<{ width: number; height: number; format: string; size: string } | null>(null);
  useEffect(() => {
    setSavedImageInfo(null);
    if (!savedCroppedImage?.startsWith('data:')) return; // the task's current, already saved image
    const img = new Image();
    img.onload = () => setSavedImageInfo({
      width: img.naturalWidth,
      height: img.naturalHeight,
      format: (savedCroppedImage.match(/^data:image\/(\w+)/)?.[1] ?? 'image').toUpperCase().replace('JPEG', 'JPG'),
      size: formatBytes(dataUrlBytes(savedCroppedImage)),
    });
    img.src = savedCroppedImage;
  }, [savedCroppedImage]);

  // Stop the page behind from scrolling while this is open
  useScrollLock();

  const loadImageFromBlob = (blob: Blob) => {
    const img = new Image();
    const imageUrl = URL.createObjectURL(blob);

    img.onload = () => {
      setOriginalImage(imageUrl);
      setOriginalImageSize({ width: img.width, height: img.height });
    };

    img.src = imageUrl;
  };

  /** `quiet`: when opening the picker, an empty or unreadable clipboard isn't worth an error. */
  const loadImageFromClipboard = async (quiet = false) => {
    try {
      const clipboardItems = await navigator.clipboard.read();

      for (const item of clipboardItems) {
        const type = item.types.find(t => t.startsWith('image/'));
        if (type) {
          loadImageFromBlob(await item.getType(type));
          return;
        }
      }

      if (!quiet) showToast('No image found in clipboard', { type: 'error' });

    } catch (error) {
      if (!quiet) showToast('Failed to read clipboard', { type: 'error' });
    }
  };

  // A picked file: on a phone this opens the photo library or the camera.
  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ''; // allow picking the same file again
    if (file) loadImageFromBlob(file);
  };

  // Mouse: the box follows the pointer. Touch: a tap moves the box there (pointerdown, before
  // the click that crops).
  const handleMouseMove = (event: React.PointerEvent) => {
    if (!modalContainerRef.current || !modalImageRef.current) return;

    const imageRect = modalImageRef.current.getBoundingClientRect();
    
    const mouseX = event.clientX - imageRect.left;
    const mouseY = event.clientY - imageRect.top;
    
    if (mouseX >= 0 && mouseX <= imageRect.width && mouseY >= 0 && mouseY <= imageRect.height) {
      setMousePosition({ x: mouseX, y: mouseY });
      
      const boxX = mouseX - 150;
      const boxY = mouseY - 150;
      
      const constrainedX = Math.max(0, Math.min(boxX, imageRect.width - boxDimension));
      const constrainedY = Math.max(0, Math.min(boxY, imageRect.height - boxDimension));
      
      setOverlayBoxPosition({
        x: constrainedX,
        y: constrainedY
      });
    }
  };

const handleImageClick = () => {
  if (!modalImageRef.current || !originalImage) return;

  const imgElement = modalImageRef.current;

  const rect = imgElement.getBoundingClientRect();

  const naturalWidth = imgElement.naturalWidth;
  const naturalHeight = imgElement.naturalHeight;

  const scaleX = naturalWidth / rect.width;
  const scaleY = naturalHeight / rect.height;

  const cropX = Math.round(overlayBoxPosition.x * scaleX);
  const cropY = Math.round(overlayBoxPosition.y * scaleY);
  const cropWidth = Math.round(boxDimension * scaleX);
  const cropHeight = Math.round(boxDimension * scaleY);

  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = originalImage;

  // Scaled down to what a card can show and compressed (WebP, or JPEG where the browser can't
  // make WebP): a crop of a phone photo would otherwise be a PNG of several MB.
  img.onload = async () => {
    try {
      const blob = await encodeBackground(img, { x: cropX, y: cropY, width: cropWidth, height: cropHeight });
      const croppedDataUrl = await blobToDataUrl(blob);
      setSavedCroppedImage(croppedDataUrl);
      setCroppedImages(prev => [croppedDataUrl, ...prev].slice(0, 5));
    } catch (error) {
      showToast(describeError(error), { type: 'error' });
    }
  };
};

  // Calcualate the min allowed zoom
  useEffect(() => {
    setMinZoom(
      Math.min(
        Math.max(
          (boxDimension / originalImageSize.width) * 100,
          (boxDimension / originalImageSize.height) * 100
        ),
        100
      )
    );
  }, [originalImageSize]);

  const handleZoomChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const newZoom = parseInt(event.target.value);
    setZoomLevel(newZoom);
  };

  const handleZoomToFit = () => {
    const widthZoom = (boxDimension / originalImageSize.width) * 100;
    const heightZoom = (boxDimension / originalImageSize.height) * 100;
    
    const zoomToFit = Math.max(widthZoom, heightZoom);

    setZoomLevel(Math.min(zoomToFit, maxZoom));
    setOverlayBoxPosition({
      x: 0,
      y: 0
    });
  };

  const closeModal = (applied: boolean) => {
    if (!applied) setSavedCroppedImage(initialImage);
    hideModal(applied);
    setZoomLevel(100);
  };

  // Initial image input. Only the desktop app may read the clipboard unasked; browsers allow it
  // only from a user action (the Paste button or Ctrl+V).
  useEffect(() => {
    if (isTauri()) loadImageFromClipboard(true);
  }, []);

  // Keyboard input handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeModal(false);
      }

      else if (e.ctrlKey && e.key === 'v') {
        e.preventDefault();
        e.stopPropagation();
        loadImageFromClipboard();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
    };
  }, []);

  // Styled like the edit form (TaskEditModal): the task's gradient frame around one dark surface,
  // bold headers, small grey labels, thin dividers, glass buttons, the main action bottom right.
  const colors = task.genre ? parseColors(task.genre.colors) : DEFAULT_COLOR_GRADIENT;
  const closeButton = (className: string) => (
    <button type="button" onClick={() => closeModal(false)} title="Close (Esc)" aria-label="Close"
      className={`w-7 h-7 items-center justify-center rounded hover:bg-white/10 cursor-pointer ${className}`}>
      <FaXmark />
    </button>
  );

  return (
    <div
      className="fixed inset-x-0 bottom-0 top-0 z-[300] flex items-start justify-center bg-black/70 p-4 pt-[5dvh] max-sm:p-2 max-sm:pt-[calc(var(--safe-top)+0.5rem)] max-sm:pb-[calc(var(--safe-bottom)+0.5rem)]"
      onMouseDown={(e) => { if (e.target === e.currentTarget) closeModal(false); }}
    >
      <GradientBorderWrapper padding="p-[6px]" colors={colors} className="w-full max-w-7xl">
        {/* Two halves side by side; stacked and scrolling together below the md width. */}
        <div
          role="dialog"
          aria-label="Crop image"
          className="flex flex-col md:flex-row h-[calc(90dvh-14px)] max-sm:h-[calc(100dvh-var(--safe-top)-var(--safe-bottom)-1rem-14px)] overflow-y-auto md:overflow-hidden rounded-lg border border-black bg-gray-950 text-white"
        >
          {/* Cropper */}
          <section className="md:flex-1 min-w-0 min-h-[65dvh] md:min-h-0 flex flex-col">
            <div className="flex flex-wrap items-center gap-2 px-5 pt-4 pb-3 border-b border-white/10">
              <h2 className="mr-auto text-lg font-bold">Crop image</h2>
              <label className="px-2 py-1 text-xs font-medium rounded-md border border-white/20 bg-white/5 hover:bg-white/15 hover:border-white/40 transition-all duration-200 cursor-pointer">
                Choose image…
                <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
              </label>
              <Button type="button" onClick={() => loadImageFromClipboard()} color="transparent" glass size="xs" className="rounded-md">
                Paste
              </Button>
              {/* Stacked on a tablet, the Preview's header with its close button is further down. */}
              {closeButton("max-sm:hidden hidden sm:max-md:flex")}
            </div>

            {/* Zoom */}
            <div className="flex items-center gap-3 px-5 py-3 border-b border-white/10">
              <span className={`${labelClass} w-20 shrink-0`}>Zoom {Math.round(zoomLevel)}%</span>
              <input
                type="range"
                min={minZoom}
                max={maxZoom}
                value={zoomLevel}
                onChange={handleZoomChange}
                aria-label="Zoom"
                className="flex-1 min-w-0 accent-sky-500"
              />
              <Button type="button" onClick={handleZoomToFit} color="transparent" glass size="xs" className="rounded-md">
                Fit
              </Button>
              <Button type="button" onClick={() => setZoomLevel(100)} color="transparent" glass size="xs" className="rounded-md">
                Reset
              </Button>
            </div>

            {/* Image Container with Overlay */}
            <div
              ref={modalContainerRef}
              className="flex-1 p-0 overflow-auto bg-black/40 relative"
              style={{
                minHeight: 0,
              }}
            >
              {/* Inner container that holds the image */}
              <div
                className="relative inline-block"
                style={{
                  minWidth: '100%',
                  minHeight: '100%',
                  display: 'flex',
                  justifyContent: 'flex-start',
                  alignItems: 'flex-start',
                }}
              >
                {/* Image wrapper with actual dimensions */}
                <div
                  className="relative"
                  style={{
                    width: originalImageSize.width * (zoomLevel / 100),
                    height: originalImageSize.height * (zoomLevel / 100),
                    flexShrink: 0,
                  }}
                >
                  <img
                    ref={modalImageRef}
                    src={originalImage}
                    alt="Source"
                    style={{
                      width: '100%',
                      height: '100%',
                      display: 'block',
                      cursor: 'crosshair',
                      objectFit: 'contain',
                    }}
                    onPointerMove={handleMouseMove}
                    onPointerDown={handleMouseMove}
                    onClick={handleImageClick}
                    className="select-none"
                    draggable={false}
                    onLoad={() => {
                      if (modalContainerRef.current) {
                        const container = modalContainerRef.current;
                        const containerWidth = container.clientWidth;
                        const containerHeight = container.clientHeight;
                        const imageWidth = originalImageSize.width * (zoomLevel / 100);
                        const imageHeight = originalImageSize.height * (zoomLevel / 100);

                        container.scrollLeft = Math.max(0, (imageWidth - containerWidth) / 2);
                        container.scrollTop = Math.max(0, (imageHeight - containerHeight) / 2);
                      }
                    }}
                  />

                  {/* Overlay Box */}
                  {mousePosition.x > 0 && mousePosition.y > 0 && (
                    <div
                      className="absolute border-2 border-white shadow-lg pointer-events-none"
                      style={{
                        left: overlayBoxPosition.x,
                        top: overlayBoxPosition.y,
                        width: boxDimension,
                        height: boxDimension,
                        boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.7)',
                        border: '2px solid #38bdf8',
                        transform: 'translateZ(0)',
                      }}
                    >
                      {/* Corner markers */}
                      <div className="absolute -top-1 -left-1 w-3 h-3 bg-sky-400 rounded-full" />
                      <div className="absolute -top-1 -right-1 w-3 h-3 bg-sky-400 rounded-full" />
                      <div className="absolute -bottom-1 -left-1 w-3 h-3 bg-sky-400 rounded-full" />
                      <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-sky-400 rounded-full" />
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* How to use it, and the numbers */}
            <div className="flex flex-col gap-1 px-5 py-3 border-t border-white/10 text-xs text-gray-400">
              <span>Point to place the crop box, then click or tap to crop.</span>
              <span className="text-gray-500">
                Image {originalImageSize.width} × {originalImageSize.height} px · box at {overlayBoxPosition.x.toFixed(0)}, {overlayBoxPosition.y.toFixed(0)}
              </span>
            </div>
          </section>

          {/* Preview */}
          <section className="w-full md:w-[26rem] shrink-0 flex flex-col border-t md:border-t-0 md:border-l border-white/10">
            <div className="flex items-center gap-3 px-5 pt-4 pb-3 border-b border-white/10">
              <h2 className="flex-1 text-lg font-bold">Preview</h2>
              {closeButton("hidden md:flex")}
            </div>

            <div className="flex-1 overflow-auto px-5 py-4">
              {savedCroppedImage ? (
                <div className="space-y-6">
                  {/* Current Crop Preview: the file that will be saved, on the card of either layout */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className={labelClass}>Current selection</span>
                      <div role="group" aria-label="Preview layout" className="flex text-xs rounded-md border border-white/15 overflow-hidden">
                        {(['phone', 'desktop'] as const).map(layout => (
                          <button
                            key={layout}
                            type="button"
                            onClick={() => setPreviewLayout(layout)}
                            aria-pressed={previewLayout === layout}
                            className={`px-2 py-0.5 max-sm:py-1.5 capitalize cursor-pointer ${previewLayout === layout ? 'bg-sky-700' : 'hover:bg-white/10'}`}
                          >
                            {layout}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex justify-center my-4">
                      {/* The phone's card is the screen's width less the list's margins (393 - 24 px). */}
                      <div className={previewLayout === 'phone' ? 'w-[369px] max-w-full' : ''}>
                        <TaskCardView task={task} now={now} imageUrl={savedCroppedImage} layout={previewLayout} />
                      </div>
                    </div>
                    {savedImageInfo && (
                      <p className="text-xs text-gray-400 text-center">
                        Saved as {savedImageInfo.width} × {savedImageInfo.height} px · {savedImageInfo.format} · {savedImageInfo.size}
                      </p>
                    )}
                  </div>

                  {/* Crop History */}
                  {croppedImages.length > 1 && (
                    <div>
                      <span className={`${labelClass} block mb-3`}>Recent crops</span>
                      <div className="grid grid-cols-3 gap-2">
                        {croppedImages.slice(1, 7).map((img, index) => (
                          <button
                            key={index}
                            type="button"
                            className="aspect-square rounded-md border border-white/15 overflow-hidden hover:border-sky-400 transition-colors focus:outline-none focus:border-sky-400"
                            style={{
                              backgroundImage: `url(${img})`,
                              backgroundSize: 'cover',
                              backgroundPosition: 'center'
                            }}
                            onClick={() => setSavedCroppedImage(img)}
                            title="Click to use this crop"
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="h-full flex items-center justify-center py-8">
                  <div className="text-center text-gray-400">
                    <p className="mb-1 text-sm">No crop selected yet</p>
                    <p className="text-xs text-gray-500">
                      {originalImage
                        ? 'Click or tap the image to create your first crop'
                        : 'Choose or paste an image to start'}
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Actions, like the edit form's: Cancel, then Apply bottom right; full width on phones. */}
            <div className="flex items-center gap-2 px-5 py-3 border-t border-white/10">
              <div className="flex-1 max-sm:hidden" />
              <Button type="button" onClick={() => closeModal(false)} color="transparent" glass size="sm"
                className="rounded-md max-sm:flex-1 max-sm:h-11 max-sm:text-base">
                Cancel
              </Button>
              <Button type="button" onClick={() => closeModal(true)} disabled={!savedCroppedImage} color="primary" size="sm"
                title={savedCroppedImage ? undefined : 'Crop the image first'}
                className="rounded-md max-sm:flex-1 max-sm:h-11 max-sm:text-base">
                Apply
              </Button>
            </div>
          </section>
        </div>
      </GradientBorderWrapper>
    </div>
  );
};
