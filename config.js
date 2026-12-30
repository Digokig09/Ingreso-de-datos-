// config.js - Configuración centralizada del sistema CENIS - Ismerely
const SUPABASE_URL = 'https://tcfltbzyuliqwsjyfayu.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_Wzlad96_bkK7e1ahMx-2UA_iAOdrqFg';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const EMAILJS_CONFIG = {
    enabled: true,
    useSupabaseFunction: true,
    supabaseEmailFunction: 'enviar-correo-cenis',
    publicKey: 'K7a61G2R32H5Z27v8',
    destinatarioDefault: 'sistemas@ismerely.com',
    plantillas: {
        ejecutivo: {
            serviceId: 'service_cenis_ismerely',
            templateId: 'template_ejecutivo_cenis',
            asuntoDefault: 'REPORTE EJECUTIVO DE OPERACIONES - CENIS'
        },
        avisos: {
            serviceId: 'service_cenis_ismerely',
            templateId: 'template_avisos_cenis',
            asuntoDefault: 'AVISO DE INCIDENCIAS (≥ 5) - CENIS'
        },
        vale_general: {
            serviceId: 'service_cenis_ismerely',
            templateId: 'template_vale_embajador',
            asuntoDefault: 'NOTIFICACIÓN DE VALE DISPONIBLE - ISMERELY'
        },
        vale_experiencia: {
            serviceId: 'service_cenis_ismerely',
            templateId: 'template_vale_experiencia',
            asuntoDefault: 'NOTIFICACIÓN DE VALE · EXPERIENCIA ISMERELY'
        }
    }
};

function obtenerConfigPlantillaEmail(tipo = 'ejecutivo') {
    return EMAILJS_CONFIG.plantillas[tipo] || EMAILJS_CONFIG.plantillas.ejecutivo;
}

const ROLES_CENIS = {
    ADMINISTRADOR: 'administrador',
    COORDINADOR: 'coordinador',
    VALES_VALIDACION: 'vales_call_center_exp',
    VALES_CALL_CENTER: 'vales_call_center',
    VALES_EXPERIENCIA: 'vales_experiencia'
};

const EQUIPOS_VALES = {
    VALIDACION: 'Validación (Call Center y Experiencia)',
    CALL_CENTER: 'Call Center',
    EXPERIENCIA: 'Experiencia'
};

const AREAS_VALES_POR_ROL = {
    [ROLES_CENIS.VALES_VALIDACION]: EQUIPOS_VALES.VALIDACION,
    [ROLES_CENIS.VALES_CALL_CENTER]: EQUIPOS_VALES.CALL_CENTER,
    [ROLES_CENIS.VALES_EXPERIENCIA]: EQUIPOS_VALES.EXPERIENCIA
};

function normalizarAreaVale(raw) {
    const s = String(raw || '').trim().toLowerCase();
    if (s.includes('validaci') || (s.includes('call') && s.includes('exp'))) return EQUIPOS_VALES.VALIDACION;
    if (s.includes('experiencia')) return EQUIPOS_VALES.EXPERIENCIA;
    if (s.includes('call')) return EQUIPOS_VALES.CALL_CENTER;
    return EQUIPOS_VALES.VALIDACION;
}

function obtenerPlantillaValePorArea(area) {
    const norm = normalizarAreaVale(area);
    return norm === EQUIPOS_VALES.EXPERIENCIA ? 'vale_experiencia' : 'vale_general';
}

function puedeAccederPagina(rol, pagina) {
    if (!rol) return false;
    if (rol === ROLES_CENIS.ADMINISTRADOR) return true;
    if (pagina === 'admin') return false;
    if (pagina === 'entrada') return rol === ROLES_CENIS.COORDINADOR;
    if (pagina === 'vales') {
        return [
            ROLES_CENIS.COORDINADOR,
            ROLES_CENIS.VALES_VALIDACION,
            ROLES_CENIS.VALES_CALL_CENTER,
            ROLES_CENIS.VALES_EXPERIENCIA
        ].includes(rol);
    }
    return false;
}

const USUARIOS_BASE_PERFILES = [
    { email: 'alemezaza9@gmail.com', rol: ROLES_CENIS.ADMINISTRADOR, autorizado: true },
    { email: 'sistemas@ismerely.com', rol: ROLES_CENIS.ADMINISTRADOR, autorizado: true },
    { email: 'coordinacion@ismerely.com', rol: ROLES_CENIS.COORDINADOR, autorizado: true },
    { email: 'validacion.vales@ismerely.com', rol: ROLES_CENIS.VALES_VALIDACION, autorizado: true },
    { email: 'callcenter.vales@ismerely.com', rol: ROLES_CENIS.VALES_CALL_CENTER, autorizado: true },
    { email: 'experiencia.vales@ismerely.com', rol: ROLES_CENIS.VALES_EXPERIENCIA, autorizado: true }
];

async function listarPerfilesUsuarios() {
    const local = JSON.parse(localStorage.getItem('cenis_perfiles_usuarios') || '[]');
    let remotos = [];
    try {
        const { data } = await supabaseClient.from('cenis_usuarios').select('*');
        if (Array.isArray(data)) remotos = data;
    } catch (_) { /* Fallback local */ }

    const mapa = new Map();
    [...local, ...remotos].forEach(u => {
        if (!u || !u.email) return;
        const email = String(u.email).trim().toLowerCase();
        mapa.set(email, {
            email,
            rol: u.rol || ROLES_CENIS.COORDINADOR,
            autorizado: u.autorizado !== false
        });
    });
    USUARIOS_BASE_PERFILES.forEach(u => {
        const email = String(u.email).trim().toLowerCase();
        const prev = mapa.get(email);
        mapa.set(email, {
            email,
            rol: u.rol === ROLES_CENIS.ADMINISTRADOR ? ROLES_CENIS.ADMINISTRADOR : (prev?.rol || u.rol),
            autorizado: prev ? prev.autorizado : (u.autorizado !== false)
        });
    });
    return Array.from(mapa.values());
}

async function upsertPerfilUsuario({ email, rol, autorizado = true }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) return;
    const local = JSON.parse(localStorage.getItem('cenis_perfiles_usuarios') || '[]').filter(u => u.email !== cleanEmail);
    local.push({ email: cleanEmail, rol, autorizado: Boolean(autorizado) });
    localStorage.setItem('cenis_perfiles_usuarios', JSON.stringify(local));

    try {
        await supabaseClient.from('cenis_usuarios').upsert([{
            email: cleanEmail,
            rol,
            autorizado: Boolean(autorizado),
            actualizado_en: new Date().toISOString()
        }], { onConflict: 'email' });
    } catch (_) { /* Guardado local activo */ }
}

async function obtenerEstadoAccesoUsuario(email) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) return { permitido: false, motivo: 'Correo inválido.' };
    const perfiles = await listarPerfilesUsuarios();
    const encontrado = perfiles.find(u => u.email === cleanEmail);
    if (!encontrado) {
        return {
            permitido: false,
            motivo: 'Tu usuario no está dado de alta en la lista de acceso de CENIS.'
        };
    }
    if (!encontrado.autorizado) {
        return {
            permitido: false,
            motivo: 'Tu acceso ha sido revocado por el Administrador.'
        };
    }
    return {
        permitido: true,
        email: cleanEmail,
        rol: encontrado.rol
    };
}

async function obtenerSiguienteFolioSistemaVale() {
    try {
        const { data } = await supabaseClient
            .from('cenis_vales')
            .select('folio_sistema')
            .not('folio_sistema', 'is', null)
            .order('folio_sistema', { ascending: false })
            .limit(1);
        const ultimo = Number(data?.[0]?.folio_sistema);
        return Number.isFinite(ultimo) && ultimo >= 1 ? Math.floor(ultimo) + 1 : 1;
    } catch (_) {
        return 1;
    }
}

function construirCuerpoConfirmacionValeEmbajador(v) {
    const montoTxt = `$${(Number(v.monto) || 0).toFixed(2)} MXN`;
    const refTxt = v.folio_sistema ? ` (Folio Sistema #${v.folio_sistema})` : '';
    return [
        'Estimado/a cliente,',
        '',
        `Le escribo para notificarle que su vale${refTxt}, generado por un valor de ${montoTxt} ya se encuentra disponible. Por razones de seguridad, no es posible enviarlo por este medio.`,
        '',
        'Sin embargo, ya puede visualizarlo en su oficina virtual (Netzen), específicamente en el apartado de estatus de bonificaciones, y utilizarlo para sus ventas.',
        '',
        'Si tiene alguna duda sobre la ubicación del vale, puede comunicarse al área de Atención al Cliente a través de WhatsApp al +52 462 253 0258.',
        '',
        'Lamentamos los inconvenientes que esto pueda ocasionar. Valoramos mucho su preferencia y seguimos trabajando para ofrecerle la mejor experiencia con Ismerely.',
        '',
        'Le deseo un excelente día.',
        '',
        'Atentamente,',
        'ADMINISTRADOR ISMERELY'
    ].join('\n');
}

const CATALOGOS = {
    formasPagoDefault: [
        'EFECTIVO',
        'TARJETA DEBITO / CREDITO',
        'TRANSFERENCIA BANCARIA',
        'DEPOSITO EN VENTANILLA',
        'VALE / SALDO A FAVOR',
        'PAYPAL / ENLACE DE PAGO'
    ],
    responsables: [
        'DANA AGUILERA',
        'FERNANDA LOPEZ',
        'CARLOS MENDOZA',
        'ADMINISTRACION CENIS'
    ],
    motivosCancelacion: [
        'ERROR DE CAPTURA EN FORMA DE PAGO',
        'DUPLICIDAD DE PEDIDO',
        'CAMBIO DE PRODUCTOS POR EL EMBAJADOR',
        'ERROR DE SISTEMA / TIMBRADO',
        'CANCELACION SOLICITADA POR EL EMBAJADOR'
    ],
    almacenes: {
        Nacional: [
            { nombre: '100- CORPORATIVO', pais: 'México', limiteCancelaciones: 0, formasPago: null },
            { nombre: '101- IRAPUATO', pais: 'México', limiteCancelaciones: 30, formasPago: null },
            { nombre: '103- IZTAPALAPA', pais: 'México', limiteCancelaciones: 30, formasPago: null },
            { nombre: '105- VISTA NORTE', pais: 'México', limiteCancelaciones: 30, formasPago: null },
            { nombre: '106- NEZAHUALCOYOTL', pais: 'México', limiteCancelaciones: 30, formasPago: null },
            { nombre: '107- PUEBLA', pais: 'México', limiteCancelaciones: 30, formasPago: null },
            { nombre: '108- OAXACA', pais: 'México', limiteCancelaciones: 30, formasPago: null },
            { nombre: '109- SAN MARTIN', pais: 'México', limiteCancelaciones: 30, formasPago: null },
            { nombre: '110- TEHUACÁN', pais: 'México', limiteCancelaciones: 30, formasPago: null },
            { nombre: '111- CUERNAVACA', pais: 'México', limiteCancelaciones: 30, formasPago: null },
            { nombre: '112- COATZACOALCOS', pais: 'México', limiteCancelaciones: 30, formasPago: null },
            { nombre: '113- MONTERREY', pais: 'México', limiteCancelaciones: 30, formasPago: null },
            { nombre: '114- VERACRUZ', pais: 'México', limiteCancelaciones: 30, formasPago: null }
        ],
        Extranjero: [
            { nombre: '700 Central usa', pais: 'Estados Unidos', limiteCancelaciones: 25, formasPago: ['TRANSFERENCIA', 'STRIPE', 'OPENPAY', 'SIN P. REGISTRADOS'] },
            { nombre: '701 callcenter usa', pais: 'Estados Unidos', limiteCancelaciones: 25, formasPago: ['TRANSFERENCIA', 'STRIPE', 'OPENPAY', 'SIN P. REGISTRADOS'] },
            { nombre: '702 lbc(Ismerely bussines center)', pais: 'Estados Unidos', limiteCancelaciones: 25, formasPago: ['EFECTIVO', 'TRANSFERENCIA', 'STRIPE', 'OPENPAY', 'SIN P. REGISTRADOS'] }
        ]
    }
};

(function hidratarCatalogosLocales() {
    try {
        const fpSaved = JSON.parse(localStorage.getItem('cenis_formas_pago_globales') || 'null');
        if (Array.isArray(fpSaved) && fpSaved.length) {
            CATALOGOS.formasPagoDefault = fpSaved;
        }
        const almSaved = JSON.parse(localStorage.getItem('cenis_almacenes_config') || '{}');
        [...CATALOGOS.almacenes.Nacional, ...CATALOGOS.almacenes.Extranjero].forEach(a => {
            if (almSaved[a.nombre]) {
                a.limiteCancelaciones = almSaved[a.nombre].limiteCancelaciones || 0;
                a.formasPago = almSaved[a.nombre].formasPago?.length ? almSaved[a.nombre].formasPago : null;
            }
        });
    } catch (_) { /* Ignora errores de almacenamiento */ }
})();

function guardarFormasPagoGlobales(lista) {
    const unicas = Array.from(new Set(lista.map(x => String(x || '').trim().toUpperCase()).filter(Boolean)));
    CATALOGOS.formasPagoDefault = unicas;
    localStorage.setItem('cenis_formas_pago_globales', JSON.stringify(unicas));
}

function resolverAlmacenCenis(nombreRaw) {
    const q = String(nombreRaw || '').trim().toUpperCase().replace(/\bCEDIS\b/g, 'CENIS');
    const todos = [...CATALOGOS.almacenes.Nacional, ...CATALOGOS.almacenes.Extranjero];
    const exacto = todos.find(a => a.nombre.toUpperCase() === q);
    if (exacto) return exacto;

    const codigoMatch = q.match(/^(\d{3})\b/);
    if (codigoMatch) {
        const porCodigo = todos.find(a => a.nombre.startsWith(codigoMatch[1]));
        if (porCodigo) return porCodigo;
    }

    const parcial = todos.find(a => {
        const sinCodigo = a.nombre.replace(/^\d+\s*-\s*/i, '').toUpperCase();
        return a.nombre.toUpperCase().includes(q) || q.includes(sinCodigo);
    });
    if (parcial) return parcial;

    let paisDetectado = 'México';
    if (q.includes('USA') || q.includes('700') || q.includes('701') || q.includes('702') || q.includes('LBC')) paisDetectado = 'Estados Unidos';

    return { nombre: q || '101- IRAPUATO', pais: paisDetectado, limiteCancelaciones: 0, formasPago: null };
}

function obtenerPaisPorAlmacen(nombreAlmacen) {
    return resolverAlmacenCenis(nombreAlmacen).pais || 'México';
}

function inicializarComponentesIsmerely(root = document) {
    const selects = root.querySelectorAll('select:not([data-ismerely-init])');
    selects.forEach(selectEl => {
        selectEl.dataset.ismerelyInit = '1';
        selectEl.classList.add('ismerely-native-select-hidden');

        const wrapper = document.createElement('div');
        wrapper.className = 'ismerely-select-wrapper';

        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'ismerely-select-trigger';

        const labelSpan = document.createElement('span');
        labelSpan.className = 'truncate';
        const arrowSpan = document.createElement('span');
        arrowSpan.textContent = '▾';
        arrowSpan.style.color = '#e6007e';
        arrowSpan.style.fontWeight = '900';
        trigger.append(labelSpan, arrowSpan);

        selectEl.parentNode.insertBefore(wrapper, selectEl);
        wrapper.appendChild(selectEl);
        wrapper.appendChild(trigger);

        const menu = document.createElement('div');
        menu.className = 'ismerely-select-menu hidden';
        document.body.appendChild(menu);

        const posicionarMenu = () => {
            const rect = trigger.getBoundingClientRect();
            const menuHeight = menu.offsetHeight || 200;
            let top = rect.bottom + 4;
            if (top + menuHeight > window.innerHeight - 10) {
                top = Math.max(10, rect.top - menuHeight - 4);
            }
            menu.style.top = `${Math.round(top)}px`;
            menu.style.left = `${Math.round(rect.left)}px`;
            menu.style.width = `${Math.max(Math.round(rect.width), 190)}px`;
        };

        const syncUI = () => {
            trigger.disabled = selectEl.disabled;
            trigger.classList.toggle('is-disabled', selectEl.disabled);
            const selectedOpt = selectEl.options[selectEl.selectedIndex];
            labelSpan.textContent = selectedOpt ? selectedOpt.textContent : 'Selecciona...';
            menu.innerHTML = '';
            Array.from(selectEl.options).forEach((opt, idx) => {
                const item = document.createElement('button');
                item.type = 'button';
                item.className = 'ismerely-select-option' + (idx === selectEl.selectedIndex ? ' is-selected' : '');
                item.textContent = opt.textContent;
                item.disabled = opt.disabled;
                item.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    selectEl.selectedIndex = idx;
                    selectEl.dispatchEvent(new Event('change', { bubbles: true }));
                    menu.classList.add('hidden');
                    trigger.classList.remove('is-open');
                    syncUI();
                });
                menu.appendChild(item);
            });
        };

        selectEl._syncUI = syncUI;
        const observer = new MutationObserver(syncUI);
        observer.observe(selectEl, { childList: true, attributes: true, attributeFilter: ['disabled'] });

        trigger.addEventListener('click', (e) => {
            e.stopPropagation();
            if (selectEl.disabled) return;
            const willOpen = menu.classList.contains('hidden');
            document.querySelectorAll('.ismerely-select-menu').forEach(m => m.classList.add('hidden'));
            document.querySelectorAll('.ismerely-select-trigger').forEach(t => t.classList.remove('is-open'));
            if (willOpen) {
                syncUI();
                menu.classList.remove('hidden');
                trigger.classList.add('is-open');
                posicionarMenu();
            }
        });
        syncUI();
    });
}

window.addEventListener('scroll', (e) => {
    if (e.target && e.target.classList && e.target.classList.contains('ismerely-select-menu')) return;
    document.querySelectorAll('.ismerely-select-menu').forEach(m => m.classList.add('hidden'));
    document.querySelectorAll('.ismerely-select-trigger').forEach(t => t.classList.remove('is-open'));
}, true);

document.addEventListener('click', () => {
    document.querySelectorAll('.ismerely-select-menu').forEach(m => m.classList.add('hidden'));
    document.querySelectorAll('.ismerely-select-trigger').forEach(t => t.classList.remove('is-open'));
});

// =========================================================
// CALENDARIO PERSONALIZADO ISMERELY (input[type="date"])
// =========================================================
let calendarioActivoPopover = null;
let calendarioActivoInput = null;

function cerrarCalendarioIsmerelyActivo() {
    if (calendarioActivoPopover) {
        calendarioActivoPopover.remove();
        calendarioActivoPopover = null;
    }
    calendarioActivoInput = null;
}

function abrirCalendarioIsmerely(inputEl) {
    if (!inputEl || inputEl.disabled || inputEl.readOnly) return;
    if (calendarioActivoInput === inputEl && calendarioActivoPopover) {
        cerrarCalendarioIsmerelyActivo();
        return;
    }
    cerrarCalendarioIsmerelyActivo();

    const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    const DIAS = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'];

    const hoy = new Date();
    const hoyISO = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;

    let selISO = inputEl.value || '';
    let baseDate = selISO && /^\d{4}-\d{2}-\d{2}$/.test(selISO)
        ? new Date(Number(selISO.slice(0, 4)), Number(selISO.slice(5, 7)) - 1, 1)
        : new Date(hoy.getFullYear(), hoy.getMonth(), 1);

    let viewYear = baseDate.getFullYear();
    let viewMonth = baseDate.getMonth();

    const pop = document.createElement('div');
    pop.className = 'ismerely-date-popover';
    pop.addEventListener('click', (e) => e.stopPropagation());
    document.body.appendChild(pop);

    calendarioActivoPopover = pop;
    calendarioActivoInput = inputEl;

    const posicionar = () => {
        const rect = inputEl.getBoundingClientRect();
        const popH = pop.offsetHeight || 295;
        const popW = pop.offsetWidth || 275;
        let top = rect.bottom + 6;
        if (top + popH > window.innerHeight - 10) {
            top = Math.max(10, rect.top - popH - 6);
        }
        let left = rect.left;
        if (left + popW > window.innerWidth - 10) {
            left = Math.max(10, window.innerWidth - popW - 10);
        }
        pop.style.top = `${Math.round(top)}px`;
        pop.style.left = `${Math.round(left)}px`;
    };

    const seleccionarFecha = (iso) => {
        inputEl.value = iso;
        inputEl.dispatchEvent(new Event('input', { bubbles: true }));
        inputEl.dispatchEvent(new Event('change', { bubbles: true }));
        cerrarCalendarioIsmerelyActivo();
    };

    const renderMes = () => {
        const primerDiaSemana = new Date(viewYear, viewMonth, 1).getDay();
        const diasEnMes = new Date(viewYear, viewMonth + 1, 0).getDate();
        const diasMesAnterior = new Date(viewYear, viewMonth, 0).getDate();

        let celdasHTML = '';
        for (let i = primerDiaSemana - 1; i >= 0; i--) {
            const d = diasMesAnterior - i;
            celdasHTML += `<button type="button" class="ismerely-cal-day is-muted" disabled>${d}</button>`;
        }
        for (let d = 1; d <= diasEnMes; d++) {
            const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const cls = [
                'ismerely-cal-day',
                iso === hoyISO ? 'is-today' : '',
                iso === selISO ? 'is-selected' : ''
            ].filter(Boolean).join(' ');
            celdasHTML += `<button type="button" class="${cls}" data-iso="${iso}">${d}</button>`;
        }
        const totalCeldas = primerDiaSemana + diasEnMes;
        const restantes = (7 - (totalCeldas % 7)) % 7;
        for (let d = 1; d <= restantes; d++) {
            celdasHTML += `<button type="button" class="ismerely-cal-day is-muted" disabled>${d}</button>`;
        }

        pop.innerHTML = `
            <div class="ismerely-cal-header">
                <button type="button" class="ismerely-cal-btn" data-nav="-1" title="Mes anterior">‹</button>
                <span>${MESES[viewMonth]} ${viewYear}</span>
                <button type="button" class="ismerely-cal-btn" data-nav="1" title="Mes siguiente">›</button>
            </div>
            <div class="ismerely-cal-weekdays">${DIAS.map(d => `<span>${d}</span>`).join('')}</div>
            <div class="ismerely-cal-days">${celdasHTML}</div>
            <div class="ismerely-cal-footer">
                <button type="button" class="ismerely-cal-action borrar" data-act="clear">Borrar</button>
                <button type="button" class="ismerely-cal-action hoy" data-act="today">Hoy</button>
            </div>
        `;

        pop.querySelector('[data-nav="-1"]').onclick = () => {
            viewMonth--;
            if (viewMonth < 0) { viewMonth = 11; viewYear--; }
            renderMes();
            posicionar();
        };
        pop.querySelector('[data-nav="1"]').onclick = () => {
            viewMonth++;
            if (viewMonth > 11) { viewMonth = 0; viewYear++; }
            renderMes();
            posicionar();
        };
        pop.querySelectorAll('.ismerely-cal-day[data-iso]').forEach(btn => {
            btn.onclick = () => seleccionarFecha(btn.dataset.iso);
        });
        pop.querySelector('[data-act="clear"]').onclick = () => seleccionarFecha('');
        pop.querySelector('[data-act="today"]').onclick = () => seleccionarFecha(hoyISO);
    };

    renderMes();
    posicionar();
}

function inicializarCalendariosIsmerely(root = document) {
    root.querySelectorAll('input[type="date"]:not([data-ismerely-cal])').forEach(inp => {
        inp.dataset.ismerelyCal = '1';
        inp.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            abrirCalendarioIsmerely(inp);
        });
        inp.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                abrirCalendarioIsmerely(inp);
            } else if (e.key === 'Escape') {
                cerrarCalendarioIsmerelyActivo();
            }
        });
    });
}

document.addEventListener('click', (e) => {
    if (calendarioActivoPopover && !calendarioActivoPopover.contains(e.target) && e.target !== calendarioActivoInput) {
        cerrarCalendarioIsmerelyActivo();
    }
});

window.addEventListener('scroll', () => {
    if (calendarioActivoPopover) cerrarCalendarioIsmerelyActivo();
}, true);

window.addEventListener('DOMContentLoaded', () => {
    inicializarComponentesIsmerely(document);
    inicializarCalendariosIsmerely(document);
});
