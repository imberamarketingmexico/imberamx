/**
 * API Serverless Function: notify-lead.js
 * Automatización y enrutamiento inteligente de prospectos por Estado de la República.
 * Destinatario principal: Distribuidor asignado según la zona geográfica.
 * Con copia (CC): marketing@imberacooling.com
 */

export function getDistributorForState(rawState, rawCity = '') {
    if (!rawState || typeof rawState !== 'string') {
        return {
            email: 'jose.gastelum@aeritek.com',
            nombre: 'José Gastélum',
            estado: 'No especificado'
        };
    }

    const clean = rawState
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();

    const cleanCity = (rawCity && typeof rawCity === 'string' ? rawCity : '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();

    // 0. Excepción Torreón (Coahuila) -> jose.gastelum@aeritek.com (CC Ascención + Marketing)
    if (cleanCity.includes('torreon') || clean.includes('torreon')) {
        return {
            email: 'jose.gastelum@aeritek.com',
            nombre: 'José Gastélum (Torreón)',
            cc: 'marketing@imberacooling.com; ascencion.zuniga@aeritek.com',
            estado: rawState
        };
    }

    // 1. elidiana.sanchez@aeritek.com : Puebla, Veracruz, Tlaxcala, Oaxaca
    if (['puebla', 'veracruz', 'tlaxcala', 'oaxaca'].some(s => clean.includes(s))) {
        return {
            email: 'elidiana.sanchez@aeritek.com',
            nombre: 'Elidiana Sánchez',
            estado: rawState
        };
    }

    // 2. saul.benavente@aeritek.com : Chiapas, Tabasco, Campeche, Yucatán, Quintana Roo
    if (['chiapas', 'tabasco', 'campeche', 'yucatan', 'quintana roo'].some(s => clean.includes(s))) {
        return {
            email: 'saul.benavente@aeritek.com',
            nombre: 'Saúl Benavente',
            estado: rawState
        };
    }

    // 3. fernando.vazquez@aeritek.com : Aguascalientes, Hidalgo, Guanajuato, Michoacán, Querétaro, Colima, Jalisco, Nayarit
    if (['aguascalientes', 'hidalgo', 'guanajuato', 'michoacan', 'queretaro', 'colima', 'jalisco', 'nayarit'].some(s => clean.includes(s))) {
        return {
            email: 'fernando.vazquez@aeritek.com',
            nombre: 'Fernando Vázquez',
            estado: rawState
        };
    }

    // 4A. Nuevo León / Coahuila (sin Torreón) -> Cooking Depot + Carlos Gaytán (CC Ascención + Marketing)
    if (clean.includes('nuevo leon') || clean.includes('coahuila')) {
        return {
            email: 'mayra.lopez@cookingdepot.com; carlos.gaytan@aeritek.com',
            nombre: 'Cooking Depot / Carlos Gaytán',
            contacto_email: 'mayra.lopez@cookingdepot.com',
            ejecutivo_email: 'carlos.gaytan@aeritek.com',
            cc: 'marketing@imberacooling.com; ascencion.zuniga@aeritek.com',
            estado: rawState
        };
    }

    // 4B. Tamaulipas -> Manrich + Carlos Gaytán (CC Ascención + Marketing)
    if (clean.includes('tamaulipas')) {
        return {
            email: 'ventas3@manrich.com.mx; carlos.gaytan@aeritek.com',
            nombre: 'Manrich / Carlos Gaytán',
            contacto_email: 'ventas3@manrich.com.mx',
            ejecutivo_email: 'carlos.gaytan@aeritek.com',
            cc: 'marketing@imberacooling.com; ascencion.zuniga@aeritek.com',
            estado: rawState
        };
    }

    // 4C. San Luis Potosí -> Torrey Store SLP + Edmundo Victoria (CC Ascención + Marketing)
    if (clean.includes('san luis potosi')) {
        return {
            email: 'slp@torrey.store; edmundo.victoria@aeritek.com',
            nombre: 'Torrey Store SLP / Edmundo Victoria',
            contacto_email: 'slp@torrey.store',
            ejecutivo_email: 'edmundo.victoria@aeritek.com',
            cc: 'marketing@imberacooling.com; ascencion.zuniga@aeritek.com',
            estado: rawState
        };
    }

    // 4D. Zacatecas -> Kitchen Depot Zacatecas + Edmundo Victoria (CC Ascención + Marketing)
    if (clean.includes('zacatecas')) {
        return {
            email: 'kitchendepotzac@gmail.com; edmundo.victoria@aeritek.com',
            nombre: 'Kitchen Depot Zacatecas / Edmundo Victoria',
            contacto_email: 'kitchendepotzac@gmail.com',
            ejecutivo_email: 'edmundo.victoria@aeritek.com',
            cc: 'marketing@imberacooling.com; ascencion.zuniga@aeritek.com',
            estado: rawState
        };
    }

    // 5. jose.vergara@aeritek.com : Ciudad de México (CDMX), Estado de México, Morelos, Guerrero
    if (
        clean.includes('cdmx') ||
        clean.includes('ciudad de mexico') ||
        clean.includes('distrito federal') ||
        clean.includes('estado de mexico') ||
        clean.includes('edomex') ||
        clean.includes('morelos') ||
        clean.includes('guerrero') ||
        clean === 'mexico'
    ) {
        return {
            email: 'jose.vergara@aeritek.com',
            nombre: 'José Vergara',
            estado: rawState
        };
    }

    // 6. jose.gastelum@aeritek.com : Todos los demás estados faltantes
    return {
        email: 'jose.gastelum@aeritek.com',
        nombre: 'José Gastélum',
        estado: rawState
    };
}

const ALLOWED_ORIGINS = new Set([
    'https://mx.imberacooling.com',
    'https://www.mx.imberacooling.com'
]);

export default async function handler(req, res) {
    const requestOrigin = (req.headers?.origin || '').trim();
    const allowOrigin = ALLOWED_ORIGINS.has(requestOrigin)
        ? requestOrigin
        : 'https://mx.imberacooling.com';

    res.setHeader('Access-Control-Allow-Origin', allowOrigin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    if (req.method === 'OPTIONS') {
        return res.status(200).end();
    }

    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const webhookUrl = 'https://default8059ac4314d440839d010804d7a579.80.environment.api.powerplatform.com:443/powerautomate/automations/direct/cu/18/workflows/f9f2be7048b2446b9fa90c0cf8864a97/triggers/manual/paths/invoke?api-version=1&sp=%2Ftriggers%2Fmanual%2Frun&sv=1.0&sig=WeBE8A3U7gpiXqEYiKhPB9V3UzWhXqCUzVXkdrDxUvg';

    try {
        const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
        let rawState = (body.estado_solo || body.estado || body.state || '').trim();
        if (rawState.includes('(Ciudad:')) {
            rawState = rawState.split('(Ciudad:')[0].trim();
        }
        const rawCity = (body.ciudad || body.city || '').trim();
        const hasCity = rawCity && rawCity.toLowerCase() !== 'no especificada';
        const distributor = getDistributorForState(rawState, hasCity ? rawCity : '');
        const estadoFormateado = hasCity ? `${rawState} (Ciudad: ${rawCity})` : (rawState || 'No especificado');

        const ccRecipients = distributor.cc || 'marketing@imberacooling.com';

        const enrichedBody = {
            ...body,
            estado: estadoFormateado,
            estado_solo: rawState || 'No especificado',
            ciudad: hasCity ? rawCity : 'No especificada',
            city: hasCity ? rawCity : 'No especificada',
            // Enrutamiento automático (soporta múltiples correos separados por ";")
            distribuidor_email: distributor.email,
            distribuidor_nombre: distributor.nombre,
            contacto_distribuidor: distributor.contacto_email || distributor.email,
            ejecutivo_imbera: distributor.ejecutivo_email || distributor.email,
            destinatario: distributor.email,
            para: distributor.email,
            to: distributor.email,
            // Copia a marketing (+ Ascención Zúñiga en zona Norte / Torreón)
            cc: ccRecipients,
            copia: ccRecipients,
            distribuidor: `${distributor.nombre} <${distributor.email}>`,
            asunto: `Nuevo Prospecto Imbera [${hasCity ? rawCity + ', ' : ''}${rawState || 'General'}] - ${body.nombre || body.full_name || 'Prospecto Web'}`
        };

        const response = await fetch(webhookUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(enrichedBody)
        });

        return res.status(200).json({
            success: true,
            distribuidor: distributor,
            upstreamStatus: response.status
        });
    } catch (err) {
        console.error('Error forwarding to Power Automate:', err);
        return res.status(500).json({ error: err.message });
    }
}
