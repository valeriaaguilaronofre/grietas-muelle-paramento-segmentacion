const EditMaskMode = () => {
    const { useState, useRef, useEffect } = React;
    const [imageFiles, setImageFiles] = useState([]);
    const [maskFiles, setMaskFiles] = useState([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [originalImage, setOriginalImage] = useState(null);
    const [editedMask, setEditedMask] = useState(null);
    const [originalMaskData, setOriginalMaskData] = useState(null);
    const [brushSize, setBrushSize] = useState(30);
    const [brushMode, setBrushMode] = useState('erase');
    const [drawMode, setDrawMode] = useState('brush');
    const [isDrawing, setIsDrawing] = useState(false);
    const [lastX, setLastX] = useState(0);
    const [lastY, setLastY] = useState(0);
    const [undoStack, setUndoStack] = useState([]);
    const [opacity, setOpacity] = useState(0.6);
    const [stats, setStats] = useState({ original: 0, current: 0, removed: 0, percent: 0 });
    const [mousePos, setMousePos] = useState(null);
    const [polygons, setPolygons] = useState([]);
    const [currentPolygon, setCurrentPolygon] = useState([]);
    const [isDrawingPolygon, setIsDrawingPolygon] = useState(false);
    const [vertexRadius, setVertexRadius] = useState(8);
    const [draggedVertex, setDraggedVertex] = useState(null);
    const [hoveredVertex, setHoveredVertex] = useState(null);
    const [selectedPolygon, setSelectedPolygon] = useState(null);
    const [selectedVertex, setSelectedVertex] = useState(null);
    const [shiftPressed, setShiftPressed] = useState(false);
    const [scale, setScale] = useState(1);
    const [offsetX, setOffsetX] = useState(0);
    const [offsetY, setOffsetY] = useState(0);
    const [isPanning, setIsPanning] = useState(false);
    const [panStart, setPanStart] = useState({ x: 0, y: 0 });
    const [showMask, setShowMask] = useState(true);

    const canvasRef = useRef(null);
    const imageInputRef = useRef(null);
    const maskInputRef = useRef(null);
    const editedMasksCache = useRef({});
    const brushOnlyMask = useRef(null);

    const getCanvasCoords = (e) => {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        const canvasX = mouseX * scaleX;
        const canvasY = mouseY * scaleY;
        const finalX = (canvasX - offsetX) / scale;
        const finalY = (canvasY - offsetY) / scale;
        return { x: finalX, y: finalY };
    };

    const zoomIn = () => setScale(Math.min(scale * 1.2, 10));
    const zoomOut = () => {
        const newScale = Math.max(scale / 1.2, 0.1);
        setScale(newScale);
        if (newScale <= 1) { setOffsetX(0); setOffsetY(0); }
    };
    const resetZoom = () => { setScale(1); setOffsetX(0); setOffsetY(0); };

    const loadImageFile = (file) => {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => resolve({ file, img });
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        });
    };

    const handleImageLoad = async (e) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;
        const loaded = [];
        for (const file of files) {
            if (!file.type.startsWith('image/')) continue;
            const result = await loadImageFile(file);
            loaded.push(result);
        }
        setImageFiles(loaded);
        if (loaded.length > 0 && maskFiles.length > 0) {
            loadPair(0, loaded, maskFiles);
        } else if (loaded.length > 0) {
            setCurrentIndex(0);
            setOriginalImage(loaded[0].img);
        }
    };

    const handleMaskLoad = async (e) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;
        const loaded = [];
        for (const file of files) {
            if (!file.type.startsWith('image/')) continue;
            const result = await loadImageFile(file);
            loaded.push(result);
        }
        setMaskFiles(loaded);
        if (imageFiles.length > 0 && loaded.length > 0) {
            loadPair(0, imageFiles, loaded);
        }
    };

    const saveCurrentMask = () => {
        if (editedMask && currentIndex >= 0) {
            const maskCanvas = document.createElement('canvas');
            maskCanvas.width = editedMask.width;
            maskCanvas.height = editedMask.height;
            const ctx = maskCanvas.getContext('2d');
            ctx.drawImage(editedMask, 0, 0);
            editedMasksCache.current[currentIndex] = maskCanvas;
        }
    };

    const loadPair = (index, images, masks) => {
        if (!images[index] || !masks[index]) return;
        saveCurrentMask();
        const img = images[index].img;
        const mask = masks[index].img;
        setOriginalImage(img);

        if (editedMasksCache.current[index]) {
            setEditedMask(editedMasksCache.current[index]);
            const maskCtx = editedMasksCache.current[index].getContext('2d');
            const imageData = maskCtx.getImageData(0, 0, editedMasksCache.current[index].width, editedMasksCache.current[index].height);
            updateStats(originalMaskData || imageData, imageData);

            brushOnlyMask.current = editedMasksCache.current[index];
        } else {
            const maskCanvas = document.createElement('canvas');
            maskCanvas.width = img.width;
            maskCanvas.height = img.height;
            const maskCtx = maskCanvas.getContext('2d');
            maskCtx.drawImage(mask, 0, 0, img.width, img.height);
            setEditedMask(maskCanvas);
            const imageData = maskCtx.getImageData(0, 0, img.width, img.height);
            setOriginalMaskData(imageData);
            updateStats(imageData, imageData);

            const brushCanvas = document.createElement('canvas');
            brushCanvas.width = img.width;
            brushCanvas.height = img.height;
            const brushCtx = brushCanvas.getContext('2d');
            brushCtx.drawImage(mask, 0, 0, img.width, img.height);
            brushOnlyMask.current = brushCanvas;
        }

        setUndoStack([]);
        setPolygons([]);
        setCurrentPolygon([]);
        setIsDrawingPolygon(false);
        setSelectedPolygon(null);
        setSelectedVertex(null);
        resetZoom();
    };

    const goToPrevious = () => {
        if (currentIndex > 0) {
            const newIndex = currentIndex - 1;
            setCurrentIndex(newIndex);
            loadPair(newIndex, imageFiles, maskFiles);
        }
    };

    const goToNext = () => {
        if (currentIndex < Math.min(imageFiles.length, maskFiles.length) - 1) {
            const newIndex = currentIndex + 1;
            setCurrentIndex(newIndex);
            loadPair(newIndex, imageFiles, maskFiles);
        }
    };

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Shift') setShiftPressed(true);
            if (e.key === 'o' || e.key === 'O') setShowMask(prev => !prev);
            if (e.key === 'Enter' && drawMode === 'polygon' && isDrawingPolygon && currentPolygon.length >= 3) {
                finishPolygon();
            }
            if (e.key === 'Delete' && drawMode === 'polygon') {
                if (selectedVertex !== null) {
                    saveUndo();
                    const newPolygons = [...polygons];
                    const polygon = newPolygons[selectedVertex.polygonIndex];
                    polygon.splice(selectedVertex.vertexIndex, 1);
                    if (polygon.length < 3) {
                        newPolygons.splice(selectedVertex.polygonIndex, 1);
                        setSelectedPolygon(null);
                    }
                    applyPolygonsToMask(newPolygons);
                    setPolygons(newPolygons);
                    setSelectedVertex(null);
                } else if (selectedPolygon !== null) {
                    deleteSelectedPolygon();
                }
            }
        };
        const handleKeyUp = (e) => { if (e.key === 'Shift') setShiftPressed(false); };
        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);
        };
    }, [isDrawingPolygon, currentPolygon, selectedPolygon, selectedVertex, polygons, drawMode]);

    const saveUndo = () => {
        const state = {
            polygons: JSON.parse(JSON.stringify(polygons)),
            brushOnlyMask: cloneBrushOnlyMask()
        };
        setUndoStack(prev => [...prev, state].slice(-20));
    };

    const cloneBrushOnlyMask = () => {
        if (!brushOnlyMask.current) return null;
        const clone = document.createElement('canvas');
        clone.width = brushOnlyMask.current.width;
        clone.height = brushOnlyMask.current.height;
        const ctx = clone.getContext('2d');
        ctx.drawImage(brushOnlyMask.current, 0, 0);
        return clone;
    };

    const undo = () => {
        if (undoStack.length === 0 || !editedMask) return;
        const state = undoStack[undoStack.length - 1];

        setPolygons(state.polygons);

        if (state.brushOnlyMask) {
            brushOnlyMask.current = state.brushOnlyMask;
        }

        const newEditedMask = document.createElement('canvas');
        newEditedMask.width = editedMask.width;
        newEditedMask.height = editedMask.height;
        const ctx = newEditedMask.getContext('2d');

        if (brushOnlyMask.current) {
            ctx.drawImage(brushOnlyMask.current, 0, 0);
        }

        state.polygons.forEach(polygon => {
            if (polygon.length < 3) return;
            ctx.globalCompositeOperation = 'source-over';
            ctx.fillStyle = 'white';
            ctx.beginPath();
            ctx.moveTo(polygon[0].x, polygon[0].y);
            for (let i = 1; i < polygon.length; i++) {
                ctx.lineTo(polygon[i].x, polygon[i].y);
            }
            ctx.closePath();
            ctx.fill();
        });

        setEditedMask(newEditedMask);

        const imageData = ctx.getImageData(0, 0, newEditedMask.width, newEditedMask.height);
        updateStats(originalMaskData, imageData);

        setUndoStack(prev => prev.slice(0, -1));
    };

    const updateStats = (original, current) => {
        if (!original || !current) return;
        let originalCount = 0;
        let currentCount = 0;
        for (let i = 0; i < original.data.length; i += 4) {
            if (original.data[i] > 128) originalCount++;
        }
        for (let i = 0; i < current.data.length; i += 4) {
            if (current.data[i] > 128) currentCount++;
        }
        const removed = originalCount - currentCount;
        const percent = originalCount > 0 ? (removed / originalCount) * 100 : 0;
        setStats({ original: originalCount, current: currentCount, removed, percent });
    };

    const resetAll = () => {
        if (!originalMaskData || !editedMask) return;
        if (window.confirm('¿Estás seguro de que deseas restaurar la máscara original?')) {
            saveUndo();
            const maskCtx = editedMask.getContext('2d');
            maskCtx.clearRect(0, 0, editedMask.width, editedMask.height);
            maskCtx.putImageData(originalMaskData, 0, 0);
            updateStats(originalMaskData, originalMaskData);
            setPolygons([]);
            setCurrentPolygon([]);
            setIsDrawingPolygon(false);
            setSelectedPolygon(null);
            setSelectedVertex(null);
        }
    };

    const startNewPolygon = () => {
        if (isDrawingPolygon) finishPolygon();
        setCurrentPolygon([]);
        setIsDrawingPolygon(true);
        setSelectedPolygon(null);
        setSelectedVertex(null);
    };

    const finishPolygon = () => {
        if (currentPolygon.length >= 3) {
            saveUndo();
            const newPolygons = [...polygons, currentPolygon];
            setPolygons(newPolygons);
            applyPolygonsToMask(newPolygons);
            setCurrentPolygon([]);
            setIsDrawingPolygon(false);
        }
    };

    const deleteSelectedPolygon = () => {
        if (selectedPolygon !== null) {
            saveUndo();
            const newPolygons = [...polygons];
            newPolygons.splice(selectedPolygon, 1);
            setPolygons(newPolygons);
            applyPolygonsToMask(newPolygons);
            setSelectedPolygon(null);
            setSelectedVertex(null);
        }
    };

    const applyPolygonsToMask = (polys) => {
        if (!editedMask || !brushOnlyMask.current) return;
        const maskCtx = editedMask.getContext('2d');

        maskCtx.clearRect(0, 0, editedMask.width, editedMask.height);
        maskCtx.drawImage(brushOnlyMask.current, 0, 0);

        polys.forEach(polygon => {
            if (polygon.length < 3) return;
            maskCtx.globalCompositeOperation = 'source-over';
            maskCtx.fillStyle = 'white';
            maskCtx.beginPath();
            maskCtx.moveTo(polygon[0].x, polygon[0].y);
            for (let i = 1; i < polygon.length; i++) {
                maskCtx.lineTo(polygon[i].x, polygon[i].y);
            }
            maskCtx.closePath();
            maskCtx.fill();
        });

        const imageData = maskCtx.getImageData(0, 0, editedMask.width, editedMask.height);
        updateStats(originalMaskData, imageData);
    };

    const handleCanvasMouseDown = (e) => {
        if (!originalImage) return;
        const coords = getCanvasCoords(e);
        const x = coords.x;
        const y = coords.y;
        if (e.button === 1) {
            e.preventDefault();
            setIsPanning(true);
            setPanStart({ x: e.clientX - offsetX, y: e.clientY - offsetY });
            return;
        }
        if (drawMode === 'polygon') {
            const clickedVertex = findVertexAt(x, y);
            if (clickedVertex && !isDrawingPolygon) {
                setDraggedVertex(clickedVertex);
                setSelectedPolygon(clickedVertex.polygonIndex);
                setSelectedVertex(clickedVertex);
                return;
            }
            const clickedPoly = findPolygonAt(x, y);
            if (clickedPoly !== null && !isDrawingPolygon) {
                setSelectedPolygon(clickedPoly);
                setSelectedVertex(null);
                if (shiftPressed) {
                    const nearestEdge = findNearestEdge(clickedPoly, x, y);
                    if (nearestEdge !== null) {
                        saveUndo();
                        const newPolygons = [...polygons];
                        newPolygons[clickedPoly].splice(nearestEdge.insertIndex, 0, { x, y });
                        setPolygons(newPolygons);
                        applyPolygonsToMask(newPolygons);
                    }
                }
                return;
            }
            if (isDrawingPolygon) setCurrentPolygon([...currentPolygon, { x, y }]);
            else if (!shiftPressed) { setSelectedPolygon(null); setSelectedVertex(null); }
        } else if (drawMode === 'brush') {
            if (!editedMask) return;
            saveUndo();
            setIsDrawing(true);
            setLastX(x);
            setLastY(y);
            drawBrushStroke(x, y, x, y);
        }
    };

    const handleCanvasMouseMove = (e) => {
        if (!originalImage) return;
        const coords = getCanvasCoords(e);
        const x = coords.x;
        const y = coords.y;
        setMousePos({ x, y });
        if (isPanning) {
            setOffsetX(e.clientX - panStart.x);
            setOffsetY(e.clientY - panStart.y);
            return;
        }
        if (drawMode === 'polygon') {
            if (draggedVertex) {
                const newPolygons = [...polygons];
                newPolygons[draggedVertex.polygonIndex][draggedVertex.vertexIndex] = { x, y };
                setPolygons(newPolygons);
                applyPolygonsToMask(newPolygons);
            } else {
                const hovered = findVertexAt(x, y);
                setHoveredVertex(hovered);
            }
        } else if (drawMode === 'brush' && isDrawing) {
            drawBrushStroke(lastX, lastY, x, y);
            setLastX(x);
            setLastY(y);
        }
    };

    const handleCanvasMouseUp = () => { setIsDrawing(false); setDraggedVertex(null); setIsPanning(false); };
    const handleCanvasMouseLeave = () => { setMousePos(null); setIsDrawing(false); setDraggedVertex(null); setIsPanning(false); };
    const handleWheel = (e) => { if (drawMode === 'brush') { e.preventDefault(); setBrushSize(prev => Math.max(5, Math.min(100, prev + (e.deltaY > 0 ? -5 : 5)))); } };

    const findVertexAt = (x, y) => {
        const threshold = (vertexRadius * 2) / scale;
        for (let i = 0; i < polygons.length; i++) {
            for (let j = 0; j < polygons[i].length; j++) {
                const v = polygons[i][j];
                const dist = Math.sqrt((v.x - x) ** 2 + (v.y - y) ** 2);
                if (dist < threshold) return { polygonIndex: i, vertexIndex: j };
            }
        }
        return null;
    };

    const findPolygonAt = (x, y) => {
        for (let i = polygons.length - 1; i >= 0; i--) {
            if (isPointInPolygon({ x, y }, polygons[i])) return i;
        }
        return null;
    };

    const findNearestEdge = (polygonIndex, x, y) => {
        const poly = polygons[polygonIndex];
        let minDist = Infinity;
        let nearestEdge = null;
        for (let i = 0; i < poly.length; i++) {
            const v1 = poly[i];
            const v2 = poly[(i + 1) % poly.length];
            const dist = distanceToSegment({ x, y }, v1, v2);
            if (dist < minDist) {
                minDist = dist;
                nearestEdge = { insertIndex: (i + 1) % poly.length, distance: dist };
            }
        }
        return nearestEdge;
    };

    const distanceToSegment = (p, v1, v2) => {
        const l2 = (v2.x - v1.x) ** 2 + (v2.y - v1.y) ** 2;
        if (l2 === 0) return Math.sqrt((p.x - v1.x) ** 2 + (p.y - v1.y) ** 2);
        let t = ((p.x - v1.x) * (v2.x - v1.x) + (p.y - v1.y) * (v2.y - v1.y)) / l2;
        t = Math.max(0, Math.min(1, t));
        const projX = v1.x + t * (v2.x - v1.x);
        const projY = v1.y + t * (v2.y - v1.y);
        return Math.sqrt((p.x - projX) ** 2 + (p.y - projY) ** 2);
    };

    const isPointInPolygon = (point, polygon) => {
        let inside = false;
        for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
            const xi = polygon[i].x, yi = polygon[i].y;
            const xj = polygon[j].x, yj = polygon[j].y;
            const intersect = ((yi > point.y) !== (yj > point.y)) && (point.x < (xj - xi) * (point.y - yi) / (yj - yi) + xi);
            if (intersect) inside = !inside;
        }
        return inside;
    };

    const drawBrushStroke = (x1, y1, x2, y2) => {
        if (!editedMask) return;

        const maskCtx = editedMask.getContext('2d');
        maskCtx.lineWidth = brushSize;
        maskCtx.lineCap = 'round';
        maskCtx.lineJoin = 'round';
        if (brushMode === 'draw') {
            maskCtx.globalCompositeOperation = 'source-over';
            maskCtx.strokeStyle = 'white';
        } else {
            maskCtx.globalCompositeOperation = 'destination-out';
            maskCtx.strokeStyle = 'rgba(0,0,0,1)';
        }
        maskCtx.beginPath();
        maskCtx.moveTo(x1, y1);
        maskCtx.lineTo(x2, y2);
        maskCtx.stroke();

        if (brushOnlyMask.current) {
            const brushCtx = brushOnlyMask.current.getContext('2d');
            brushCtx.lineWidth = brushSize;
            brushCtx.lineCap = 'round';
            brushCtx.lineJoin = 'round';
            if (brushMode === 'draw') {
                brushCtx.globalCompositeOperation = 'source-over';
                brushCtx.strokeStyle = 'white';
            } else {
                brushCtx.globalCompositeOperation = 'destination-out';
                brushCtx.strokeStyle = 'rgba(0,0,0,1)';
            }
            brushCtx.beginPath();
            brushCtx.moveTo(x1, y1);
            brushCtx.lineTo(x2, y2);
            brushCtx.stroke();
        }

        const imageData = maskCtx.getImageData(0, 0, editedMask.width, editedMask.height);
        updateStats(originalMaskData, imageData);
    };

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || !originalImage || !editedMask) return;
        canvas.width = originalImage.width;
        canvas.height = originalImage.height;
        const ctx = canvas.getContext('2d');
        ctx.save();
        ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
        ctx.clearRect(0, 0, originalImage.width, originalImage.height);
        ctx.drawImage(originalImage, 0, 0);

        if (showMask) {
            ctx.globalAlpha = opacity;
            ctx.globalCompositeOperation = 'source-over';
            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = editedMask.width;
            tempCanvas.height = editedMask.height;
            const tempCtx = tempCanvas.getContext('2d');
            tempCtx.drawImage(editedMask, 0, 0);
            const imageData = tempCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
            const data = imageData.data;
            for (let i = 0; i < data.length; i += 4) {
                if (data[i] > 128) {
                    data[i] = 59;
                    data[i + 1] = 130;
                    data[i + 2] = 246;
                    data[i + 3] = 255;
                } else {
                    data[i + 3] = 0;
                }
            }
            tempCtx.putImageData(imageData, 0, 0);
            ctx.drawImage(tempCanvas, 0, 0);
            ctx.globalAlpha = 1;
        }

        polygons.forEach((polygon, pIdx) => {
            if (polygon.length < 2) return;

            if (showMask) {
                ctx.fillStyle = pIdx === selectedPolygon ? 'rgba(59, 130, 246, 0.4)' : 'rgba(59, 130, 246, 0.3)';
                ctx.strokeStyle = pIdx === selectedPolygon ? '#2563eb' : '#3b82f6';
                ctx.lineWidth = 2 / scale;
                ctx.beginPath();
                ctx.moveTo(polygon[0].x, polygon[0].y);
                for (let i = 1; i < polygon.length; i++) ctx.lineTo(polygon[i].x, polygon[i].y);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            }

            if (drawMode === 'polygon') {
                polygon.forEach((vertex, vIdx) => {
                    const isSelected = selectedVertex && selectedVertex.polygonIndex === pIdx && selectedVertex.vertexIndex === vIdx;
                    const isHovered = hoveredVertex && hoveredVertex.polygonIndex === pIdx && hoveredVertex.vertexIndex === vIdx;
                    ctx.fillStyle = isSelected ? '#ef4444' : (isHovered ? '#f59e0b' : 'white');
                    ctx.strokeStyle = '#1e293b';
                    ctx.lineWidth = 2 / scale;
                    ctx.beginPath();
                    ctx.arc(vertex.x, vertex.y, vertexRadius / scale, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();
                });
            }
        });

        if (isDrawingPolygon && currentPolygon.length > 0) {
            if (showMask) {
                ctx.fillStyle = 'rgba(59, 130, 246, 0.4)';
                ctx.strokeStyle = '#3b82f6';
                ctx.lineWidth = 2 / scale;
                ctx.beginPath();
                ctx.moveTo(currentPolygon[0].x, currentPolygon[0].y);
                for (let i = 1; i < currentPolygon.length; i++) ctx.lineTo(currentPolygon[i].x, currentPolygon[i].y);
                if (currentPolygon.length >= 3) { ctx.closePath(); ctx.fill(); }
                ctx.stroke();
            }
            currentPolygon.forEach(vertex => {
                ctx.fillStyle = '#3b82f6';
                ctx.strokeStyle = 'white';
                ctx.lineWidth = 2 / scale;
                ctx.beginPath();
                ctx.arc(vertex.x, vertex.y, vertexRadius / scale, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            });
        }

        if (drawMode === 'brush' && mousePos) {
            ctx.strokeStyle = brushMode === 'draw' ? '#10b981' : '#ef4444';
            ctx.lineWidth = 2 / scale;
            ctx.setLineDash([5 / scale, 5 / scale]);
            ctx.beginPath();
            ctx.arc(mousePos.x, mousePos.y, brushSize / 2, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
        }
        ctx.restore();
    }, [originalImage, editedMask, polygons, currentPolygon, selectedPolygon, hoveredVertex, selectedVertex, isDrawingPolygon, drawMode, brushMode, brushSize, mousePos, opacity, scale, offsetX, offsetY, showMask, vertexRadius]);

    const downloadResults = async () => {
        saveCurrentMask();
        if (!window.JSZip) { alert('JSZip no cargado. Actualice la página.'); return; }
        const zip = new JSZip();
        const imagesFolder = zip.folder('imagenes');
        const masksFolder = zip.folder('mascaras');
        const metadataFolder = zip.folder('metadatos');
        const maxIndex = Math.min(imageFiles.length, maskFiles.length);

        for (let i = 0; i < maxIndex; i++) {
            const imageFile = imageFiles[i];
            const baseName = imageFile.file.name.replace(/\.[^/.]+$/, '');
            const imgBlob = await imageFile.file.slice(0, imageFile.file.size, imageFile.file.type);
            imagesFolder.file(imageFile.file.name, imgBlob);

            let maskCanvas;
            if (i === currentIndex && editedMask) {

                maskCanvas = editedMask;
            } else if (editedMasksCache.current[i]) {

                maskCanvas = editedMasksCache.current[i];
            } else {

                maskCanvas = document.createElement('canvas');
                maskCanvas.width = maskFiles[i].img.width;
                maskCanvas.height = maskFiles[i].img.height;
                const ctx = maskCanvas.getContext('2d');
                ctx.drawImage(maskFiles[i].img, 0, 0);
            }

            const binaryCanvas = document.createElement('canvas');
            binaryCanvas.width = maskCanvas.width;
            binaryCanvas.height = maskCanvas.height;
            const binaryCtx = binaryCanvas.getContext('2d');
            binaryCtx.drawImage(maskCanvas, 0, 0);
            const imageData = binaryCtx.getImageData(0, 0, binaryCanvas.width, binaryCanvas.height);
            const data = imageData.data;

            for (let j = 0; j < data.length; j += 4) {
                const value = data[j] > 128 ? 255 : 0;
                data[j] = value;
                data[j + 1] = value;
                data[j + 2] = value;
                data[j + 3] = 255;
            }
            binaryCtx.putImageData(imageData, 0, 0);

            const maskBlob = await new Promise(resolve => binaryCanvas.toBlob(resolve, 'image/png'));
            masksFolder.file(`${baseName}.png`, maskBlob);

            const metadata = {
                image: imageFile.file.name,
                mask: `${baseName}.png`,
                width: imageFile.img.width,
                height: imageFile.img.height,
                edited: !!editedMasksCache.current[i]
            };
            metadataFolder.file(`${baseName}_info.json`, JSON.stringify(metadata, null, 2));
        }

        try {
            const content = await zip.generateAsync({ type: 'blob' });
            const url = URL.createObjectURL(content);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'mascaras_editadas.zip';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error('Error de descarga:', error);
            alert('Descarga fallida. Inténtelo de nuevo.');
        }
    };

    const pairCount = Math.min(imageFiles.length, maskFiles.length);
    const hasBothFiles = imageFiles.length > 0 && maskFiles.length > 0;

    return (
        <div className="main-container">
            <h1 className="header-title">Modo Editar Máscaras</h1>
            <p className="header-subtitle">Refine máscaras con pincel o polígonos</p>
            {!hasBothFiles ? (
                <>
                    <input ref={imageInputRef} type="file" accept="image/*" multiple onChange={handleImageLoad} style={{ display: 'none' }} />
                    <input ref={maskInputRef} type="file" accept="image/*" multiple onChange={handleMaskLoad} style={{ display: 'none' }} />
                    <div className="info-box">
                        <div className="info-title">Instrucciones:</div>
                        <ul className="info-list">
                            <li><strong>Paso 1:</strong> Cargar imágenes originales</li>
                            <li><strong>Paso 2:</strong> Cargar imágenes de máscaras (mismo orden)</li>
                            <li><strong>Paso 3:</strong> Usar pincel o polígonos para refinar</li>
                        </ul>
                    </div>
                    <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginBottom: '20px', flexWrap: 'wrap' }}>
                        <button className="toolbar-button new-polygon" onClick={() => imageInputRef.current?.click()} style={{ fontSize: '14px', padding: '10px 24px' }}>
                            Seleccionar Imágenes {imageFiles.length > 0 && `(${imageFiles.length})`}
                        </button>
                        <button className="toolbar-button" onClick={() => maskInputRef.current?.click()} style={{ background: '#6366f1', color: 'white', fontSize: '14px', padding: '10px 24px' }}>
                            Seleccionar Máscaras {maskFiles.length > 0 && `(${maskFiles.length})`}
                        </button>
                    </div>
                    {(imageFiles.length > 0 || maskFiles.length > 0) && (
                        <div style={{ textAlign: 'center', padding: '12px', background: '#fef3c7', borderRadius: '8px', marginTop: '16px' }}>
                            <strong>Estado:</strong> {imageFiles.length} imágenes, {maskFiles.length} máscaras cargadas
                        </div>
                    )}
                </>
            ) : (
                <>
                    <div className="info-box">
                        <div className="info-title">Controles:</div>
                        <ul className="info-list">
                            <li><strong>Enter:</strong> Cerrar polígono actual</li>
                            <li><strong>Delete:</strong> Eliminar vértice o polígono</li>
                            <li><strong>Shift + Clic:</strong> Añadir vértice a polígono seleccionado</li>
                            <li><strong>O:</strong> Mostrar/Ocultar máscara</li>
                            <li><strong>+/-:</strong> Zoom in/out</li>
                        </ul>
                    </div>
                    <div className="nav-bar">
                        <button className="nav-button prev" onClick={goToPrevious} disabled={currentIndex === 0}>← Anterior</button>
                        <div className="nav-info">
                            <div className="nav-info-title">Par {currentIndex + 1} de {pairCount}</div>
                            <div className="nav-info-filename">{imageFiles[currentIndex]?.file.name}</div>
                            <div className="nav-info-vertices">Zoom: {(scale * 100).toFixed(0)}%</div>
                        </div>
                        <button className="nav-button next" onClick={goToNext} disabled={currentIndex >= pairCount - 1}>Siguiente →</button>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', gap: '16px', marginBottom: '16px', padding: '12px', background: 'white', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                        {/* Left: Mode + Tools */}
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <button className={`mode-button edit-mode ${drawMode === 'polygon' ? 'active' : ''}`} onClick={() => setDrawMode('polygon')}>Polígono</button>
                            <button className={`mode-button edit-mode ${drawMode === 'brush' ? 'active' : ''}`} onClick={() => setDrawMode('brush')}>Pincel</button>

                            {drawMode === 'polygon' && !isDrawingPolygon && (
                                <button onClick={startNewPolygon} style={{ padding: '8px 16px', background: '#3b82f6', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '13px' }}>+ Nuevo</button>
                            )}
                            {drawMode === 'polygon' && isDrawingPolygon && (
                                <button onClick={finishPolygon} disabled={currentPolygon.length < 3} style={{ padding: '8px 16px', background: '#10b981', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '13px' }}>Terminar</button>
                            )}

                            {drawMode === 'brush' && (
                                <>
                                    <div style={{ width: '1px', height: '32px', background: '#cbd5e1' }} />
                                    <button className={`mode-button draw-btn ${brushMode === 'draw' ? 'active' : ''}`} onClick={() => setBrushMode('draw')}>+</button>
                                    <button className={`mode-button erase-btn ${brushMode === 'erase' ? 'active' : ''}`} onClick={() => setBrushMode('erase')}>−</button>
                                    <input type="range" min="5" max="100" value={brushSize} onChange={(e) => setBrushSize(parseInt(e.target.value))} style={{ width: '100px' }} title={`Tamaño: ${brushSize}px`} />
                                    <span style={{ fontSize: '12px', color: '#64748b', fontWeight: '600' }}>{brushSize}px</span>
                                </>
                            )}
                        </div>

                        {/* Center: View Controls + Status */}
                        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', justifyContent: 'center' }}>
                            <div style={{ display: 'flex', gap: '2px', alignItems: 'center', background: '#f1f5f9', padding: '2px', borderRadius: '6px' }}>
                                <button onClick={zoomOut} style={{ padding: '4px 10px', background: 'transparent', color: '#475569', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '18px', fontWeight: 'bold' }} title="Zoom Out">−</button>
                                <span style={{ padding: '0 6px', fontSize: '13px', fontWeight: 'bold', color: '#1e293b', minWidth: '50px', textAlign: 'center' }}>{(scale * 100).toFixed(0)}%</span>
                                <button onClick={zoomIn} style={{ padding: '4px 10px', background: 'transparent', color: '#475569', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '18px', fontWeight: 'bold' }} title="Zoom In">+</button>
                                <button onClick={resetZoom} style={{ padding: '4px 8px', background: '#64748b', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '11px', fontWeight: '600' }} title="Reset">↺</button>
                            </div>

                            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                                <input type="checkbox" checked={showMask} onChange={(e) => setShowMask(e.target.checked)} style={{ cursor: 'pointer', width: '16px', height: '16px' }} />
                                <span style={{ fontSize: '13px', fontWeight: '600', color: '#475569' }}>Máscara</span>
                            </label>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <span style={{ fontSize: '12px', color: '#64748b' }}>Opacidad:</span>
                                <input type="range" min="10" max="100" value={opacity * 100} onChange={(e) => setOpacity(parseInt(e.target.value) / 100)} style={{ width: '80px' }} />
                                <span style={{ fontSize: '12px', color: '#64748b', fontWeight: '600', minWidth: '32px' }}>{Math.round(opacity * 100)}%</span>
                            </div>

                            {isDrawingPolygon && (
                                <div style={{ padding: '4px 10px', background: '#dbeafe', borderRadius: '6px', fontSize: '12px', color: '#1e40af', fontWeight: '600' }}>
                                    {currentPolygon.length} pts
                                </div>
                            )}
                            {shiftPressed && selectedPolygon !== null && drawMode === 'polygon' && !isDrawingPolygon && (
                                <div style={{ padding: '4px 10px', background: '#d1fae5', color: '#065f46', borderRadius: '6px', fontSize: '12px', fontWeight: '600' }}>
                                    ⇧ Añadir
                                </div>
                            )}
                        </div>

                        {/* Right: Actions */}
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                            {drawMode === 'polygon' && (
                                <button className="mode-button erase-btn" onClick={deleteSelectedPolygon} disabled={selectedPolygon === null} style={{ padding: '6px 12px', fontSize: '13px' }}>×</button>
                            )}
                            <button className="mode-button undo-btn" onClick={undo} disabled={undoStack.length === 0} style={{ padding: '6px 12px', fontSize: '13px' }} title="Deshacer">↶ {undoStack.length}</button>
                            <button className="mode-button reset-btn" onClick={resetAll} style={{ padding: '6px 12px', fontSize: '13px' }} title="Reiniciar">↻</button>
                        </div>
                    </div>
                    <div className="canvas-container" style={{ overflow: 'hidden', position: 'relative' }}>
                        <div className="canvas-overlay-small">{drawMode === 'brush' ? `Pincel: ${brushMode === 'draw' ? 'Dibujar' : 'Borrar'}` : 'Polígono'}</div>
                        {selectedPolygon !== null && shiftPressed && drawMode === 'polygon' && !isDrawingPolygon && (
                            <div className="canvas-overlay" style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#065f46', top: '40px' }}>Shift activado: Clic para añadir vértice</div>
                        )}
                        <div className="canvas-wrapper" style={{ overflow: 'auto', cursor: isPanning ? 'grabbing' : 'default' }}>
                            <canvas ref={canvasRef} className={`canvas-element ${isDrawing || draggedVertex ? 'dragging' : ''}`} onMouseDown={handleCanvasMouseDown} onMouseMove={handleCanvasMouseMove} onMouseUp={handleCanvasMouseUp} onMouseLeave={handleCanvasMouseLeave} onWheel={handleWheel} style={{ cursor: drawMode === 'brush' ? 'none' : 'crosshair' }} />
                        </div>
                    </div>
                    <div className="download-section">
                        <button className="download-button" onClick={downloadResults}>Descargar Máscaras Editadas (ZIP)</button>
                    </div>
                </>
            )}
        </div>
    );
};
window.EditMaskMode = EditMaskMode;