![Banner](docs/banner.png)

# Detección de grietas/deterioros en el paramento del Muelle de Barcelona

**Proyecto Puertos 4.0 I-4.44**  
Sistema de detección automática de grietas en infraestructuras portuarias mediante deep learning y visión por computador.

---

## Descripción

Este proyecto implementa un pipeline de dos fases para detectar grietas en paramentos de muelles:

1. **Fase 1**: Anotación manual para segmentación de muros usando U-Net con encoder ResNet34 pre-entrenado en ImageNet
2. **Fase 2**: Detección de grietas mediante filtros tradicionales de visión por computador, seguido de refinamiento manual y re-entrenamiento con U-Net

El sistema permite inspeccionar automáticamente fotografías de muelles y generar máscaras binarias que identifican la ubicación y extensión de las grietas detectadas.

---

## Flujo de Trabajo

![Diagrama de proceso](docs/workflow-diagram.svg)

### Entrada
- Fotografías RGB de paramentos de muelles
- Resolución: 1920x1080px

### Salida
- Máscaras binarias PNG (blanco = grieta, negro = fondo)
- Mapas de probabilidad (0-255)
- Métricas de evaluación (Dice Score, IoU)
- Visualizaciones superpuestas

---

## Proceso Técnico

### Fase 1: Segmentación de Muros

**Objetivo**: Identificar la región del paramento del muelle en la imagen completa

#### 1.1. Anotación Manual

Creación de máscaras de entrenamiento mediante herramienta de polígonos (modo creación):

- 320 máscaras train/val
- 80 máscaras test

[![Annotation Tool](docs/annotation-tool.png)](https://github.com/valeriaaguilaronofre/paramento-muelle-segmentacion/annotation-tool/)

**Acceso**: [Herramienta de Anotación](https://github.com/valeriaaguilaronofre/paramento-muelle-segmentacion/annotation-tool/)

#### 1.2. Entrenamiento U-Net

- **Arquitectura**: U-Net + ResNet34 encoder
- **Pre-entrenamiento**: ImageNet
- **Dataset**: 400 imágenes (320 train/val, 80 test)
- **Precisión**: ~96.5% Dice Score
- **Resultado**: `models/docks.pth`

### Fase 2: Detección de Grietas

**Objetivo**: Detectar grietas dentro de las áreas de muro segmentadas

#### 2.1. Filtros Tradicionales

Aplicación de filtros de visión por computador:

**Parámetros utilizados**:
```python
GAMMA = 0.05                    # Corrección gamma para realce
THRESHOLD = 138                 # Umbral de binarización
SOBEL_KSIZE = 9                 # Tamaño de kernel Sobel
CLAHE_CLIP_LIMIT = 3.0          # Límite CLAHE
CLAHE_TILE_SIZE = (9, 9)        # Tamaño de tile CLAHE
GAUSSIAN_KSIZE = (9, 9)         # Kernel Gaussian blur
GAUSSIAN_SIGMA = 9              # Sigma Gaussian blur
```

**Pipeline de filtros**:
1. Conversión a escala de grises
2. Corrección gamma (γ=0.05)
3. Detección de bordes Sobel (ksize=9)
4. Ecualización adaptativa de histograma (CLAHE)
5. Suavizado Gaussiano
6. Binarización (threshold=138)
7. Máscara con región de muro (Fase 1)

#### 2.2. Refinamiento Manual

Uso de herramienta de edición (modo edición) para eliminar falsos positivos y mejorar máscaras:
- Pincel para añadir/borrar regiones
- Polígonos para correcciones grandes

#### 2.3. Re-entrenamiento U-Net

- **Dataset**: 400 imágenes refinadas (320 train/val, 80 test)
- **Precisión**: ~60% Dice Score (limitado por complejidad y cantidad de datos)
- **Resultado**: `models/cracks.pth`

**Inferencia**: 100 imágenes nuevas procesadas

---

## Visor Web Interactivo

Aplicación web para ejecutar el modelo entrenado y visualizar resultados:

[![Web Viewer](docs/map-viewer.png)](https://www.paramento-muelle-segmentacion.es/index.html)

**Funcionalidades**:
- Carga de imágenes individuales
- Ejecución del modelo `cracks.pth`
- Visualización interactiva de resultados
- Descarga de máscaras y métricas

**Acceso**: [https://www.paramento-muelle-segmentacion.es/index.html](https://www.paramento-muelle-segmentacion.es/index.html)

---

## Stack Tecnológico

![Tech Stack](docs/tech-stack.svg)

---

## Instalación

### Requisitos
- Python 3.8+
- CUDA 11.8+ (opcional, para GPU)
- 8GB RAM mínimo

### Setup Automático (Windows)
```bash
setup_env.bat
```

### Setup Manual
```bash
python -m venv venv
venv\Scripts\activate   # Windows

pip install -r requirements.txt
```

---

## Uso

### 1. Entrenar Modelo de Segmentación de Muros
```bash
python scripts/train.py data/ --epochs 50
```

### 2. Evaluar Modelo
```bash
python scripts/test.py data/ models/model.pth
```

### 3. Inferencia en Nuevas Imágenes
```bash
python scripts/inference.py input_images/ output_masks/
```

---

## Estructura del Dataset
```
data/
├── train/
│   ├── images/      # 256 imágenes (80% de 320)
│   └── masks/       # 256 máscaras binarias
├── val/
│   ├── images/      # 64 imágenes (20% de 320)
│   └── masks/       # 64 máscaras binarias
└── test/
    ├── images/      # 80 imágenes (20% del total)
    └── masks/       # 80 máscaras binarias
```

**Nota**: Las imágenes y máscaras deben tener el mismo nombre base (ej: `muelle_001.jpg` + `muelle_001.png`)

---

## Modelos Pre-entrenados

Los modelos `.pth` no están incluidos en el repositorio debido a su tamaño.

**Descargar**:
- `docks.pth` (segmentación de muros): [Enlace de descarga](https://drive.google.com/file/d/1daE8dQInQasZ0rQfoyqUHiAYRLQ44ysy/view?usp=sharing)
- `cracks.pth` (detección de grietas): [Enlace de descarga](https://drive.google.com/file/d/1OSRcZYgWgD9Rs1U2NqoEW_w6Q9KxIRJI/view?usp=sharing)

Colocar los archivos en la carpeta `models/`

---

## Herramienta de Anotación

La herramienta web de anotación incluye dos modos:

- **Modo Creación**: Crear máscaras desde cero usando polígonos y pincel
- **Modo Edición**: Refinar máscaras existentes

Acceso local:
```bash
cd annotation-tool
python -m http.server 8000
# Abrir http://localhost:8000
```

---

## Resultados

### Fase 1 - Segmentación de Muros
- **Dice Score**: 96.5%
- **IoU**: 93.48%
- **Tiempo de inferencia**: ~200ms por imagen (GPU)

### Fase 2 - Detección de Grietas
- **Dice Score**: 60%
- **IoU**: 43%
- **Tiempo de inferencia**: ~300ms por imagen (GPU)

**Nota**: La precisión de Fase 2 es limitada debido a:
1. Alto nivel de detalle requerido
2. Variabilidad en tipos de grietas
3. Dataset relativamente pequeño (400 imágenes)

Se recomienda aumentar el dataset a 2000+ imágenes para mejorar la precisión.

---

## Licencias

### Código y Herramienta de Anotación
**MIT License** de libre uso, modificación y distribución

### Web Viewer
**Copyright © 2025 con todos los derechos reservados**

El visor web interactivo ([paramento-muelle-segmentacion.es](https://www.paramento-muelle-segmentacion.es/index.html)) es propiedad exclusiva del autor.

---

## Metodología

Este proyecto se fundamenta en el Trabajo Final de Estudios *"[Detecció de deterioraments a partir d'un estudi fotogramètric per a la conservació del Moll de Barcelona](https://upcommons.upc.edu/entities/publication/0b45e17e-6a55-4826-b962-451c5c18334e)"* (Universidad Politécnica de Cataluña, 2024), que establece las bases teóricas para la detección de deterioros en infraestructuras portuarias mediante técnicas fotogramétricas.

La implementación técnica utiliza la librería [segmentation_models_pytorch](https://github.com/qubvel-org/segmentation_models.pytorch) (MIT License) para la arquitectura U-Net con encoder ResNet34.

---

## Citación

Si utilizas este proyecto en tu investigación, por favor cita:
```bibtex
@misc{paramento-muelle-segmentacion,
  author = {Aguilar, Valeria and Valls, Xavi},
  title = {Detección de Grietas en Paramentos de Muelles},
  year = {2025},
  publisher = {GitHub},
  journal = {GitHub repository},
  howpublished = {\url{https://github.com/valeriaaguilaronofre/paramento-muelle-segmentacion}}
}
```

---

## Contacto

**Proyecto Puertos 4.0 I-4.44**  
Autoridad Portuaria de Barcelona

- **Xavi Valls** - Facilitador técnico
- **Valeria Aguilar** - Desarrollo e implementación

---

## Agradecimientos

Este proyecto ha sido desarrollado en el marco del programa **Puertos 4.0** de Puertos del Estado, con el apoyo de la Autoridad Portuaria de Barcelona.
