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

async function removeTrigger() {
    try {
        let pool = await sql.connect(dbConfig);
        
        console.log("Buscando triggers en tabla Clientes...");
        
        // Buscar triggers usando sys.triggers
        let triggerCheck = await pool.request().query(`
            SELECT t.name as TRIGGER_NAME
            FROM sys.triggers t
            INNER JOIN sys.objects o ON t.parent_id = o.object_id
            WHERE o.name = 'Clientes'
        `);
        
        if (triggerCheck.recordset.length > 0) {
            console.log("Triggers encontrados:");
            for (let trigger of triggerCheck.recordset) {
                console.log(`  - ${trigger.TRIGGER_NAME}`);
                await pool.request().query(`DROP TRIGGER [${trigger.TRIGGER_NAME}]`);
                console.log(`  ✅ Eliminado: ${trigger.TRIGGER_NAME}`);
            }
        } else {
            console.log("No se encontraron triggers en la tabla Clientes.");
        }

        console.log("\n✅ Limpieza completada.");
        process.exit(0);
    } catch (err) {
        console.error("Error:", err.message);
        process.exit(1);
    }
}

removeTrigger();
