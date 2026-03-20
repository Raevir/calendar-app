import { useState, useRef, useEffect } from 'react';
import { FaXmark } from "react-icons/fa6";
import { Task } from '../../types/taskTypes';
import { GradientBorderWrapper } from '../ui/GradientWrapper';
import { WARNING_COLOR_GRADIENT } from '../../lib/colors';
import { Button } from '../ui/Button';
import { GlassBackground } from '../ui/GlassBackground';
import { formatDisplay } from '../../lib/time';
import { useToast } from "../../contexts/ToastContext";
import {
  FaSquarePen,
  FaClock,
  FaCalendarCheck, 
  FaCalendarXmark
} from 'react-icons/fa6';

interface ImageCropperModalProps {
  hideModal: () => void;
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

  // Remove scroll from main view
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  const loadImageFromClipboard = async () => {
    try {
      const clipboardItems = await navigator.clipboard.read();
      
      for (const item of clipboardItems) {
        if (item.types.includes('image/png') || item.types.includes('image/jpeg')) {
          const blob = await item.getType(item.types.find(type => type.startsWith('image/'))!);
          
          const img = new Image();
          const imageUrl = URL.createObjectURL(blob);
          
          img.onload = () => {
            setOriginalImage(imageUrl);
            setOriginalImageSize({ width: img.width, height: img.height });
          };
          
          img.src = imageUrl;
          return;
        }
      }
      
      showToast('No image found in clipboard', { type: 'error' });
      
    } catch (error) {
      showToast('Failed to read clipboard', { type: 'error' });
    }
  };

  const handleMouseMove = (event: React.MouseEvent) => {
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

  const canvas = document.createElement('canvas');

  canvas.width = cropWidth;
  canvas.height = cropHeight;

  const ctx = canvas.getContext('2d');

  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = originalImage;

  img.onload = () => {
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;

    ctx.drawImage(
      img,
      cropX, cropY, cropWidth, cropHeight,
      0, 0, cropWidth, cropHeight
    );

    const croppedDataUrl = canvas.toDataURL('image/png');

    setSavedCroppedImage(croppedDataUrl);
    setCroppedImages(prev => [croppedDataUrl, ...prev].slice(0, 5));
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

  const closeModal = () => {
    hideModal();
    setZoomLevel(100);
  };

  // Initial image input
  useEffect(() => {
    loadImageFromClipboard();
  }, []);

  // Keyboard input handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closeModal();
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
    <div className="fixed inset-0 bg-black/95 flex items-center justify-center z-50">
      {/* Main Container with two columns */}
      <div className="flex gap-6 max-w-7xl w-full mx-4 h-[90vh]">
        
        {/* Cropper Section - Left Column */}
        <div className="flex-1 bg-gray-900 rounded-lg border border-gray-800 overflow-hidden flex flex-col">
          {/* Header */}
          <div className="p-4 border-b border-gray-800">
            <h2 className="text-lg font-semibold text-white">Crop Image</h2>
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
                  onMouseMove={handleMouseMove}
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
                <span className="text-gray-300">Move mouse to position crop box</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                <span className="text-gray-300">Click to save crop</span>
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
        <div className="w-96 bg-gray-900 rounded-lg border border-gray-800 overflow-hidden flex flex-col">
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
                    onClick={() => {
                      closeModal();
                    }}
                    className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    Apply
                  </button>
                  <button
                    onClick={() => closeModal()
                    }
                    className="flex-1 px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition-colors"
                  >
                    Cancel
                  </button>
                </div>

                {/* Current Crop Preview */}
                <div>
                  <p className="text-sm text-gray-400 mb-3">Current Selection:</p>
                  <div className="flex flex-wrap justify-center my-4 gap-4">
                    <GradientBorderWrapper
                      padding="p-[10px]"
                      variant="rotate"
                      colors={WARNING_COLOR_GRADIENT}
                    >
                      <div
                        className={`flex flex-col relative text-white border border-black bg-gray-950 rounded-lg w-75 h-75`}
                        style={{
                          backgroundImage: savedCroppedImage ? `url(${savedCroppedImage})` : 'none',
                          backgroundSize: 'cover',
                          backgroundPosition: 'center'
                        }}
                      >
                        {/* Header */}
                        <div className="flex px-4 pt-4 justify-between items-start">
                          <div
                            className="
                              inline-block text-2xl font-bold text-white bg-transparent
                              [text-shadow:0px_0px_4px_rgba(0,0,0,0.9),0px_0px_6px_rgba(0,0,0,0.8),1px_1px_2px_rgba(0,0,0,0.9),-1px_-1px_2px_rgba(0,0,0,0.9)]
                              [-webkit-text-stroke:0.8px_black]
                            "
                            style={{
                            }}
                          >
                            {task.title}
                          </div>
                          {task.genre?.icon && (
                            <img
                              src={`/icons/${task.genre.icon}`}
                              alt={task.genre.name}
                              className='w-16 h-16 object-contain'
                            />
                          )}
                        </div>

                        {/* Description */}
                        <div className="px-4">
                          {task.description && (
                            <div className='w-fit text-sm px-2 py-1 text-gray-200 bg-black/60 rounded mt-2 line-clamp-3'>
                              {task.description}
                            </div>
                          )}
                        </div>

                        {/* Category & Genre Selectors */}
                        <div className="flex px-4 flex-col gap-2 mt-auto">
                          {/* Category Select */}
                          <div className="flex justify-end w-full gap-2">
                            <GlassBackground
                              as="div"
                              color="error"
                              className="text-xs text-white px-2 py-1 rounded-lg"
                            >
                              <span className="outline-black">
                                {task.category?.name || 'Uncategorized'}
                              </span>
                            </GlassBackground>
                          </div>
                        </div>

                        {/* Footer */}
                        <div className="mt-2 px-4 pt-2 pb-1 rounded-b-lg">
                          <div className="flex flex-col gap-2">
                            {/* Upper Bar */}
                            <div className="grid grid-cols-5 gap-4">
                              {/* Display mode toggle */}
                              <div className='col-span-1 flex justify-center items-center'>
                                <Button
                                  color='transparent'
                                  glass
                                  size='sm'
                                >
                                  <FaClock />
                                </Button>
                              </div>
                
                              {/* Due Date */}
                              <div className={`
                                col-span-4 flex justify-end items-center
                              `}>
                                {task.due_datetime && (
                                  <GlassBackground
                                    as="div"
                                    color="info"
                                    className="text-xs text-white px-2 py-1 rounded-lg"
                                  >
                                    <span className="outline-black">
                                      {formatDisplay(new Date().toUTCString())}
                                    </span>
                                  </GlassBackground>
                                )}
                              </div>
                            </div>
                
                            {/* Lower Bar */}
                            <div className="grid grid-cols-5 gap-4">
                              {/* Edit Task Button */}
                              <div className='col-span-1 flex justify-center items-center'>
                                <Button
                                  color='transparent'
                                  size='sm'
                                  glass
                                >
                                  <FaSquarePen />
                                </Button>
                              </div>
                
                              {/* Save Task Button */}
                              <div className={`flex justify-center items-center col-span-1`}>
                              </div>
                
                              {/* Background Image Button */}
                              <div className={`flex justify-center items-center col-span-1`}>

                              </div>
                
                              {/* Delete Task Button */}
                              <div className={`flex justify-center items-center col-span-1`}>
                              </div>
                
                              {/* Completion Toggle */}
                              <div className='col-span-1 flex justify-center items-center'>
                                <Button
                                  color={task.completed_datetime ? 'success' : 'info'}
                                  glass
                                  size='sm'
                                >
                                  {task.completed_datetime
                                    ? <FaCalendarCheck/>
                                    : <FaCalendarXmark/>
                                  }
                                </Button>
                              </div>
                            </div>
                          </div>
                        </div>
                      {/* Pagination Dots */}
                      <div className="flex justify-center items-center gap-2 pb-1">
                        <Button
                          color='primary'
                          glass
                          className='rounded-full p-1'
                        />
                        <Button
                          color='transparent'
                          glass
                          className='rounded-full p-1'
                        />
                      </div>
                      </div>
                    </GradientBorderWrapper>
                  </div>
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
                  <p className="text-sm">Click on the image to create your first crop</p>
                </div>
              </div>
            )}
          </div>
        </div>
  
        {/* Close Button */}
        <button
          onClick={closeModal}
          className="absolute top-12 right-4 text-gray-400 hover:text-white transition-colors"
          aria-label="Close modal"
        >
          <FaXmark className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
};
