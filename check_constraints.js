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
        let res = await pool.request().query(`
            SELECT 
                tc.CONSTRAINT_NAME, 
                tc.CONSTRAINT_TYPE,
                kcu.COLUMN_NAME
            FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS tc
            JOIN INFORMATION_SCHEMA.KEY_COLUMN_USAGE kcu
              ON tc.CONSTRAINT_NAME = kcu.CONSTRAINT_NAME
            WHERE tc.TABLE_NAME = 'Clientes' AND tc.CONSTRAINT_TYPE = 'UNIQUE'
        `);
        console.dir(res.recordset);
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}
test();
