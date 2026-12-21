const responderErrores = (res, errores) => {

    return res.status(400).json({
        success: false,
        message: 'Error de validación',
        errors: errores
    });

};

const esObjeto = (valor) => {

    return valor !== null &&
        typeof valor === 'object' &&
        !Array.isArray(valor);

};

// Validar ID del cliente
export const validarId = (req, res, next) => {

    const id = Number(req.params.id);

    if (
        !/^\d+$/.test(req.params.id) ||
        !Number.isSafeInteger(id) ||
        id < 1 ||
        id > 2147483647
    ) {

        return responderErrores(res, [{
            campo: 'id',
            mensaje: 'Identificador de cliente inválido'
        }]);

    }

    next();

};

// Validar filtros y paginación
export const validarFiltros = (req, res, next) => {

    const errores = [];

    const {
        pagina = '1',
        limite = '10',
        buscar,
        estado,
        tipo
    } = req.query;

    const paginaNumero = Number(pagina);
    const limiteNumero = Number(limite);

    if (
        typeof pagina !== 'string' ||
        !/^\d+$/.test(pagina) ||
        !Number.isSafeInteger(paginaNumero) ||
        paginaNumero < 1 ||
        paginaNumero > 1000000
    ) {

        errores.push({
            campo: 'pagina',
            mensaje: 'Página inválida'
        });

    }

    if (
        typeof limite !== 'string' ||
        !/^\d+$/.test(limite) ||
        !Number.isInteger(limiteNumero) ||
        limiteNumero < 1 ||
        limiteNumero > 100
    ) {

        errores.push({
            campo: 'limite',
            mensaje: 'El límite debe estar entre 1 y 100'
        });

    }

    if (
        buscar !== undefined &&
        (
            typeof buscar !== 'string' ||
            buscar.length > 150
        )
    ) {

        errores.push({
            campo: 'buscar',
            mensaje: 'Búsqueda inválida'
        });

    }

    if (
        estado !== undefined &&
        !['activo', 'inactivo'].includes(estado)
    ) {

        errores.push({
            campo: 'estado',
            mensaje: 'Estado inválido'
        });

    }

    if (
        tipo !== undefined &&
        !['presencial', 'web'].includes(tipo)
    ) {

        errores.push({
            campo: 'tipo',
            mensaje: 'El tipo debe ser presencial o web'
        });

    }

    if (errores.length) {
        return responderErrores(res, errores);
    }

    req.filtrosClientes = {
        pagina: paginaNumero,
        limite: limiteNumero,
        buscar: buscar?.trim(),
        estado,
        tipo
    };

    next();

};

// Validar registro y actualización
export const validarCliente = (req, res, next) => {

    if (!esObjeto(req.body)) {

        return responderErrores(res, [{
            campo: 'body',
            mensaje: 'Se requiere un objeto JSON'
        }]);

    }

    const errores = [];

    const permitidos = [
        'nombre',
        'apellido',
        'correo',
        'telefono'
    ];

    // Impedir asignación de campos no autorizados
    for (const campo of Object.keys(req.body)) {

        if (!permitidos.includes(campo)) {

            errores.push({
                campo,
                mensaje: 'Campo no permitido'
            });

        }
    }

    const {
        nombre,
        apellido,
        correo,
        telefono
    } = req.body;

    if (
        typeof nombre !== 'string' ||
        nombre.trim().length < 2 ||
        nombre.trim().length > 100
    ) {

        errores.push({
            campo: 'nombre',
            mensaje: 'El nombre debe contener entre 2 y 100 caracteres'
        });

    }

    if (
        apellido != null &&
        (
            typeof apellido !== 'string' ||
            apellido.trim().length > 100
        )
    ) {

        errores.push({
            campo: 'apellido',
            mensaje: 'Apellido inválido'
        });

    }

    if (correo != null && correo !== '') {

        if (
            typeof correo !== 'string' ||
            correo.trim().length > 150 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
                correo.trim()
            )
        ) {

            errores.push({
                campo: 'correo',
                mensaje: 'Correo electrónico inválido'
            });

        }
    }

    if (telefono != null && telefono !== '') {

        if (
            typeof telefono !== 'string' ||
            telefono.trim().length > 20 ||
            !/^\+?[\d\s().-]+$/.test(telefono.trim()) ||
            telefono.replace(/\D/g, '').length < 7 ||
            telefono.replace(/\D/g, '').length > 15
        ) {

            errores.push({
                campo: 'telefono',
                mensaje: 'Número de teléfono inválido'
            });

        }
    }

    if (errores.length) {
        return responderErrores(res, errores);
    }

    req.datosCliente = {
        nombre: nombre.trim(),
        apellido: apellido?.trim() || null,
        telefono: telefono?.trim() || null
    };

    // Distinguir correo omitido de correo nulo
    if (correo !== undefined) {

        req.datosCliente.correo =
            correo?.trim() || null;

    }

    next();

};

// Validar cambio de estado
export const validarEstado = (req, res, next) => {

    if (
        !esObjeto(req.body) ||
        Object.keys(req.body).length !== 1 ||
        !['activo', 'inactivo'].includes(req.body.estado)
    ) {

        return responderErrores(res, [{
            campo: 'estado',
            mensaje: 'El estado debe ser activo o inactivo'
        }]);

    }

    next();

};