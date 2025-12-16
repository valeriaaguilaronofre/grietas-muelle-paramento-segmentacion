const MainApp = () => {
    const { useState } = React;
    const [selectedMode, setSelectedMode] = useState(null);

    const Header = () => (
        <div className="app-header">
            <div className="header-content">
                <div className="header-logos">
                    <img src="./logos/puertos-del-estado.png" alt="Puertos del Estado" className="header-logo" />
                    <img src="./logos/ports-40.png" alt="Ports 4.0" className="header-logo" />
                    <img src="./logos/autoridad-portuaria-de-barcelona.png" alt="Port de Barcelona" className="header-logo" />
                </div>
                <div className="header-title-section">
                    <h1 className="header-main-title">Idea 4.44</h1>
                    <p className="header-subtitle">Detección de grietas en el paramento del muelle</p>
                </div>
            </div>
        </div>
    );

    if (selectedMode === 'create') {
        return (
            <div>
                <Header />
                <div className="content-wrapper">
                    <div style={{ textAlign: 'center', padding: '10px', background: '#f8fafc', marginBottom: '20px', borderRadius: '8px' }}>
                        <button
                            onClick={() => setSelectedMode(null)}
                            style={{
                                padding: '8px 16px',
                                background: '#64748b',
                                color: 'white',
                                border: 'none',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontSize: '14px'
                            }}
                        >
                            ← Volver a Selección de Modo
                        </button>
                    </div>
                    <CreateMaskMode />
                </div>
            </div>
        );
    }

    if (selectedMode === 'edit') {
        return (
            <div>
                <Header />
                <div className="content-wrapper">
                    <div style={{ textAlign: 'center', padding: '10px', background: '#f8fafc', marginBottom: '20px', borderRadius: '8px' }}>
                        <button
                            onClick={() => setSelectedMode(null)}
                            style={{
                                padding: '8px 16px',
                                background: '#64748b',
                                color: 'white',
                                border: 'none',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontSize: '14px'
                            }}
                        >
                            ← Volver a Selección de Modo
                        </button>
                    </div>
                    <EditMaskMode />
                </div>
            </div>
        );
    }

    return (
        <div>
            <Header />
            <div className="content-wrapper">
                <div className="main-container">
                    <h1 className="header-title">Editor de Máscaras de Límites</h1>
                    <p className="header-subtitle">Seleccione su flujo de trabajo</p>

                    <div style={{ maxWidth: '900px', margin: '0 auto' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginTop: '40px' }}>
                            {/* Create Mode Card */}
                            <div
                                onClick={() => setSelectedMode('create')}
                                style={{
                                    background: 'white',
                                    borderRadius: '12px',
                                    padding: '32px',
                                    cursor: 'pointer',
                                    border: '2px solid #e2e8f0',
                                    transition: 'all 0.3s',
                                    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)'
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.borderColor = '#8b5cf6';
                                    e.currentTarget.style.transform = 'translateY(-4px)';
                                    e.currentTarget.style.boxShadow = '0 12px 24px rgba(139, 92, 246, 0.2)';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.borderColor = '#e2e8f0';
                                    e.currentTarget.style.transform = 'translateY(0)';
                                    e.currentTarget.style.boxShadow = '0 4px 6px rgba(0, 0, 0, 0.1)';
                                }}
                            >
                                <div style={{ textAlign: 'center' }}>
                                    <div style={{ fontSize: '48px', marginBottom: '16px', color: '#8b5cf6' }}>●</div>
                                    <h2 style={{ fontSize: '24px', fontWeight: 'bold', color: '#1e293b', marginBottom: '12px' }}>
                                        Crear Máscaras
                                    </h2>
                                    <p style={{ color: '#64748b', marginBottom: '20px', lineHeight: '1.6' }}>
                                        Comience desde cero. Cargue imágenes y dibuje polígonos para crear máscaras de límites.
                                    </p>
                                    <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', textAlign: 'left' }}>
                                        <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#8b5cf6', marginBottom: '8px' }}>
                                            Características:
                                        </div>
                                        <ul style={{ fontSize: '13px', color: '#64748b', marginLeft: '20px', lineHeight: '1.8' }}>
                                            <li>Dibujar polígonos precisos</li>
                                            <li>Arrastrar vértices para ajustar</li>
                                            <li>Cargar imágenes individuales</li>
                                            <li>Exportar máscaras + coordenadas JSON</li>
                                        </ul>
                                    </div>
                                    <button
                                        style={{
                                            marginTop: '20px',
                                            width: '100%',
                                            padding: '12px',
                                            background: '#8b5cf6',
                                            color: 'white',
                                            border: 'none',
                                            borderRadius: '8px',
                                            fontSize: '16px',
                                            fontWeight: 'bold',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        Comenzar a Crear →
                                    </button>
                                </div>
                            </div>

                            {/* Edit Mode Card */}
                            <div
                                onClick={() => setSelectedMode('edit')}
                                style={{
                                    background: 'white',
                                    borderRadius: '12px',
                                    padding: '32px',
                                    cursor: 'pointer',
                                    border: '2px solid #e2e8f0',
                                    transition: 'all 0.3s',
                                    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.1)'
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.borderColor = '#3b82f6';
                                    e.currentTarget.style.transform = 'translateY(-4px)';
                                    e.currentTarget.style.boxShadow = '0 12px 24px rgba(59, 130, 246, 0.2)';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.borderColor = '#e2e8f0';
                                    e.currentTarget.style.transform = 'translateY(0)';
                                    e.currentTarget.style.boxShadow = '0 4px 6px rgba(0, 0, 0, 0.1)';
                                }}
                            >
                                <div style={{ textAlign: 'center' }}>
                                    <div style={{ fontSize: '48px', marginBottom: '16px', color: '#3b82f6' }}>◐</div>
                                    <h2 style={{ fontSize: '24px', fontWeight: 'bold', color: '#1e293b', marginBottom: '12px' }}>
                                        Editar Máscaras
                                    </h2>
                                    <p style={{ color: '#64748b', marginBottom: '20px', lineHeight: '1.6' }}>
                                        Refine máscaras existentes. Cargue imágenes y máscaras, luego edite con herramientas de pincel.
                                    </p>
                                    <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', textAlign: 'left' }}>
                                        <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#3b82f6', marginBottom: '8px' }}>
                                            Características:
                                        </div>
                                        <ul style={{ fontSize: '13px', color: '#64748b', marginLeft: '20px', lineHeight: '1.8' }}>
                                            <li>Herramientas de dibujar y borrar</li>
                                            <li>Tamaño de pincel ajustable</li>
                                            <li>Sistema de deshacer de 20 niveles</li>
                                            <li>Cargar pares imagen + máscara</li>
                                        </ul>
                                    </div>
                                    <button
                                        style={{
                                            marginTop: '20px',
                                            width: '100%',
                                            padding: '12px',
                                            background: '#3b82f6',
                                            color: 'white',
                                            border: 'none',
                                            borderRadius: '8px',
                                            fontSize: '16px',
                                            fontWeight: 'bold',
                                            cursor: 'pointer'
                                        }}
                                    >
                                        Comenzar a Editar →
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Info Section */}
                        <div style={{
                            marginTop: '40px',
                            padding: '24px',
                            background: '#dbeafe',
                            border: '1px solid #93c5fd',
                            borderRadius: '12px'
                        }}>
                            <h3 style={{ fontSize: '18px', color: '#1e40af', marginBottom: '12px', fontWeight: 'bold' }}>
                                Guía Rápida
                            </h3>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                                <div>
                                    <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#1e40af', marginBottom: '4px' }}>
                                        Modo Crear - Mejor para:
                                    </div>
                                    <ul style={{ fontSize: '13px', color: '#1e40af', marginLeft: '20px', lineHeight: '1.6' }}>
                                        <li>Nuevas anotaciones desde cero</li>
                                        <li>Formas geométricas (edificios, muelles)</li>
                                        <li>Definiciones precisas de límites</li>
                                        <li>Necesita datos de polígonos vectoriales</li>
                                    </ul>
                                </div>
                                <div>
                                    <div style={{ fontSize: '14px', fontWeight: 'bold', color: '#1e40af', marginBottom: '4px' }}>
                                        Modo Editar - Mejor para:
                                    </div>
                                    <ul style={{ fontSize: '13px', color: '#1e40af', marginLeft: '20px', lineHeight: '1.6' }}>
                                        <li>Refinar máscaras generadas por IA</li>
                                        <li>Corregir errores de detección</li>
                                        <li>Formas orgánicas/irregulares</li>
                                        <li>Retoques y correcciones rápidas</li>
                                    </ul>
                                </div>
                            </div>
                        </div>

                        {/* Export Info */}
                        <div style={{
                            marginTop: '24px',
                            padding: '16px',
                            background: '#f1f5f9',
                            borderRadius: '8px',
                            fontSize: '13px',
                            color: '#475569',
                            textAlign: 'center'
                        }}>
                            <strong>Ambos modos exportan archivos ZIP organizados</strong> con carpetas separadas para imágenes, máscaras y metadatos
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

ReactDOM.render(<MainApp />, document.getElementById('root'));