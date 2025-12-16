const CreateMaskMode = () => {
    const { useState, useRef, useEffect } = React;
    const [images, setImages] = useState([]);
    const [currentImageIndex, setCurrentImageIndex] = useState(0);
    const [polygons, setPolygons] = useState([]);
    const [currentPolygon, setCurrentPolygon] = useState([]);
    const [isDrawing, setIsDrawing] = useState(false);
    const [draggedVertex, setDraggedVertex] = useState(null);
    const [hoveredVertex, setHoveredVertex] = useState(null);
    const [selectedPolygon, setSelectedPolygon] = useState(null);
    const [selectedVertex, setSelectedVertex] = useState(null);
    const [vertexRadius, setVertexRadius] = useState(5);
    const [drawMode, setDrawMode] = useState('polygon');
    const [brushMode, setBrushMode] = useState('draw');
    const [brushSize, setBrushSize] = useState(30);
    const [brushMask, setBrushMask] = useState(null);
    const [isBrushing, setIsBrushing] = useState(false);
    const [lastBrushX, setLastBrushX] = useState(0);
    const [lastBrushY, setLastBrushY] = useState(0);
    const [mousePos, setMousePos] = useState(null);
    const [undoStack, setUndoStack] = useState([]);
    const [opacity, setOpacity] = useState(0.3);
    const [shiftPressed, setShiftPressed] = useState(false);
    const [scale, setScale] = useState(1);
    const [offsetX, setOffsetX] = useState(0);
    const [offsetY, setOffsetY] = useState(0);
    const [isPanning, setIsPanning] = useState(false);
    const [panStart, setPanStart] = useState({ x: 0, y: 0 });
    const [showMask, setShowMask] = useState(true);

    const canvasRef = useRef(null);
    const containerRef = useRef(null);
    const imageInputRef = useRef(null);

    const calculateVertexRadius = (width, height) => {
        const avgDimension = (width + height) / 2;
        return Math.max(5, Math.min(12, avgDimension / 150));
    };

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

    const handleImageLoad = async (e) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;
        const loadedImages = [];
        for (const file of files) {
            if (!file.type.startsWith('image/')) continue;
            const img = await loadImage(file);
            loadedImages.push({ name: file.name, file: file, data: img, polygons: [], brushMask: null });
        }
        if (loadedImages.length > 0) {
            setImages(loadedImages);
            setCurrentImageIndex(0);
            setPolygons([]);
            setCurrentPolygon([]);
            setIsDrawing(false);
            setBrushMask(null);
            setUndoStack([]);
            resetZoom();
            const radius = calculateVertexRadius(loadedImages[0].data.width, loadedImages[0].data.height);
            setVertexRadius(radius);
        }
    };

    const loadImage = (file) => {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => resolve(img);
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        });
    };

    const saveUndo = () => {
        const state = { polygons: JSON.parse(JSON.stringify(polygons)), brushMask: brushMask ? cloneBrushMask() : null };
        setUndoStack(prev => [...prev, state].slice(-20));
    };

    const cloneBrushMask = () => {
        if (!brushMask) return null;
        const clone = document.createElement('canvas');
        clone.width = brushMask.width;
        clone.height = brushMask.height;
        const ctx = clone.getContext('2d');
        ctx.drawImage(brushMask, 0, 0);
        return clone;
    };

    const undo = () => {
        if (undoStack.length === 0) return;
        const state = undoStack[undoStack.length - 1];
        setPolygons(state.polygons);
        setBrushMask(state.brushMask);
        setUndoStack(prev => prev.slice(0, -1));
    };

    const goToPreviousImage = () => {
        if (currentImageIndex > 0) {
            saveCurrentData();
            const newIndex = currentImageIndex - 1;
            setCurrentImageIndex(newIndex);
            setPolygons(images[newIndex].polygons || []);
            setBrushMask(images[newIndex].brushMask || null);
            setCurrentPolygon([]);
            setIsDrawing(false);
            setSelectedPolygon(null);
            setSelectedVertex(null);
            setUndoStack([]);
            resetZoom();
            const radius = calculateVertexRadius(images[newIndex].data.width, images[newIndex].data.height);
            setVertexRadius(radius);
        }
    };

    const goToNextImage = () => {
        if (currentImageIndex < images.length - 1) {
            saveCurrentData();
            const newIndex = currentImageIndex + 1;
            setCurrentImageIndex(newIndex);
            setPolygons(images[newIndex].polygons || []);
            setBrushMask(images[newIndex].brushMask || null);
            setCurrentPolygon([]);
            setIsDrawing(false);
            setSelectedPolygon(null);
            setSelectedVertex(null);
            setUndoStack([]);
            resetZoom();
            const radius = calculateVertexRadius(images[newIndex].data.width, images[newIndex].data.height);
            setVertexRadius(radius);
        }
    };

    const saveCurrentData = () => {
        if (images.length > 0) {
            const updatedImages = [...images];
            updatedImages[currentImageIndex].polygons = polygons;
            updatedImages[currentImageIndex].brushMask = brushMask;
            setImages(updatedImages);
        }
    };

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Shift') setShiftPressed(true);
            if (e.key === 'o' || e.key === 'O') setShowMask(prev => !prev);
            if (e.key === 'Enter' && isDrawing && currentPolygon.length >= 3) finishPolygon();
            if (e.key === 'Delete') {
                if (selectedVertex !== null) {
                    saveUndo();
                    const newPolygons = [...polygons];
                    const polygon = newPolygons[selectedVertex.polygonIndex];
                    polygon.splice(selectedVertex.vertexIndex, 1);
                    if (polygon.length < 3) {
                        newPolygons.splice(selectedVertex.polygonIndex, 1);
                        setSelectedPolygon(null);
                    }
                    setPolygons(newPolygons);
                    setSelectedVertex(null);
                } else if (selectedPolygon !== null) deleteSelectedPolygon();
            }
        };
        const handleKeyUp = (e) => { if (e.key === 'Shift') setShiftPressed(false); };
        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);
        };
    }, [isDrawing, currentPolygon, selectedPolygon, selectedVertex, polygons]);

    const startNewPolygon = () => {
        if (isDrawing) finishPolygon();
        setCurrentPolygon([]);
        setIsDrawing(true);
        setSelectedPolygon(null);
        setSelectedVertex(null);
    };

    const finishPolygon = () => {
        if (currentPolygon.length >= 3) {
            saveUndo();
            setPolygons([...polygons, currentPolygon]);
            setCurrentPolygon([]);
            setIsDrawing(false);
        }
    };

    const resetAll = () => {
        if (window.confirm('¿Estás seguro de que deseas eliminar todas las máscaras de esta imagen?')) {
            saveUndo();
            setPolygons([]);
            setCurrentPolygon([]);
            setIsDrawing(false);
            setBrushMask(null);
            setSelectedPolygon(null);
            setSelectedVertex(null);
        }
    };

    const deleteSelectedPolygon = () => {
        if (selectedPolygon !== null) {
            saveUndo();
            const newPolygons = [...polygons];
            newPolygons.splice(selectedPolygon, 1);
            setPolygons(newPolygons);
            setSelectedPolygon(null);
            setSelectedVertex(null);
        }
    };

    const handleCanvasMouseDown = (e) => {
        if (!images[currentImageIndex]) return;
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
            if (clickedVertex && !isDrawing) {
                setDraggedVertex(clickedVertex);
                setSelectedPolygon(clickedVertex.polygonIndex);
                setSelectedVertex(clickedVertex);
                return;
            }
            const clickedPoly = findPolygonAt(x, y);
            if (clickedPoly !== null && !isDrawing) {
                setSelectedPolygon(clickedPoly);
                setSelectedVertex(null);
                if (shiftPressed) {
                    const nearestEdge = findNearestEdge(clickedPoly, x, y);
                    if (nearestEdge !== null) {
                        saveUndo();
                        const newPolygons = [...polygons];
                        newPolygons[clickedPoly].splice(nearestEdge.insertIndex, 0, { x, y });
                        setPolygons(newPolygons);
                    }
                }
                return;
            }
            if (isDrawing) setCurrentPolygon([...currentPolygon, { x, y }]);
            else if (!shiftPressed) { setSelectedPolygon(null); setSelectedVertex(null); }
        } else if (drawMode === 'brush') {
            if (!brushMask) {
                const img = images[currentImageIndex].data;
                const newMask = document.createElement('canvas');
                newMask.width = img.width;
                newMask.height = img.height;
                setBrushMask(newMask);
            }
            saveUndo();
            setIsBrushing(true);
            setLastBrushX(x);
            setLastBrushY(y);
            drawBrushStroke(x, y, x, y);
        }
    };

    const handleCanvasMouseMove = (e) => {
        if (!images[currentImageIndex]) return;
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
            } else {
                const hovered = findVertexAt(x, y);
                setHoveredVertex(hovered);
            }
        } else if (drawMode === 'brush' && isBrushing) {
            drawBrushStroke(lastBrushX, lastBrushY, x, y);
            setLastBrushX(x);
            setLastBrushY(y);
        }
    };

    const handleCanvasMouseUp = () => { setDraggedVertex(null); setIsBrushing(false); setIsPanning(false); };
    const handleCanvasMouseLeave = () => { setMousePos(null); setDraggedVertex(null); setIsBrushing(false); setIsPanning(false); };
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
        if (!brushMask) return;
        const ctx = brushMask.getContext('2d');
        ctx.lineWidth = brushSize;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (brushMode === 'draw') {
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = 'white';
        } else {
            ctx.globalCompositeOperation = 'destination-out';
            ctx.strokeStyle = 'rgba(0,0,0,1)';
        }
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
    };

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || !images[currentImageIndex]) return;
        const img = images[currentImageIndex].data;
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.save();
        ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
        ctx.clearRect(0, 0, img.width, img.height);
        ctx.drawImage(img, 0, 0);

        if (showMask) {
            if (brushMask) {
                ctx.globalAlpha = opacity;
                ctx.globalCompositeOperation = 'source-over';
                const tempCanvas = document.createElement('canvas');
                tempCanvas.width = brushMask.width;
                tempCanvas.height = brushMask.height;
                const tempCtx = tempCanvas.getContext('2d');
                tempCtx.drawImage(brushMask, 0, 0);
                const imageData = tempCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
                const data = imageData.data;
                for (let i = 0; i < data.length; i += 4) {
                    if (data[i] > 128) {
                        data[i] = 139;
                        data[i + 1] = 92;
                        data[i + 2] = 246;
                    }
                }
                tempCtx.putImageData(imageData, 0, 0);
                ctx.drawImage(tempCanvas, 0, 0);
                ctx.globalAlpha = 1;
            }

            polygons.forEach((polygon, idx) => {
                if (polygon.length < 2) return;
                ctx.fillStyle = idx === selectedPolygon ? 'rgba(139, 92, 246, 0.4)' : 'rgba(139, 92, 246, 0.3)';
                ctx.strokeStyle = idx === selectedPolygon ? '#6d28d9' : '#a855f7';
                ctx.lineWidth = 2 / scale;
                ctx.beginPath();
                ctx.moveTo(polygon[0].x, polygon[0].y);
                for (let i = 1; i < polygon.length; i++) ctx.lineTo(polygon[i].x, polygon[i].y);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            });

            if (isDrawing && currentPolygon.length > 0) {
                ctx.fillStyle = 'rgba(139, 92, 246, 0.4)';
                ctx.strokeStyle = '#a855f7';
                ctx.lineWidth = 2 / scale;
                ctx.beginPath();
                ctx.moveTo(currentPolygon[0].x, currentPolygon[0].y);
                for (let i = 1; i < currentPolygon.length; i++) ctx.lineTo(currentPolygon[i].x, currentPolygon[i].y);
                if (currentPolygon.length >= 3) { ctx.closePath(); ctx.fill(); }
                ctx.stroke();
            }
        }

        if (drawMode === 'polygon') {
            polygons.forEach((polygon, pIdx) => {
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
            });

            currentPolygon.forEach(vertex => {
                ctx.fillStyle = '#8b5cf6';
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
    }, [images, currentImageIndex, polygons, currentPolygon, selectedPolygon, hoveredVertex, selectedVertex, isDrawing, brushMask, drawMode, brushMode, brushSize, mousePos, opacity, scale, offsetX, offsetY, showMask, vertexRadius]);

    const downloadResults = async () => {
        saveCurrentData();
        const zip = new JSZip();
        const imagesFolder = zip.folder('images');
        const masksFolder = zip.folder('masks');
        const metadataFolder = zip.folder('metadata');

        for (let i = 0; i < images.length; i++) {
            const imgData = images[i];
            const baseName = imgData.name.replace(/\.[^/.]+$/, '');
            imagesFolder.file(imgData.name, imgData.file);

            const maskCanvas = document.createElement('canvas');
            maskCanvas.width = imgData.data.width;
            maskCanvas.height = imgData.data.height;
            const maskCtx = maskCanvas.getContext('2d');

            maskCtx.fillStyle = 'black';
            maskCtx.fillRect(0, 0, maskCanvas.width, maskCanvas.height);

            if (imgData.brushMask) {
                maskCtx.globalCompositeOperation = 'source-over';
                maskCtx.drawImage(imgData.brushMask, 0, 0);
            }

            if (imgData.polygons && imgData.polygons.length > 0) {
                maskCtx.globalCompositeOperation = 'source-over';
                maskCtx.fillStyle = 'white';
                imgData.polygons.forEach(polygon => {
                    if (polygon.length < 3) return;
                    maskCtx.beginPath();
                    maskCtx.moveTo(polygon[0].x, polygon[0].y);
                    for (let j = 1; j < polygon.length; j++) {
                        maskCtx.lineTo(polygon[j].x, polygon[j].y);
                    }
                    maskCtx.closePath();
                    maskCtx.fill();
                });
            }

            const maskBlob = await new Promise(resolve => maskCanvas.toBlob(resolve, 'image/png'));
            masksFolder.file(`${baseName}.png`, maskBlob);

            if (imgData.polygons && imgData.polygons.length > 0) {
                const metadata = {
                    image: imgData.name,
                    width: imgData.data.width,
                    height: imgData.data.height,
                    polygons: imgData.polygons,
                    polygon_count: imgData.polygons.length
                };
                metadataFolder.file(`${baseName}_polygons.json`, JSON.stringify(metadata, null, 2));
            }
        }

        const content = await zip.generateAsync({ type: 'blob' });
        const url = URL.createObjectURL(content);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'boundary_masks.zip';
        a.click();
        URL.revokeObjectURL(url);
    };

    const totalPolygons = images.reduce((sum, img) => sum + (img.polygons?.length || 0), 0);
    const hasBrushContent = images.some(img => img.brushMask);

    return (
        <div className="main-container">
            <input ref={imageInputRef} type="file" accept="image/*" multiple onChange={handleImageLoad} style={{ display: 'none' }} />
            {images.length === 0 ? (
                <>
                    <div className="info-box">
                        <div className="info-title">Modo Crear - Instrucciones:</div>
                        <ul className="info-list">
                            <li><strong>Paso 1:</strong> Seleccione imágenes</li>
                            <li><strong>Paso 2:</strong> Elija modo Polígono o Pincel</li>
                            <li><strong>Paso 3:</strong> Dibuje máscaras y descargue</li>
                        </ul>
                    </div>
                    <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginBottom: '20px', flexWrap: 'wrap' }}>
                        <button className="toolbar-button new-polygon" onClick={() => imageInputRef.current?.click()} style={{ fontSize: '14px', padding: '10px 24px' }}>Seleccionar Imágenes</button>
                    </div>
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
                        <button className="nav-button prev" onClick={goToPreviousImage} disabled={currentImageIndex === 0}>← Anterior</button>
                        <div className="nav-info">
                            <div className="nav-info-title">Imagen {currentImageIndex + 1} de {images.length}</div>
                            <div className="nav-info-filename">{images[currentImageIndex]?.name}</div>
                            <div className="nav-info-vertices">{polygons.length} polígono{polygons.length !== 1 ? 's' : ''} • Zoom: {(scale * 100).toFixed(0)}%</div>
                        </div>
                        <button className="nav-button next" onClick={goToNextImage} disabled={currentImageIndex === images.length - 1}>Siguiente →</button>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr auto', gap: '16px', marginBottom: '16px', padding: '12px', background: 'white', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                        {/* Left: Mode + Tools */}
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <button className={`mode-button create-mode ${drawMode === 'polygon' ? 'active' : ''}`} onClick={() => setDrawMode('polygon')}>Polígono</button>
                            <button className={`mode-button create-mode ${drawMode === 'brush' ? 'active' : ''}`} onClick={() => setDrawMode('brush')}>Pincel</button>

                            {drawMode === 'polygon' && !isDrawing && (
                                <button onClick={startNewPolygon} style={{ padding: '8px 16px', background: '#8b5cf6', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontWeight: '600', fontSize: '13px' }}>+ Nuevo</button>
                            )}
                            {drawMode === 'polygon' && isDrawing && (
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

                            {isDrawing && (
                                <div style={{ padding: '4px 10px', background: '#dbeafe', borderRadius: '6px', fontSize: '12px', color: '#1e40af', fontWeight: '600' }}>
                                    {currentPolygon.length} pts
                                </div>
                            )}
                            {shiftPressed && selectedPolygon !== null && drawMode === 'polygon' && (
                                <div style={{ padding: '4px 10px', background: '#d1fae5', color: '#065f46', borderRadius: '6px', fontSize: '12px', fontWeight: '600' }}>
                                    ⇧ Añadir
                                </div>
                            )}
                        </div>

                        {/* Right: Actions */}
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                            {drawMode === 'polygon' && (
                                <button className="mode-button erase-btn" onClick={deleteSelectedPolygon} disabled={selectedPolygon === null} style={{ padding: '6px 15px', fontSize: '13px' }}>×</button>
                            )}
                            <button className="mode-button undo-btn" onClick={undo} disabled={undoStack.length === 0} style={{ padding: '6px 12px', fontSize: '13px' }} title="Deshacer">↶ {undoStack.length}</button>
                            <button className="mode-button reset-btn" onClick={resetAll} style={{ padding: '6px 12px', fontSize: '13px' }} title="Reiniciar">↻</button>
                        </div>
                    </div>
                    <div className="canvas-container" style={{ overflow: 'hidden', position: 'relative' }}>
                        {isDrawing && currentPolygon.length === 0 && (
                            <div className="canvas-overlay">Clic para añadir vértices • Enter para cerrar</div>
                        )}
                        {selectedPolygon !== null && shiftPressed && drawMode === 'polygon' && !isDrawing && (
                            <div className="canvas-overlay" style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#065f46' }}>Shift activado: Clic para añadir vértice</div>
                        )}
                        <div className="canvas-wrapper" style={{ overflow: 'auto', cursor: isPanning ? 'grabbing' : 'default' }}>
                            <canvas ref={canvasRef} className={`canvas-element ${draggedVertex || isBrushing ? 'dragging' : ''}`} onMouseDown={handleCanvasMouseDown} onMouseMove={handleCanvasMouseMove} onMouseUp={handleCanvasMouseUp} onMouseLeave={handleCanvasMouseLeave} onWheel={handleWheel} onContextMenu={(e) => e.preventDefault()} style={drawMode === 'brush' ? { cursor: 'none' } : {}} />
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
window.CreateMaskMode = CreateMaskMode;