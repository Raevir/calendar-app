import { useState, useRef, useEffect, ChangeEvent } from 'react';
import { FaXmark } from "react-icons/fa6";
import { isTauri } from "../../lib/platform";
import { Task } from '../../types/taskTypes';
import { Button } from '../ui/Button';
import { useToast } from "../../contexts/ToastContext";
import { useData } from "../../contexts/DataContext";
import { TaskCardView } from '../features/TaskCardView';
import { encodeBackground, blobToDataUrl, dataUrlBytes, formatBytes } from "../../lib/imageEncode";
import { useIsPhone } from "../../lib/useIsPhone";
import { describeError } from "../../api/errors";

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

  // Remove scroll from main view
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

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

  return (
    <div className="fixed inset-x-0 bottom-0 top-(--cal-frame-top) bg-black/95 flex items-center justify-center z-[300] max-sm:pt-(--cal-safe-top) max-sm:pb-(--safe-bottom)">
      {/* Main Container: two columns, stacked (and scrolling) on narrow screens */}
      <div className="flex flex-col md:flex-row gap-3 md:gap-6 max-w-7xl w-full mx-2 md:mx-4 h-[calc(90dvh-var(--cal-frame-top))] max-sm:h-[calc(100dvh-var(--cal-frame-top)-var(--cal-safe-top)-var(--safe-bottom)-1rem)] overflow-y-auto md:overflow-visible">

        {/* Cropper Section - Left Column */}
        <div className="md:flex-1 min-h-[65dvh] md:min-h-0 bg-gray-900 rounded-lg border border-gray-800 overflow-hidden flex flex-col">
          {/* Header */}
          <div className="p-4 pr-12 md:pr-4 border-b border-gray-800 flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold text-white mr-auto">Crop Image</h2>
            <label className="text-sm px-3 py-1.5 rounded-lg border border-white/20 text-white hover:bg-white/10 cursor-pointer">
              Choose image…
              <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
            </label>
            <Button onClick={() => loadImageFromClipboard()} color='info' size='sm'>
              Paste
            </Button>
          </div>
  
          {/* Zoom Control */}
          <div className="p-4 border-b border-gray-800">
            <div className="flex items-center gap-4">
              <label className="text-sm font-medium text-gray-300 whitespace-nowrap">
                Zoom: {Math.round(zoomLevel)}%
              </label>

              <input
                type="range"
                min={minZoom}
                max={maxZoom}
                value={zoomLevel}
                onChange={handleZoomChange}
                className="flex-1"
              />

              <Button
                onClick={() => setZoomLevel(100)}
                color='error'
                size='xs'
              >
                Reset
              </Button>

              <Button
                onClick={handleZoomToFit}
                color='info'
                size='xs'
              >
                Fit
              </Button>
            </div>
          </div>
  
          {/* Image Container with Overlay */}
          <div 
            ref={modalContainerRef}
            className="flex-1 p-0 overflow-auto bg-gray-950 relative"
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
                      border: '2px solid #3b82f6',
                      transform: 'translateZ(0)',
                    }}
                  >
                    {/* Corner markers */}
                    <div className="absolute -top-1 -left-1 w-3 h-3 bg-blue-500 rounded-full" />
                    <div className="absolute -top-1 -right-1 w-3 h-3 bg-blue-500 rounded-full" />
                    <div className="absolute -bottom-1 -left-1 w-3 h-3 bg-blue-500 rounded-full" />
                    <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-blue-500 rounded-full" />
                  </div>
                )}
              </div>
            </div>
          </div>
  
          {/* Instructions and navigation hints */}
          <div className="p-4 border-t border-gray-800">
            <div className="flex items-center gap-4 text-sm">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                <span className="text-gray-300">Point to position the crop box</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                <span className="text-gray-300">Click or tap to crop</span>
              </div>
            </div>
            {/* Scroll hint - shows when image is larger than container */}
            <div className="mt-2 text-xs text-gray-500 flex items-center gap-2">
              <span className="text-gray-600">|</span>
              <span>Image: {originalImageSize.width} × {originalImageSize.height}px</span>
              <span className="text-gray-600">|</span>
              <span>Current position (x, y): {overlayBoxPosition.x.toFixed(0)} × {overlayBoxPosition.y.toFixed(0)}px</span>
            </div>
          </div>
        </div>
  
        {/* Preview Section - Right Column */}
        <div className="w-full md:w-[26rem] shrink-0 bg-gray-900 rounded-lg border border-gray-800 overflow-hidden flex flex-col">
          {/* Header */}
          <div className="p-4 border-b border-gray-800">
            <h2 className="text-lg font-semibold text-white">Preview</h2>
          </div>
  
          <div className="flex-1 overflow-auto p-4">
            {savedCroppedImage ? (
              <div className="space-y-6">
                {/* Action Buttons */}
                <div className="flex gap-2">
                  <button
                    onClick={() => closeModal(true)}
                    className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    Apply
                  </button>
                  <button
                    onClick={() => closeModal(false)}
                    className="flex-1 px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition-colors"
                  >
                    Cancel
                  </button>
                </div>

                {/* Current Crop Preview: the file that will be saved, on the card of either layout */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <p className="text-sm text-gray-400">Current Selection:</p>
                    <div role="group" aria-label="Preview layout" className="flex rounded-lg border border-white/15 overflow-hidden text-xs">
                      {(['phone', 'desktop'] as const).map(layout => (
                        <button
                          key={layout}
                          onClick={() => setPreviewLayout(layout)}
                          aria-pressed={previewLayout === layout}
                          className={`px-3 h-8 capitalize cursor-pointer ${previewLayout === layout ? 'bg-sky-600 text-white' : 'text-gray-300 hover:bg-white/10'}`}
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
                    <p className="text-xs text-gray-500 text-center">
                      Saved as {savedImageInfo.width} × {savedImageInfo.height} px · {savedImageInfo.format} · {savedImageInfo.size}
                    </p>
                  )}
                </div>
  
                {/* Crop History */}
                {croppedImages.length > 1 && (
                  <div>
                    <p className="text-sm text-gray-400 mb-3">Recent Crops:</p>
                    <div className="grid grid-cols-3 gap-2">
                      {croppedImages.slice(1, 7).map((img, index) => (
                        <button
                          key={index}
                          className="aspect-square rounded border-2 border-gray-700 overflow-hidden hover:border-blue-500 transition-colors focus:outline-none focus:border-blue-400"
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
              <div className="h-full flex items-center justify-center">
                <div className="text-center text-gray-500">
                  <p className="mb-2">No crop selected yet</p>
                  <p className="text-sm">
                    {originalImage
                      ? 'Click or tap the image to create your first crop'
                      : 'Choose or paste an image to start'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
  
        {/* Close Button */}
        <button
          onClick={() => closeModal(false)}
          className="absolute top-[calc(5dvh+1.25rem)] right-5 max-sm:top-[calc(var(--cal-safe-top)+1.75rem)] md:top-12 md:right-4 z-10 text-gray-400 hover:text-white transition-colors"
          aria-label="Close modal"
        >
          <FaXmark className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
};
