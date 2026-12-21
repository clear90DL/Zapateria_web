const LIMITES = {
    alias: 50,
    calle: 150,
    numero: 20,
    colonia: 100,
    ciudad: 100,
    municipio: 100,
    estado: 100,
    codigo_postal: 10,
    referencias: 2000
};

// Responder errores de validación
const responderErrores = (res, errores) => {

    return res.status(400).json({
        success: false,
        message: 'Error de validación',
        errors: errores
    });
};

// Validar identificadores
export const validarIds = (req, res, next) => {

    const errores = [];

    for (const campo of ['idCliente', 'idDireccion']) {

        const valor = req.params[campo];

        if (valor === undefined) {
            continue;
        }

        const numero = Number(valor);

        if (
            !/^\d+$/.test(valor) ||
            !Number.isSafeInteger(numero) ||
            numero < 1 ||
            numero > 2147483647
        ) {

            errores.push({
                campo,
                mensaje: 'Identificador inválido'
            });
        }
    }

    if (errores.length > 0) {
        return responderErrores(res, errores);
    }

    next();
};

// Validar datos de dirección
export const validarDireccion = (req, res, next) => {

    const datos = req.body;

    if (
        !datos ||
        typeof datos !== 'object' ||
        Array.isArray(datos)
    ) {

        return responderErrores(res, [{
            campo: 'body',
            mensaje: 'Se requiere un objeto JSON'
        }]);
    }

    const errores = [];
    const resultado = {};
    const permitidos = Object.keys(LIMITES);

    // Solo se admite es_principal al registrar
    if (req.method === 'POST') {
        permitidos.push('es_principal');
    }

    // Impedir modificación de campos protegidos
    for (const campo of Object.keys(datos)) {

        if (!permitidos.includes(campo)) {

            errores.push({
                campo,
                mensaje: 'Campo no permitido'
            });
        }
    }

    // Validaciones de texto
    for (const [campo, limite] of Object.entries(LIMITES)) {

        const valor = datos[campo];

        if (valor === undefined || valor === null) {

            if (campo === 'calle') {

                errores.push({
                    campo,
                    mensaje: 'La calle es obligatoria'
                });
            }

            resultado[campo] = null;

            continue;
        }

        if (typeof valor !== 'string') {

            errores.push({
                campo,
                mensaje: 'Debe ser una cadena de texto'
            });

            continue;
        }

        const texto = valor.trim();

        if (texto.length > limite) {

            errores.push({
                campo,
                mensaje: `No debe exceder ${limite} caracteres`
            });
        }

        if (campo === 'calle' && texto.length === 0) {

            errores.push({
                campo,
                mensaje: 'La calle es obligatoria'
            });
        }

        resultado[campo] = texto || null;
    }

    // Validar bandera de dirección principal
    if (req.method === 'POST') {

        const principal = datos.es_principal;

        if (
            principal !== undefined &&
            ![true, false, 0, 1].includes(principal)
        ) {

            errores.push({
                campo: 'es_principal',
                mensaje: 'Debe ser true, false, 0 o 1'
            });
        }

        resultado.es_principal =
            principal === true || principal === 1
                ? 1
                : 0;
    }

    if (errores.length > 0) {
        return responderErrores(res, errores);
    }

    req.datosDireccion = resultado;

    next();
};