const sql = require('mssql/msnodesqlv8');

const dbConfig = {
    server: '(localdb)\\MSSQLLocalDB',
    database: 'NovaMind',
    driver: 'ODBC Driver 17 for SQL Server',
    options: {
        trustedConnection: true,
        trustServerCertificate: true
    }
};

async function test() {
    try {
        let pool = await sql.connect(dbConfig);
        let cat = await pool.request().query("SELECT TOP 1 ID_Categoria FROM Categoria");
        let prov = await pool.request().query("SELECT TOP 1 ID_Proveedor FROM Proveedores");
        
        let idCat = cat.recordset.length > 0 ? cat.recordset[0].ID_Categoria : 1;
        let idProv = prov.recordset.length > 0 ? prov.recordset[0].ID_Proveedor : 1;
        
        const products = [
            { n: 'Tablet Estudio Plus', p: 12500 },
            { n: 'Audífonos Focus', p: 4200 },
            { n: 'Kit Escritorio Smart', p: 3800 }
        ];
        
        for (let p of products) {
            let chk = await pool.request().input('n', sql.VarChar, p.n).query("SELECT ID_Producto FROM Producto WHERE Nombre=@n");
            if (chk.recordset.length === 0) {
                let ins = await pool.request()
                    .input('n', sql.VarChar, p.n)
                    .input('p', sql.Decimal, p.p)
                    .input('c', sql.Int, idCat)
                    .input('pr', sql.Int, idProv)
                    .query("INSERT INTO Producto (Nombre, Marca, Descripcion, Precio, Stock, ID_Categoria, ID_Proveedor) VALUES (@n, 'Generica', 'Añadido automaticamente', @p, 100, @c, @pr); SELECT SCOPE_IDENTITY() AS ID_Producto;");
                
                let newId = ins.recordset[0].ID_Producto;
                
                await pool.request().input('id', sql.Int, newId).query("INSERT INTO Inventario (ID_Producto, Stock_Actual, Fecha_Actualizacion) VALUES (@id, 100, GETDATE())");
                console.log('Inserted', p.n);
            } else {
                console.log('Already exists:', p.n);
            }
        }
        
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}
test();
