const express = require('express');
const cors = require('cors');
const sql = require('mssql/msnodesqlv8'); // Controlador especial para LocalDB y Windows Auth

const app = express();
app.use(cors());
app.use(express.json());

// ========================================================
// ⚠️ CONFIGURACIÓN DE TU BASE DE DATOS SQL SERVER
// ========================================================
// Reemplaza estos valores con los datos reales de tu SQL Server
const dbConfig = {
    server: '(localdb)\\MSSQLLocalDB', // Doble barra diagonal obligatoria en JavaScript
    database: 'NovaMind',
    driver: 'ODBC Driver 17 for SQL Server',
    options: {
        trustedConnection: true, // Usa tu usuario de Windows (sin contraseña)
        trustServerCertificate: true
    }
};

// Ruta para recibir la orden y guardarla en SQL Server
app.post('/api/pedido', async (req, res) => {
    console.log('¡Petición recibida en /api/pedido!');
    try {
        const { ID_Cliente, ID_Metodo_Pago, Estado_Pedido, items, ID_Ciudad, ID_Sector, Cedula } = req.body;
        // ID_Cliente recibido del frontend es en realidad el ID_Usuario.
        let idUsuarioReq = ID_Cliente;
        console.log('Datos recibidos:', req.body);

        // 1. Conectar a la base de datos
        let pool = await sql.connect(dbConfig);

        // 2. Iniciar una transacción
        const transaction = new sql.Transaction(pool);
        await transaction.begin();

        try {
            // 2.5 Obtener o crear el ID_Cliente real en base al ID_Usuario
            let reqCliente = new sql.Request(transaction);
            let resCliente = await reqCliente
                .input('idUsuario', sql.Int, idUsuarioReq)
                .query('SELECT ID_Cliente FROM Clientes WHERE ID_Usuario = @idUsuario');
            
            let idClienteReal;
            if (resCliente.recordset.length > 0) {
                idClienteReal = resCliente.recordset[0].ID_Cliente;
            } else {
                let reqNuevoCliente = new sql.Request(transaction);
                let resNuevoCliente = await reqNuevoCliente
                    .input('idUsuario', sql.Int, idUsuarioReq)
                    .input('cedula', sql.VarChar, Cedula || null)
                    .query(`
                        INSERT INTO Clientes (Nombre, Apellido, ID_Usuario, Cedula)
                        OUTPUT INSERTED.ID_Cliente
                        SELECT Nombre_Usuario, '', ID_Usuario, @cedula
                        FROM Usuario WHERE ID_Usuario = @idUsuario
                    `);
                if (resNuevoCliente.recordset.length === 0) {
                    throw new Error("No se pudo crear el cliente para este usuario.");
                }
                idClienteReal = resNuevoCliente.recordset[0].ID_Cliente;
            }

            // Actualizar ID_Ciudad, ID_Sector y Cedula del Cliente
            let queryUpdate = 'UPDATE Clientes SET ';
            let updates = [];
            if (ID_Ciudad) updates.push('ID_Ciudad = @idCiudad');
            if (ID_Sector) updates.push('ID_Sector = @idSector');
            if (Cedula) updates.push('Cedula = @cedula');

            if (updates.length > 0) {
                let reqUpdateCliente = new sql.Request(transaction);
                reqUpdateCliente.input('idCliente', sql.Int, idClienteReal);
                if (ID_Ciudad) reqUpdateCliente.input('idCiudad', sql.Int, ID_Ciudad);
                if (ID_Sector) reqUpdateCliente.input('idSector', sql.Int, ID_Sector);
                if (Cedula) reqUpdateCliente.input('cedula', sql.VarChar, Cedula);
                
                queryUpdate += updates.join(', ') + ' WHERE ID_Cliente = @idCliente';
                await reqUpdateCliente.query(queryUpdate);
            }

            // 3. Insertar el Pedido Principal
            let request = new sql.Request(transaction);
            let resultPedido = await request
                .input('cliente', sql.Int, idClienteReal)
                .input('metodo', sql.Int, ID_Metodo_Pago)
                .input('estado', sql.VarChar, Estado_Pedido)
                .query(`
                    INSERT INTO Pedido (ID_Cliente, Fecha_Pedido, ID_Metodo_Pago, Estado_Pedido)
                    OUTPUT INSERTED.ID_Pedido
                    VALUES (@cliente, GETDATE(), @metodo, @estado)
                `);
            
            const idPedido = resultPedido.recordset[0].ID_Pedido;
            console.log(`Pedido creado con ID: ${idPedido}`);

            // 4. Recorrer los productos del carrito
            if (items && items.length > 0) {
                for (let i = 0; i < items.length; i++) {
                    const item = items[i];
                    
                    // Buscar ID_Producto por Nombre
                    let requestProd = new sql.Request(transaction);
                    let resultProd = await requestProd
                        .input('nombre', sql.VarChar, item.name)
                        .query(`SELECT ID_Producto FROM Producto WHERE Nombre = @nombre`);

                    if (resultProd.recordset.length === 0) {
                        throw new Error(`El producto "${item.name}" no existe en la base de datos.`);
                    }

                    const idProducto = resultProd.recordset[0].ID_Producto;

                    // Insertar en Detalle_Pedido
                    let requestDetalle = new sql.Request(transaction);
                    await requestDetalle
                        .input('idPedido', sql.Int, idPedido)
                        .input('idProducto', sql.Int, idProducto)
                        .input('cantidad', sql.Int, item.qty)
                        .input('precio', sql.Decimal, item.price)
                        .query(`
                            INSERT INTO Detalle_Pedido (ID_Pedido, ID_Producto, Cantidad, Precio_Unitario)
                            VALUES (@idPedido, @idProducto, @cantidad, @precio)
                        `);

                    // Descontar Stock en tabla Producto
                    let requestUpdateProd = new sql.Request(transaction);
                    await requestUpdateProd
                        .input('idProducto', sql.Int, idProducto)
                        .input('cantidad', sql.Int, item.qty)
                        .query(`
                            UPDATE Producto 
                            SET Stock = Stock - @cantidad 
                            WHERE ID_Producto = @idProducto
                        `);

                    // Descontar Stock en tabla Inventario
                    let requestUpdateInv = new sql.Request(transaction);
                    await requestUpdateInv
                        .input('idProducto', sql.Int, idProducto)
                        .input('cantidad', sql.Int, item.qty)
                        .query(`
                            UPDATE Inventario 
                            SET Stock_Actual = Stock_Actual - @cantidad,
                                Fecha_Actualizacion = GETDATE()
                            WHERE ID_Producto = @idProducto
                        `);
                }
            }

            // Confirmar transacción si todo salió bien
            await transaction.commit();
            console.log('Transacción completada exitosamente.');
            res.status(200).json({ success: true, message: 'Pedido guardado y stock descontado exitosamente.' });

        } catch (transError) {
            // Si hay un error, revertir todos los cambios (Rollback)
            console.error('Error durante la transacción, revirtiendo cambios...', transError);
            await transaction.rollback();
            throw transError; // Enviar al catch externo
        }

    } catch (err) {
        console.error('Error general del servidor:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// Endpoint para obtener las ciudades
app.get('/api/ciudades', async (req, res) => {
    try {
        const pool = await sql.connect(dbConfig);
        const result = await pool.request().query('SELECT ID_Ciudad, Nombre FROM Ciudad');
        res.json(result.recordset);
    } catch (err) {
        console.error('Error al obtener ciudades:', err);
        res.status(500).json({ error: 'Error al obtener ciudades' });
    }
});

// Endpoint para obtener los sectores, incluyendo su ciudad para poder filtrar en el frontend
app.get('/api/sectores', async (req, res) => {
    try {
        const pool = await sql.connect(dbConfig);
        const result = await pool.request().query(`
            SELECT s.ID_Sector, s.Nombre as NombreSector, m.ID_Ciudad 
            FROM Sector s 
            JOIN Municipio m ON s.ID_Municipio = m.ID_Municipio
        `);
        res.json(result.recordset);
    } catch (err) {
        console.error('Error al obtener sectores:', err);
        res.status(500).json({ error: 'Error al obtener sectores' });
    }
});

// ========================================================
// RUTAS DE AUTENTICACIÓN
// ========================================================
app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ success: false, message: 'Correo y contraseña son obligatorios.' });
        }

        const pool = await sql.connect(dbConfig);
        const request = new sql.Request(pool);
        const result = await request
            .input('email', sql.VarChar, email)
            .query(`
                SELECT u.ID_Usuario, u.Nombre_Usuario, u.Correo, u.[Contraseña], u.Rol, u.Estado, u.Carrera, c.ID_Cliente
                FROM Usuario u
                LEFT JOIN Clientes c ON u.ID_Usuario = c.ID_Usuario
                WHERE u.Correo = @email
            `);

        if (result.recordset.length === 0) {
            return res.status(401).json({ success: false, message: 'Usuario o contraseña incorrectos.' });
        }

        const user = result.recordset[0];
        if (user['Contraseña'] !== password) {
            return res.status(401).json({ success: false, message: 'Usuario o contraseña incorrectos.' });
        }

        res.status(200).json({
            success: true,
            user: {
                id: user.ID_Cliente, // Este es el que se usa en pagar.html
                id_usuario: user.ID_Usuario,
                nombre: user.Nombre_Usuario,
                email: user.Correo,
                rol: user.Rol,
                estado: user.Estado,
                carrera: user.Carrera
            }
        });
    } catch (err) {
        console.error('Error en /api/login:', err);
        res.status(500).json({ success: false, message: 'Error del servidor al iniciar sesión.' });
    }
});

app.post('/api/register', async (req, res) => {
    try {
        const { nombre, apellido, email, carrera, password } = req.body;
        if (!nombre || !email || !password) {
            return res.status(400).json({ success: false, message: 'Nombre, correo y contraseña son obligatorios.' });
        }

        const pool = await sql.connect(dbConfig);
        const checkRequest = new sql.Request(pool);
        const existing = await checkRequest
            .input('email', sql.VarChar, email)
            .query('SELECT ID_Usuario FROM Usuario WHERE Correo = @email');

        if (existing.recordset.length > 0) {
            return res.status(409).json({ success: false, message: 'El correo ya está registrado.' });
        }

        const nombreUsuario = apellido ? `${nombre} ${apellido}` : nombre;
        const insertRequest = new sql.Request(pool);
        const insertResult = await insertRequest
            .input('nombreUsuario', sql.VarChar, nombreUsuario)
            .input('email', sql.VarChar, email)
            .input('carrera', sql.VarChar, carrera || null)
            .input('password', sql.VarChar, password)
            .input('rol', sql.VarChar, 'Cliente')
            .input('estado', sql.VarChar, 'Activo')
            .query(`
                INSERT INTO Usuario (Nombre_Usuario, Correo, [Contraseña], Rol, Estado, Carrera)
                OUTPUT INSERTED.ID_Usuario
                VALUES (@nombreUsuario, @email, @password, @rol, @estado, @carrera)
            `);

        const newIdUsuario = insertResult.recordset[0].ID_Usuario;

        // Crear el registro en Clientes vinculado al Usuario
        const insertCliente = new sql.Request(pool);
        await insertCliente
            .input('nombre', sql.VarChar, nombre)
            .input('apellido', sql.VarChar, apellido || '')
            .input('cedula', sql.VarChar, null)
            .input('idUsuario', sql.Int, newIdUsuario)
            .query(`
                INSERT INTO Clientes (Nombre, Apellido, Cedula, ID_Usuario)
                VALUES (@nombre, @apellido, @cedula, @idUsuario)
            `);

        res.status(201).json({ success: true, message: 'Usuario registrado correctamente.' });
    } catch (err) {
        console.error('Error en /api/register:', err);
        res.status(500).json({ success: false, message: 'Error del servidor al crear la cuenta.' });
    }
});

const PORT = 3000;
app.listen(PORT, '127.0.0.1', () => {
    console.log(`✅ Servidor Node.js corriendo en http://127.0.0.1:${PORT}`);
    console.log(`Esperando conexión a SQL Server...`);
});
