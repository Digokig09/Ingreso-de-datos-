// ui_cenis.js — Modales sin ventanas nativas y Scroll superior sincronizado (sin duplicar dropdowns de config.js)
(function () {
    const style = document.createElement('style');
    style.textContent = `
        /* Badges sin encimarse */
        .tabla-ismerely td span[class*="rounded-full"],
        .badge-monto {
            display: inline-flex !important;
            align-items: center !important;
            white-space: nowrap !important;
            line-height: 1.2 !important;
            padding: 4px 10px !important;
        }
        .tabla-ismerely th, .tabla-ismerely td {
            vertical-align: middle !important;
        }

        /* Estilo Ismerely para selects dinámicos (como la tabla de vales) sin duplicar wrappers */
        .tabla-ismerely select,
        select.select-ismerely-clean {
            appearance: none !important;
            -webkit-appearance: none !important;
            background-color: #ffffff !important;
            background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23e6007e' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'%3E%3C/polyline%3E%3C/svg%3E") !important;
            background-repeat: no-repeat !important;
            background-position: right 10px center !important;
            background-size: 12px !important;
            border: 1.5px solid #f3cde2 !important;
            border-radius: 10px !important;
            padding: 6px 30px 6px 10px !important;
            font-weight: 600 !important;
            font-size: 12px !important;
            color: #2b1926 !important;
            cursor: pointer !important;
            transition: all 0.18s ease !important;
            box-shadow: 0 1px 2px rgba(43, 25, 38, 0.05) !important;
        }
        .tabla-ismerely select:hover,
        select.select-ismerely-clean:hover {
            border-color: #e6007e !important;
            background-color: #fff8fc !important;
        }
        .tabla-ismerely select:focus,
        select.select-ismerely-clean:focus {
            outline: none !important;
            border-color: #e6007e !important;
            box-shadow: 0 0 0 3px rgba(230, 0, 126, 0.14) !important;
        }

        /* Scrollbar superior sincronizada en historiales */
        .scroll-sync-top {
            overflow-x: auto;
            overflow-y: hidden;
            height: 12px;
            margin-bottom: 8px;
            border-radius: 999px;
            background: #fdf2f8;
        }
        .scroll-sync-top::-webkit-scrollbar,
        .overflow-x-auto::-webkit-scrollbar {
            height: 9px;
            width: 9px;
        }
        .scroll-sync-top::-webkit-scrollbar-thumb,
        .overflow-x-auto::-webkit-scrollbar-thumb {
            background: linear-gradient(90deg, #e6007e, #8cc63f);
            border-radius: 999px;
        }
        .scroll-sync-top::-webkit-scrollbar-track,
        .overflow-x-auto::-webkit-scrollbar-track {
            background: #fce7f3;
            border-radius: 999px;
        }
        @keyframes modalPop {
            from { opacity: 0; transform: scale(0.94) translateY(6px); }
            to { opacity: 1; transform: scale(1) translateY(0); }
        }
        .cenis-modal-box { animation: modalPop 0.18s ease-out; }
    `;
    document.head.appendChild(style);

    function crearModalBase({ titulo, mensaje, conCancelar = false, onAceptar, onCancelar }) {
        const prev = document.getElementById('cenisDialogOverlay');
        if (prev) prev.remove();

        const esError = /error|fall[óo]|denegado|no se pudo/i.test(mensaje);
        const esExito = /exitos|guardad|enviad|importad|subieron|validado|✓/i.test(mensaje) && !esError;
        const colorBarra = esError ? '#e11d48' : (esExito ? '#8cc63f' : '#e6007e');
        const badgeTexto = esError ? 'Aviso del Sistema' : (esExito ? 'Operación Completada' : 'Confirmación CENIS');

        const overlay = document.createElement('div');
        overlay.id = 'cenisDialogOverlay';
        overlay.style.cssText = 'position:fixed;inset:0;background:rgba(43,25,38,0.55);backdrop-filter:blur(3px);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;';

        overlay.innerHTML = `
            <div class="cenis-modal-box" style="background:#fff;border-radius:20px;max-width:440px;width:100%;overflow:hidden;box-shadow:0 20px 50px rgba(43,25,38,0.28);border:1px solid #f7d6e8;">
                <div style="height:6px;background:${colorBarra};"></div>
                <div style="padding:20px 22px;">
                    <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px;">
                        <span style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;padding:3px 10px;border-radius:999px;background:#fff5fa;color:${colorBarra};border:1px solid #f7d6e8;">${badgeTexto}</span>
                    </div>
                    <h3 style="margin:0 0 8px 0;font-size:16px;font-weight:800;color:#2b1926;">${titulo || 'CENIS · Ismerely'}</h3>
                    <p style="margin:0 0 18px 0;font-size:13px;line-height:1.5;color:#5a4352;white-space:pre-line;">${String(mensaje || '')}</p>
                    <div style="display:flex;justify-content:flex-end;gap:8px;">
                        ${conCancelar ? '<button type="button" id="cenisDlgCancel" style="padding:9px 16px;border-radius:12px;font-size:12px;font-weight:700;background:#f1f5f9;color:#475569;border:none;cursor:pointer;">Cancelar</button>' : ''}
                        <button type="button" id="cenisDlgOk" style="padding:9px 18px;border-radius:12px;font-size:12px;font-weight:800;text-transform:uppercase;background:${colorBarra};color:#fff;border:none;cursor:pointer;">Aceptar</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);

        const cerrar = () => overlay.remove();
        overlay.querySelector('#cenisDlgOk').onclick = () => { cerrar(); if (onAceptar) onAceptar(); };
        if (conCancelar) {
            overlay.querySelector('#cenisDlgCancel').onclick = () => { cerrar(); if (onCancelar) onCancelar(); };
        }
    }

    window.alert = function (msg) {
        crearModalBase({ titulo: 'Notificación CENIS', mensaje: msg, conCancelar: false });
    };

    window.cenisConfirm = function (msg, titulo = 'Confirmar Acción') {
        return new Promise((resolve) => {
            crearModalBase({
                titulo,
                mensaje: msg,
                conCancelar: true,
                onAceptar: () => resolve(true),
                onCancelar: () => resolve(false)
            });
        });
    };

    window.cenisPrompt = function ({ titulo = 'Ingresar Datos', mensaje = '', valorDefault = '', placeholder = '', multiline = false } = {}) {
        return new Promise((resolve) => {
            const prev = document.getElementById('cenisDialogOverlay');
            if (prev) prev.remove();

            const overlay = document.createElement('div');
            overlay.id = 'cenisDialogOverlay';
            overlay.style.cssText = 'position:fixed;inset:0;background:rgba(43,25,38,0.55);backdrop-filter:blur(3px);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;';

            const campoHTML = multiline
                ? `<textarea id="cenisPromptField" rows="4" placeholder="${placeholder}" style="width:100%;border:2px solid #f5d0e3;border-radius:12px;padding:10px 12px;font-size:13px;color:#2b1926;outline:none;margin-bottom:16px;resize:vertical;">${valorDefault}</textarea>`
                : `<input type="text" id="cenisPromptField" value="${valorDefault}" placeholder="${placeholder}" style="width:100%;border:2px solid #f5d0e3;border-radius:12px;padding:10px 12px;font-size:13px;color:#2b1926;outline:none;margin-bottom:16px;">`;

            overlay.innerHTML = `
                <div class="cenis-modal-box" style="background:#fff;border-radius:20px;max-width:480px;width:100%;overflow:hidden;box-shadow:0 20px 50px rgba(43,25,38,0.28);border:1px solid #f7d6e8;">
                    <div style="height:6px;background:linear-gradient(90deg,#e6007e,#8cc63f);"></div>
                    <div style="padding:20px 22px;">
                        <span style="display:inline-block;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;padding:3px 10px;border-radius:999px;background:#fff5fa;color:#e6007e;border:1px solid #f7d6e8;margin-bottom:10px;">CENIS · Ismerely</span>
                        <h3 style="margin:0 0 6px 0;font-size:16px;font-weight:800;color:#2b1926;">${titulo}</h3>
                        ${mensaje ? `<p style="margin:0 0 12px 0;font-size:13px;color:#5a4352;">${mensaje}</p>` : ''}
                        ${campoHTML}
                        <div style="display:flex;justify-content:flex-end;gap:8px;">
                            <button type="button" id="cenisPromptCancel" style="padding:9px 16px;border-radius:12px;font-size:12px;font-weight:700;background:#f1f5f9;color:#475569;border:none;cursor:pointer;">Cancelar</button>
                            <button type="button" id="cenisPromptOk" style="padding:9px 18px;border-radius:12px;font-size:12px;font-weight:800;text-transform:uppercase;background:#e6007e;color:#fff;border:none;cursor:pointer;">Enviar</button>
                        </div>
                    </div>
                </div>
            `;
            document.body.appendChild(overlay);
            const field = overlay.querySelector('#cenisPromptField');
            field.focus();
            if (!multiline && field.select) field.select();

            const cerrar = (val) => { overlay.remove(); resolve(val); };
            overlay.querySelector('#cenisPromptOk').onclick = () => cerrar(field.value);
            overlay.querySelector('#cenisPromptCancel').onclick = () => cerrar(null);
            if (!multiline) {
                field.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') { e.preventDefault(); cerrar(field.value); }
                    if (e.key === 'Escape') { e.preventDefault(); cerrar(null); }
                });
            }
        });
    };
    function aplicarScrollSuperior(contenedor) {
        if (!contenedor || contenedor.dataset.scrollSyncInit) return;
        const tabla = contenedor.querySelector('table');
        if (!tabla) return;
        contenedor.dataset.scrollSyncInit = '1';

        const topBar = document.createElement('div');
        topBar.className = 'scroll-sync-top';
        const inner = document.createElement('div');
        inner.style.height = '1px';
        topBar.appendChild(inner);
        contenedor.parentNode.insertBefore(topBar, contenedor);

        const syncWidth = () => { inner.style.width = tabla.scrollWidth + 'px'; };
        syncWidth();
        new ResizeObserver(syncWidth).observe(tabla);

        let lock = false;
        topBar.addEventListener('scroll', () => {
            if (lock) return;
            lock = true;
            contenedor.scrollLeft = topBar.scrollLeft;
            lock = false;
        });
        contenedor.addEventListener('scroll', () => {
            if (lock) return;
            lock = true;
            topBar.scrollLeft = contenedor.scrollLeft;
            lock = false;
        });
    }

    function mejorarUI() {
        document.querySelectorAll('.cenis-dd-wrap').forEach(el => el.remove());
        document.querySelectorAll('.overflow-x-auto').forEach(aplicarScrollSuperior);
    }

    window.addEventListener('DOMContentLoaded', () => {
        mejorarUI();
        new MutationObserver(mejorarUI).observe(document.body, { childList: true, subtree: true });
    });
})();
