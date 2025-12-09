
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { fileToBase64, editImage } from './services/geminiService';
import { Loader } from './components/Loader';
import { UploadCloudIcon, Wand2Icon, DownloadIcon, XIcon, FileImageIcon, Trash2Icon, ArrowLeftRightIcon, HistoryIcon, BookmarkIcon, SunIcon, ContrastIcon, RotateCcwIcon, MoveIcon, BrushIcon, EraserIcon, LayersIcon, ChevronDownIcon, ChevronRightIcon, SlidersIcon, EyeIcon, ZoomInIcon, ZoomOutIcon, RepeatIcon, GridIcon } from './components/icons';

const dataUrlToFile = async (dataUrl: string, filename: string): Promise<File> => {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return new File([blob], filename, { type: blob.type });
};

type Tool = 'move' | 'brush' | 'zoom-in' | 'zoom-out';

const PROMPT_LIBRARY = [
    {
      id: 'cyberpunk',
      src: 'https://png.pngtree.com/png-vector/20250501/ourmid/pngtree-formal-suit-with-tie-png-image_16169869.png',
      label: 'Cyberpunk',
      prompt: 'add businessman wearing a navy blue business suit, white dress shirt, and diagonal striped tie in navy and light blue colors. Studio photography with clean white background, front-facing formal pose, professional business attire, high-quality commercial photography style, sharp focus on clothing details, corporate ID photo format, passport-style composition with shoulders and upper torso visible, neutral lighting, business professional aesthetic.'
    },
    {
      id: 'watercolor',
      src: 'https://images.unsplash.com/photo-1541963463532-d68292c34b19?auto=format&fit=crop&w=60&q=80',
      label: 'Watercolor',
      prompt: 'soft watercolor painting style, pastel colors, artistic, dreamy atmosphere, fluid strokes'
    },
    {
      id: 'sketch',
      src: 'https://images.unsplash.com/photo-1515462277126-2dd0c162007a?auto=format&fit=crop&w=60&q=80',
      label: 'Sketch',
      prompt: 'pencil sketch style, black and white, rough charcoal lines, artistic shading'
    },
    {
      id: 'nature',
      src: 'https://images.unsplash.com/photo-1472214103451-9374bd1c798e?auto=format&fit=crop&w=60&q=80',
      label: 'Nature',
      prompt: 'lush nature style, vibrant greenery, natural lighting, photorealistic landscape'
    },
    {
        id: 'studio',
        src: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=60&q=80',
        label: 'Studio',
        prompt: 'professional studio lighting, high contrast, dramatic shadows, sharp focus, 4k'
    },
    {
        id: 'architecture',
        src: 'https://images.unsplash.com/photo-1487958449943-2429e8be8625?auto=format&fit=crop&w=60&q=80',
        label: 'Modern',
        prompt: 'modern architectural style, geometric shapes, clean lines, minimalist, concrete and glass'
    },
    {
        id: 'vintage',
        src: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=60&q=80',
        label: 'Vintage',
        prompt: 'vintage film look, grain, sepia tones, 1980s aesthetic, nostalgic atmosphere'
    },
    {
        id: 'oilpaint',
        src: 'https://images.unsplash.com/photo-1579783902614-a3fb39279c15?auto=format&fit=crop&w=60&q=80',
        label: 'Oil Paint',
        prompt: 'classic oil painting style, textured canvas, thick brushstrokes, impressionist technique'
    }
  ];

const App = () => {
  const [originalImageFile, setOriginalImageFile] = useState<File | null>(null);
  const [originalImagePreview, setOriginalImagePreview] = useState<string | null>(null);
  const [editedImagePreview, setEditedImagePreview] = useState<string | null>(null);
  const [prompt, setPrompt] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [promptImageFile, setPromptImageFile] = useState<File | null>(null);
  const [promptImagePreview, setPromptImagePreview] = useState<string | null>(null);

  const [isDownloadModalOpen, setIsDownloadModalOpen] = useState<boolean>(false);
  const [downloadFilename, setDownloadFilename] = useState<string>('');
  const [downloadQuality, setDownloadQuality] = useState<number>(95);
  
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushSize, setBrushSize] = useState(40);
  const [activeTool, setActiveTool] = useState<Tool>('move');
  
  // Zoom State
  const [zoomLevel, setZoomLevel] = useState<number>(1); // 1 = 100%
  const [imageDimensions, setImageDimensions] = useState<{ width: number; height: number } | null>(null);


  const [brightness, setBrightness] = useState<number>(100);
  const [contrast, setContrast] = useState<number>(100);

  const [promptHistory, setPromptHistory] = useState<string[]>([]);
  const [savedPrompts, setSavedPrompts] = useState<string[]>([]);
  
  // Accordion states
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    adjustments: true,
    history: false,
    reference: false,
    library: true,
  });

  const toggleSection = (section: string) => {
    setOpenSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const promptImageInputRef = useRef<HTMLInputElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    try {
      const storedHistory = localStorage.getItem('promptHistory');
      if (storedHistory) {
        setPromptHistory(JSON.parse(storedHistory));
      }
      const storedSaved = localStorage.getItem('savedPrompts');
      if (storedSaved) {
        setSavedPrompts(JSON.parse(storedSaved));
      }
    } catch (e) {
      console.error("Failed to parse prompts from localStorage", e);
    }
  }, []);

  const updatePromptHistory = useCallback((newHistory: string[]) => {
    setPromptHistory(newHistory);
    localStorage.setItem('promptHistory', JSON.stringify(newHistory));
  }, []);

  const updateSavedPrompts = useCallback((newSaved: string[]) => {
    setSavedPrompts(newSaved);
    localStorage.setItem('savedPrompts', JSON.stringify(newSaved));
  }, []);

  const clearMask = useCallback(() => {
    const canvas = maskCanvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, []);

  const handleFile = (file: File) => {
    setOriginalImageFile(file);
    setEditedImagePreview(null);
    setError(null);
    clearMask();
    setZoomLevel(1); // Reset zoom on new file
    setImageDimensions(null);

    const reader = new FileReader();
    reader.onloadend = () => {
      setOriginalImagePreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      handleFile(file);
    }
  };
  
  const handlePromptImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setPromptImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPromptImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
  };

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      handleFile(file);
    }
  };

  const triggerFileSelect = () => fileInputRef.current?.click();

  const getFilteredImageAsBase64 = useCallback((): Promise<{ mimeType: string; data: string }> => {
    return new Promise((resolve, reject) => {
      if (!originalImagePreview) {
        return reject(new Error("Original image preview not available."));
      }
      if (brightness === 100 && contrast === 100) {
        const [header, data] = originalImagePreview.split(',');
        const mimeType = header.match(/:(.*?);/)?.[1] || 'application/octet-stream';
        return resolve({ mimeType, data });
      }
  
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return reject(new Error('Could not get canvas context'));
        }
        ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`;
        ctx.drawImage(img, 0, 0);
  
        const dataUrl = canvas.toDataURL('image/png');
        const [, data] = dataUrl.split(',');
        resolve({ mimeType: 'image/png', data });
      };
      img.onerror = (err) => reject(new Error(`Image load error: ${err}`));
      img.src = originalImagePreview;
    });
  }, [originalImagePreview, brightness, contrast]);

  const handleGenerate = useCallback(async () => {
    if (!originalImageFile || !prompt) {
      setError('Please select an image and enter a text prompt.');
      return;
    }
    if (!originalImagePreview) {
      setError('Image preview is not available.');
      return;
    }

    if (prompt && prompt.trim().length > 0) {
        const newHistory = [prompt, ...promptHistory.filter(p => p !== prompt)].slice(0, 15);
        updatePromptHistory(newHistory);
    }
  
    setIsLoading(true);
    setError(null);
  
    try {
      const imageToSend = await getFilteredImageAsBase64();
      
      let promptImage: { mimeType: string; data: string } | null = null;
      if (promptImageFile) {
        promptImage = await fileToBase64(promptImageFile);
      }
      let maskBase64: string | null = null;

      const drawnMaskCanvas = maskCanvasRef.current;
      const isMaskDrawn = drawnMaskCanvas ?
          new Uint32Array(drawnMaskCanvas.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, drawnMaskCanvas.width, drawnMaskCanvas.height).data.buffer).some(color => color !== 0)
          : false;

      if (isMaskDrawn && drawnMaskCanvas) {
          // Simply convert the current mask canvas to base64, as it is now guaranteed to be same res as image
          maskBase64 = drawnMaskCanvas.toDataURL('image/png').split(',')[1];
      }
  
      const editedImageUrl = await editImage(imageToSend.data, imageToSend.mimeType, prompt, promptImage, maskBase64);
      setEditedImagePreview(editedImageUrl);
  
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
      setError(errorMessage);
      setEditedImagePreview(null);
    } finally {
      setIsLoading(false);
    }
  }, [originalImageFile, originalImagePreview, prompt, promptImageFile, promptHistory, updatePromptHistory, getFilteredImageAsBase64]);

  const handleReset = () => {
    setOriginalImageFile(null);
    setOriginalImagePreview(null);
    setEditedImagePreview(null);
    setPrompt('');
    setError(null);
    setIsLoading(false);
    setPromptImageFile(null);
    setPromptImagePreview(null);
    setBrightness(100);
    setContrast(100);
    clearMask();
    setZoomLevel(1);
    setImageDimensions(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (promptImageInputRef.current) {
        promptImageInputRef.current.value = '';
    }
    setActiveTool('move');
  };
  
  const handleResetAdjustments = () => {
    setBrightness(100);
    setContrast(100);
  };

  const handleContinueEditing = async () => {
    if (!editedImagePreview) return;

    setIsLoading(true);
    setError(null);
    
    try {
      const newFileName = `edited-${Date.now()}.png`;
      const newFile = await dataUrlToFile(editedImagePreview, newFileName);
      
      setOriginalImageFile(newFile);
      setOriginalImagePreview(editedImagePreview);
      
      setEditedImagePreview(null);
      setPrompt('');
      clearMask();
      handleResetAdjustments();
      
      // Zoom and Dimensions will be re-set when the new image triggers handleImageLoad
      
    } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
        setError(`Failed to process image for further editing: ${errorMessage}`);
    } finally {
        setIsLoading(false);
    }
  };

  const openDownloadModal = () => {
    if (!editedImagePreview) return;
    const baseName = originalImageFile?.name.split('.').slice(0, -1).join('.') || 'image';
    setDownloadFilename(`edited-${baseName}`);
    setIsDownloadModalOpen(true);
  };

  const closeDownloadModal = () => {
    setIsDownloadModalOpen(false);
  };

  const handleDownload = () => {
    if (!editedImagePreview || !downloadFilename) return;

    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);

      const dataUrl = canvas.toDataURL('image/jpeg', downloadQuality / 100);
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `${downloadFilename}.jpeg`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      closeDownloadModal();
    };
    img.src = editedImagePreview;
  };

  const handleImageLoad = useCallback((e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    const { naturalWidth, naturalHeight } = img;
    setImageDimensions({ width: naturalWidth, height: naturalHeight });
    
    const canvas = maskCanvasRef.current;
    if (canvas) {
        // Set canvas to internal resolution of image
        canvas.width = naturalWidth;
        canvas.height = naturalHeight;
    }
  }, []);

  const handleZoomIn = () => setZoomLevel(prev => Math.min(prev + 0.25, 4));
  const handleZoomOut = () => setZoomLevel(prev => Math.max(prev - 0.25, 0.1));

  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        if (e.deltaY < 0) {
            setZoomLevel(prev => Math.min(prev + 0.1, 4));
        } else {
            setZoomLevel(prev => Math.max(prev - 0.1, 0.1));
        }
    }
  }, []);

  const getCoords = (e: React.MouseEvent<HTMLCanvasElement>): [number, number] | null => {
    const canvas = maskCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    
    // Map visual coordinates to canvas internal resolution
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    
    return [x, y];
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (activeTool !== 'brush') return;
    setIsDrawing(true);
    const coords = getCoords(e);
    if (!coords) return;
    const [x, y] = coords;
    const ctx = maskCanvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.beginPath();
      ctx.moveTo(x, y);
    }
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    const ctx = maskCanvasRef.current?.getContext('2d');
    if(ctx) ctx.beginPath();
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing || activeTool !== 'brush') return;
    const coords = getCoords(e);
    if (!coords) return;
    const [x, y] = coords;

    const ctx = maskCanvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.lineTo(x, y);
      ctx.strokeStyle = 'rgba(236, 72, 153, 0.7)';
      ctx.lineWidth = brushSize; // Note: Brush size might need scaling relative to image size vs screen size preference
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y);
    }
  };

  // Adjust cursor size to visual scale or keep logical size? 
  // For professional tools, brush size usually refers to pixels on image.
  // We need to visually scale the cursor so it matches what will be drawn.
  // If brushSize is 40px (on image), and zoom is 0.5, visual cursor should be 20px.
  const visualBrushSize = brushSize * zoomLevel;
  const cursorSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${visualBrushSize}" height="${visualBrushSize}" viewBox="0 0 ${visualBrushSize} ${visualBrushSize}"><circle cx="${visualBrushSize / 2}" cy="${visualBrushSize / 2}" r="${visualBrushSize / 2 - 1}" fill="rgba(255,255,255,0.3)" stroke="white" stroke-width="2"/></svg>`;
  const cursorUrl = `url('data:image/svg+xml;base64,${btoa(cursorSvg)}') ${visualBrushSize / 2} ${visualBrushSize / 2}, auto`;


  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeDownloadModal();
      }
    };
    if (isDownloadModalOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDownloadModalOpen]);

  const handleApplyPrompt = (promptToApply: string) => {
    setPrompt(promptToApply);
  };

  const handleLibraryPrompt = (libraryPrompt: string) => {
      if (prompt) {
          // Check if it already ends with a comma
          const separator = prompt.trim().endsWith(',') ? ' ' : ', ';
          setPrompt(`${prompt.trim()}${separator}${libraryPrompt}`);
      } else {
          setPrompt(libraryPrompt);
      }
  };

  const handleSavePrompt = (promptToSave: string) => {
    if (!savedPrompts.includes(promptToSave)) {
      const newSaved = [promptToSave, ...savedPrompts];
      updateSavedPrompts(newSaved);
    }
  };

  // --- UI Components ---

  const renderTopBar = () => (
    <div className="h-9 bg-[#3a3a3a] border-b border-[#222] flex items-center justify-between px-3 text-[#d6d6d6] select-none flex-shrink-0 z-30">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 font-bold text-white tracking-wide mr-2">
          <Wand2Icon className="w-4 h-4 text-indigo-400" />
          <span className="text-xs">Desco Pro</span>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-gray-300">
          <span className="hover:bg-[#555] px-2 py-0.5 rounded cursor-pointer">File</span>
          <span className="hover:bg-[#555] px-2 py-0.5 rounded cursor-pointer">Edit</span>
          <span className="hover:bg-[#555] px-2 py-0.5 rounded cursor-pointer">Image</span>
          <span className="hover:bg-[#555] px-2 py-0.5 rounded cursor-pointer">View</span>
          <span className="hover:bg-[#555] px-2 py-0.5 rounded cursor-pointer">Window</span>
          <span className="hover:bg-[#555] px-2 py-0.5 rounded cursor-pointer">Help</span>
        </div>
      </div>
      <div className="flex items-center gap-4 text-xs">
         {originalImageFile && (
             <div className="flex items-center gap-2 bg-[#222] px-2 py-0.5 rounded border border-[#444]">
                 <span className="text-gray-400 max-w-[150px] truncate">{originalImageFile.name}</span>
                 <span className="text-gray-600">|</span>
                 <span className="text-gray-300">{Math.round(zoomLevel * 100)}%</span>
             </div>
         )}
         <div className="flex gap-1">
            <button onClick={handleZoomOut} className="p-1 hover:bg-[#555] rounded"><ZoomOutIcon className="w-3 h-3" /></button>
            <button onClick={handleZoomIn} className="p-1 hover:bg-[#555] rounded"><ZoomInIcon className="w-3 h-3" /></button>
         </div>
      </div>
    </div>
  );

  const renderToolbar = () => (
    <div className="w-10 bg-[#333] border-r border-[#222] flex flex-col items-center py-3 gap-3 flex-shrink-0 z-20">
      <button 
        onClick={() => setActiveTool('move')}
        title="Move Tool (V)"
        className={`p-1.5 rounded transition-all ${activeTool === 'move' ? 'bg-[#555] text-white shadow-inner' : 'text-[#999] hover:text-white hover:bg-[#444]'}`}
      >
        <MoveIcon className="w-5 h-5" />
      </button>
      <button 
        onClick={() => setActiveTool('brush')}
        title="Brush Tool (B)"
        className={`p-1.5 rounded transition-all ${activeTool === 'brush' ? 'bg-[#555] text-white shadow-inner' : 'text-[#999] hover:text-white hover:bg-[#444]'}`}
      >
        <BrushIcon className="w-5 h-5" />
      </button>
      
      <div className="w-6 h-[1px] bg-[#444] my-1"></div>

       <button 
        onClick={handleZoomIn}
        title="Zoom In (Z)"
        className={`p-1.5 rounded transition-all text-[#999] hover:text-white hover:bg-[#444]`}
      >
        <ZoomInIcon className="w-5 h-5" />
      </button>
      <button 
        onClick={handleZoomOut}
        title="Zoom Out (Alt+Z)"
        className={`p-1.5 rounded transition-all text-[#999] hover:text-white hover:bg-[#444]`}
      >
        <ZoomOutIcon className="w-5 h-5" />
      </button>

       <div className="w-6 h-[1px] bg-[#444] my-1"></div>

      <button 
        onClick={clearMask}
        title="Clear Mask"
        className="p-1.5 rounded text-[#999] hover:text-white hover:bg-[#444]"
      >
        <EraserIcon className="w-5 h-5" />
      </button>
    </div>
  );

  const renderRightPanel = () => (
    <div className="w-72 bg-[#2a2a2a] border-l border-[#222] flex flex-col flex-shrink-0 z-20 overflow-hidden text-[#ccc]">
        {/* Header of Right Panel */}
        <div className="h-9 flex items-center px-4 border-b border-[#222] bg-[#333]">
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Properties</span>
        </div>

        <div className="flex-grow overflow-y-auto custom-scrollbar">
            
            {/* Library Section */}
            <div className="border-b border-[#222]">
                <div 
                    className="flex items-center justify-between px-3 py-2 bg-[#2a2a2a] cursor-pointer hover:bg-[#333] select-none"
                    onClick={() => toggleSection('library')}
                >
                    <div className="flex items-center gap-2 text-xs font-semibold text-gray-300">
                        {openSections['library'] ? <ChevronDownIcon className="w-3 h-3"/> : <ChevronRightIcon className="w-3 h-3"/>}
                        <GridIcon className="w-3 h-3 text-gray-500"/>
                        Prompt Library
                    </div>
                </div>
                {openSections['library'] && (
                    <div className="p-3 bg-[#252525]">
                         <div className="grid grid-cols-2 gap-2">
                             {PROMPT_LIBRARY.map((item) => (
                                 <button
                                    key={item.id}
                                    onClick={() => handleLibraryPrompt(item.prompt)}
                                    title={`${item.label} - Click to add prompt`}
                                    className="group relative w-[100px] h-[100px] rounded overflow-hidden border border-[#444] hover:border-indigo-500 transition-all hover:scale-110 focus:outline-none focus:ring-1 focus:ring-indigo-500 mx-auto"
                                 >
                                    <img src={item.src} alt={item.label} className="w-full h-full object-cover" />
                                 </button>
                             ))}
                         </div>
                         <p className="text-[10px] text-gray-500 mt-2 text-center">Click icon to append style</p>
                    </div>
                )}
            </div>

            {/* Adjustments Section */}
            <div className="border-b border-[#222]">
                <div 
                    className="flex items-center justify-between px-3 py-2 bg-[#2a2a2a] cursor-pointer hover:bg-[#333] select-none"
                    onClick={() => toggleSection('adjustments')}
                >
                    <div className="flex items-center gap-2 text-xs font-semibold text-gray-300">
                        {openSections['adjustments'] ? <ChevronDownIcon className="w-3 h-3"/> : <ChevronRightIcon className="w-3 h-3"/>}
                        <SlidersIcon className="w-3 h-3 text-gray-500"/>
                        Adjustments
                    </div>
                </div>
                {openSections['adjustments'] && (
                    <div className="p-4 space-y-5 bg-[#252525]">
                         <div className="space-y-2">
                            <label className="text-[10px] uppercase text-gray-500 font-bold flex justify-between">
                                <span className="flex items-center gap-1"><SunIcon className="w-3 h-3"/> Brightness</span> 
                                <span>{brightness}%</span>
                            </label>
                            <input
                                type="range" min="0" max="200" value={brightness}
                                onChange={(e) => setBrightness(Number(e.target.value))}
                                className="w-full h-1 bg-gray-600 rounded-lg appearance-none cursor-pointer range-thumb-pro"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-[10px] uppercase text-gray-500 font-bold flex justify-between">
                                <span className="flex items-center gap-1"><ContrastIcon className="w-3 h-3"/> Contrast</span> 
                                <span>{contrast}%</span>
                            </label>
                            <input
                                type="range" min="0" max="200" value={contrast}
                                onChange={(e) => setContrast(Number(e.target.value))}
                                className="w-full h-1 bg-gray-600 rounded-lg appearance-none cursor-pointer range-thumb-pro"
                            />
                        </div>
                         <div className="flex justify-end pt-1">
                            <button 
                              onClick={handleResetAdjustments}
                              className="text-[10px] bg-[#333] hover:bg-[#444] px-2 py-1 rounded text-gray-300 flex items-center gap-1 border border-[#444]"
                            >
                                <RotateCcwIcon className="w-3 h-3"/> Reset
                            </button>
                        </div>
                    </div>
                )}
            </div>

             {/* Reference Image Section */}
             <div className="border-b border-[#222]">
                <div 
                    className="flex items-center justify-between px-3 py-2 bg-[#2a2a2a] cursor-pointer hover:bg-[#333] select-none"
                    onClick={() => toggleSection('reference')}
                >
                    <div className="flex items-center gap-2 text-xs font-semibold text-gray-300">
                        {openSections['reference'] ? <ChevronDownIcon className="w-3 h-3"/> : <ChevronRightIcon className="w-3 h-3"/>}
                        <FileImageIcon className="w-3 h-3 text-gray-500"/>
                        Reference Image
                    </div>
                </div>
                {openSections['reference'] && (
                    <div className="p-3 bg-[#252525]">
                         {promptImagePreview ? (
                            <div className="relative group w-full h-32 bg-[#1a1a1a] rounded border border-[#333] flex items-center justify-center overflow-hidden">
                                <img src={promptImagePreview} alt="Reference" className="max-w-full max-h-full object-contain" />
                                <button
                                    onClick={() => { setPromptImageFile(null); setPromptImagePreview(null); if (promptImageInputRef.current) promptImageInputRef.current.value = ''; }}
                                    className="absolute top-1 right-1 bg-black/50 hover:bg-red-500 text-white p-1 rounded transition-colors"
                                > <XIcon className="w-3 h-3" /> </button>
                            </div>
                        ) : (
                            <button
                                onClick={() => promptImageInputRef.current?.click()}
                                className="w-full h-24 border border-dashed border-[#444] rounded bg-[#1f1f1f] hover:bg-[#252525] hover:border-gray-500 transition-all flex flex-col items-center justify-center gap-2 group"
                            >
                                <FileImageIcon className="w-6 h-6 text-gray-600 group-hover:text-gray-400" />
                                <span className="text-[10px] text-gray-500 group-hover:text-gray-400">Click to upload reference</span>
                            </button>
                        )}
                        <input type="file" ref={promptImageInputRef} onChange={handlePromptImageChange} className="hidden" accept="image/*" />
                    </div>
                )}
            </div>

            {/* History Section */}
             <div className="border-b border-[#222]">
                <div 
                    className="flex items-center justify-between px-3 py-2 bg-[#2a2a2a] cursor-pointer hover:bg-[#333] select-none"
                    onClick={() => toggleSection('history')}
                >
                    <div className="flex items-center gap-2 text-xs font-semibold text-gray-300">
                        {openSections['history'] ? <ChevronDownIcon className="w-3 h-3"/> : <ChevronRightIcon className="w-3 h-3"/>}
                        <HistoryIcon className="w-3 h-3 text-gray-500"/>
                        Prompt History
                    </div>
                </div>
                {openSections['history'] && (
                    <div className="bg-[#252525]">
                         <div className="flex border-b border-[#333]">
                            <button className="flex-1 py-1.5 text-[10px] font-bold text-gray-300 bg-[#333]">RECENT</button>
                            <button className="flex-1 py-1.5 text-[10px] font-bold text-gray-500 hover:text-gray-300 hover:bg-[#333]">SAVED</button>
                         </div>
                        <div className="max-h-48 overflow-y-auto">
                            {promptHistory.map((p, i) => (
                                <div key={i} className="group flex items-center justify-between px-3 py-2 hover:bg-[#333] cursor-pointer border-b border-[#2a2a2a] last:border-0 transition-colors">
                                    <p onClick={() => handleApplyPrompt(p)} className="text-[11px] text-gray-400 group-hover:text-gray-200 line-clamp-2 leading-tight">{p}</p>
                                    <BookmarkIcon onClick={() => handleSavePrompt(p)} className={`w-3 h-3 flex-shrink-0 ml-2 ${savedPrompts.includes(p) ? 'text-indigo-400 fill-current' : 'text-gray-600 hover:text-gray-400'}`} />
                                </div>
                            ))}
                            {promptHistory.length === 0 && <p className="text-[10px] text-gray-600 p-4 text-center">No history yet.</p>}
                        </div>
                    </div>
                )}
            </div>
            
            {/* Contextual Settings */}
            {activeTool === 'brush' && (
               <div className="border-b border-[#222] p-4 bg-[#252525]">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-[10px] uppercase text-gray-500 font-bold">Brush Size</label>
                    <span className="text-[10px] text-gray-400">{brushSize}px</span>
                  </div>
                  <input
                        type="range" min="5" max="300" value={brushSize}
                        onChange={(e) => setBrushSize(Number(e.target.value))}
                        className="w-full h-1 bg-gray-600 rounded-lg appearance-none cursor-pointer range-thumb-pro"
                    />
               </div>
            )}

        </div>
        
        {/* Footer Actions */}
        <div className="p-3 bg-[#2a2a2a] border-t border-[#222] flex flex-col gap-2">
             <div className="grid grid-cols-2 gap-2">
                <button 
                    onClick={handleReset}
                    className="py-1.5 px-3 bg-[#333] hover:bg-[#444] text-xs text-gray-300 hover:text-white rounded-sm transition-colors border border-[#444]"
                >
                    Close
                </button>
                 <button 
                    onClick={handleContinueEditing}
                    disabled={!editedImagePreview}
                    className="py-1.5 px-3 bg-[#333] hover:bg-[#444] disabled:opacity-50 text-xs text-gray-300 hover:text-white rounded-sm transition-colors border border-[#444] flex items-center justify-center gap-1"
                >
                    <RepeatIcon className="w-3 h-3"/> Re-Edit
                </button>
             </div>
             <button 
                onClick={openDownloadModal}
                disabled={!editedImagePreview}
                className="w-full py-2 px-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-[#333] disabled:text-gray-500 text-xs font-bold text-white rounded-sm transition-colors shadow-sm flex items-center justify-center gap-2"
            >
                <DownloadIcon className="w-3 h-3"/> Export Image
            </button>
        </div>
    </div>
  );

  const renderCanvas = () => (
    <div className="flex-grow bg-[#151515] relative overflow-hidden flex flex-col">
        {/* Split View Container */}
        <div className="flex-grow flex w-full h-full relative">
            
            {/* LEFT: SOURCE / ORIGINAL */}
            <div className="w-1/2 h-full flex flex-col border-r border-[#333]">
                <div className="h-8 bg-[#252525] border-b border-[#333] flex items-center px-4 justify-between">
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Original</span>
                </div>
                <div 
                    className="flex-grow overflow-auto custom-scrollbar flex items-center justify-center bg-[#1e1e1e] relative p-8"
                    onWheel={handleWheel}
                >
                    <div 
                        className="relative shadow-xl transition-all duration-100 ease-out origin-center"
                        style={{ 
                            width: imageDimensions ? imageDimensions.width * zoomLevel : 'auto',
                            height: imageDimensions ? imageDimensions.height * zoomLevel : 'auto'
                        }}
                    >
                        {/* Checkerboard */}
                        <div className="absolute inset-0 z-0 bg-white opacity-10" 
                             style={{
                                backgroundImage: 'linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(-45deg, transparent 75%, #ccc 75%)',
                                backgroundSize: '20px 20px',
                                backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px'
                             }}>
                        </div>

                        <img 
                            ref={imageRef} 
                            src={originalImagePreview || ''} 
                            alt="Original" 
                            className="w-full h-full object-contain select-none block relative z-10"
                            onLoad={handleImageLoad}
                            style={{ 
                                filter: `brightness(${brightness}%) contrast(${contrast}%)`
                            }}
                        />

                        {/* Mask Canvas - Only on Original */}
                        <canvas
                            ref={maskCanvasRef}
                            className={`absolute top-0 left-0 w-full h-full z-20 ${activeTool === 'brush' ? 'cursor-none' : ''}`}
                            style={{ 
                                cursor: activeTool === 'brush' ? cursorUrl : 'default',
                                pointerEvents: activeTool === 'brush' ? 'auto' : 'none',
                                opacity: 0.7 
                            }}
                            onMouseDown={startDrawing} onMouseUp={stopDrawing} onMouseLeave={stopDrawing} onMouseMove={draw}
                        />
                    </div>
                </div>
            </div>

            {/* RIGHT: RESULT */}
            <div className="w-1/2 h-full flex flex-col">
                 <div className="h-8 bg-[#252525] border-b border-[#333] flex items-center px-4 justify-between">
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Result</span>
                </div>
                <div 
                    className="flex-grow overflow-auto custom-scrollbar flex items-center justify-center bg-[#1e1e1e] relative p-8"
                    onWheel={handleWheel}
                >
                    {editedImagePreview ? (
                        <div 
                            className="relative shadow-xl transition-all duration-100 ease-out origin-center"
                            style={{ 
                                width: imageDimensions ? imageDimensions.width * zoomLevel : 'auto',
                                height: imageDimensions ? imageDimensions.height * zoomLevel : 'auto'
                            }}
                        >
                            {/* Checkerboard */}
                            <div className="absolute inset-0 z-0 bg-white opacity-10" 
                                style={{
                                    backgroundImage: 'linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(-45deg, transparent 75%, #ccc 75%)',
                                    backgroundSize: '20px 20px',
                                    backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px'
                                }}>
                            </div>
                            <img 
                                src={editedImagePreview} 
                                alt="Result" 
                                className="w-full h-full object-contain select-none block relative z-10"
                            />
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center opacity-30 text-gray-500 gap-2">
                            <Wand2Icon className="w-12 h-12" />
                            <p className="text-xs uppercase tracking-widest font-bold">No Edit Generated</p>
                        </div>
                    )}
                </div>
            </div>

        </div>
        
        {/* Status Bar / Info */}
        <div className="absolute top-0 left-0 p-2 z-20 pointer-events-none">
             {isLoading && (
                 <div className="bg-black/70 backdrop-blur text-white px-3 py-1.5 rounded-full flex items-center gap-2 shadow-lg">
                    <Loader />
                    <span className="text-xs font-medium">Processing...</span>
                 </div>
             )}
        </div>

        {/* Floating Context Bar (Generative Fill) */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-40 w-[600px] max-w-[90%] transition-all duration-300">
            <div className="bg-[#2a2a2a] border border-[#444] rounded-lg shadow-2xl p-2 flex items-center gap-2 backdrop-blur-md bg-opacity-95">
                 <div className="relative flex-grow">
                    <Wand2Icon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-indigo-400" />
                    <input
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      placeholder="Describe what you want to change or add..."
                      className="w-full bg-[#151515] text-gray-200 text-sm py-2.5 pl-10 pr-4 rounded border border-[#333] focus:border-indigo-500 focus:outline-none placeholder-gray-600 transition-colors shadow-inner"
                      onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
                    />
                 </div>
                 <button
                    onClick={handleGenerate}
                    disabled={isLoading || !prompt}
                    className="bg-indigo-600 hover:bg-indigo-500 disabled:bg-[#333] disabled:text-gray-500 text-white text-xs font-bold uppercase tracking-wide px-6 py-2.5 rounded transition-all shadow-lg active:scale-95"
                 >
                    Generate
                 </button>
            </div>
            {error && (
                <div className="mt-2 bg-red-900/80 border border-red-700 text-red-100 px-4 py-2 rounded text-xs text-center backdrop-blur">
                    {error}
                </div>
            )}
        </div>
    </div>
  );

  const renderEmptyState = () => (
    <div className="flex-grow flex flex-col items-center justify-center bg-[#151515] p-6 text-[#444]">
        <div 
            className="w-full max-w-lg h-80 border border-dashed border-[#333] rounded-lg bg-[#1a1a1a] hover:bg-[#202020] hover:border-[#555] transition-all cursor-pointer flex flex-col items-center justify-center group"
            onClick={triggerFileSelect}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
        >
            <div className="p-5 bg-[#252525] rounded-full mb-5 group-hover:scale-110 transition-transform shadow-xl">
                <UploadCloudIcon className="w-10 h-10 text-gray-500 group-hover:text-indigo-400" />
            </div>
            <h3 className="text-xl font-light text-gray-300 mb-2">Drag & Drop or Open</h3>
            <p className="text-xs text-gray-500 font-mono">JPG, PNG, WEBP SUPPORTED</p>
            <button className="mt-6 px-6 py-2 bg-[#2a2a2a] hover:bg-[#333] text-gray-300 text-xs rounded border border-[#333] transition-colors">
                Select File
            </button>
            <input
                type="file"
                ref={fileInputRef}
                onChange={handleImageChange}
                className="hidden"
                accept="image/*"
            />
        </div>
    </div>
  );

  return (
    <>
      <main className="bg-[#1e1e1e] text-gray-200 h-screen w-full flex flex-col font-sans overflow-hidden text-sm">
        <style>{`
          .range-thumb-pro::-webkit-slider-thumb {
            -webkit-appearance: none; appearance: none;
            width: 10px; height: 10px;
            background: #bbb; cursor: pointer;
            border-radius: 9999px; 
            border: 1px solid #111;
          }
          .range-thumb-pro::-webkit-slider-thumb:hover {
            background: #fff;
          }
          .custom-scrollbar::-webkit-scrollbar { width: 8px; height: 8px; }
          .custom-scrollbar::-webkit-scrollbar-track { background: #1e1e1e; }
          .custom-scrollbar::-webkit-scrollbar-thumb { background: #333; border-radius: 4px; border: 2px solid #1e1e1e; }
          .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #444; }
          .custom-scrollbar::-webkit-scrollbar-corner { background: #1e1e1e; }
        `}</style>

        {renderTopBar()}

        <div className="flex flex-grow overflow-hidden">
            {renderToolbar()}
            
            {originalImagePreview ? renderCanvas() : renderEmptyState()}
            
            {renderRightPanel()}
        </div>
      </main>

      {/* Download Modal - Minimalist Dark Style */}
      {isDownloadModalOpen && editedImagePreview && (
        <div 
          className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4" 
          aria-modal="true" role="dialog"
          onClick={closeDownloadModal}
        >
          <div 
            className="bg-[#2a2a2a] border border-[#444] rounded shadow-2xl w-full max-w-sm p-0 text-gray-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center p-4 border-b border-[#333]">
              <h3 className="text-xs font-bold uppercase tracking-wide text-gray-400">Export Image</h3>
              <button onClick={closeDownloadModal} className="text-gray-500 hover:text-white" aria-label="Close dialog">
                <XIcon className="w-5 h-5"/>
              </button>
            </div>
            <div className="p-6 space-y-5">
              <div className="aspect-video w-full bg-[#151515] rounded border border-[#333] flex items-center justify-center overflow-hidden relative">
                  <div className="absolute inset-0 opacity-20" 
                     style={{backgroundImage: 'radial-gradient(#555 1px, transparent 1px)', backgroundSize: '10px 10px'}}>
                  </div>
                  <img src={editedImagePreview} alt="Download preview" className="h-full object-contain relative z-10"/>
              </div>
              <div className="space-y-4">
                  <div>
                      <label htmlFor="filename" className="text-[10px] font-bold text-gray-500 mb-1 block uppercase">Filename</label>
                      <input 
                          type="text" id="filename" value={downloadFilename}
                          onChange={(e) => setDownloadFilename(e.target.value)}
                          className="w-full bg-[#1a1a1a] border border-[#333] p-2 text-sm text-gray-200 focus:border-indigo-500 outline-none rounded-sm transition-colors"
                      />
                  </div>
                  <div>
                    <label htmlFor="quality" className="text-[10px] font-bold text-gray-500 flex justify-between mb-1 uppercase">
                      <span>Quality (JPG)</span> <span>{downloadQuality}%</span>
                    </label>
                    <input
                      id="quality" type="range" min="50" max="100" value={downloadQuality}
                      onChange={(e) => setDownloadQuality(Number(e.target.value))}
                      className="w-full h-1 bg-gray-600 rounded-lg appearance-none cursor-pointer range-thumb-pro"
                    />
                  </div>
              </div>
              <button
                  onClick={handleDownload}
                  disabled={!downloadFilename}
                  className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-[#333] disabled:text-gray-500 text-white font-bold py-2.5 px-4 rounded-sm transition-all text-xs uppercase tracking-wider"
              >
                  Save to Disk
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default App;
