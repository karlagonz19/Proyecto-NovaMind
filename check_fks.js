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
        let resCat = await pool.request().query("SELECT TOP 1 ID_Categoria FROM Categoria");
        console.log('Categoria:', resCat.recordset);
        let resProv = await pool.request().query("SELECT TOP 1 ID_Proveedor FROM Proveedor");
        console.log('Proveedor:', resProv.recordset);
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}
test();
