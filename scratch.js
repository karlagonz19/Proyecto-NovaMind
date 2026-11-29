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

async function fixConstraints() {
    console.log("Iniciando reparación de la tabla Clientes...");
    try {
        let pool = await sql.connect(dbConfig);
        const transaction = new sql.Transaction(pool);
        await transaction.begin();

        try {
            let request = new sql.Request(transaction);
            
            // Hacemos que Cedula, ID_Ciudad e ID_Sector sean opcionales (NULL)
            await request.query(`ALTER TABLE Clientes ALTER COLUMN Cedula VARCHAR(50) NULL`);
            console.log("✅ Columna 'Cedula' ahora permite nulos.");
            
            await request.query(`ALTER TABLE Clientes ALTER COLUMN ID_Ciudad INT NULL`);
            console.log("✅ Columna 'ID_Ciudad' ahora permite nulos.");
            
            await request.query(`ALTER TABLE Clientes ALTER COLUMN ID_Sector INT NULL`);
            console.log("✅ Columna 'ID_Sector' ahora permite nulos.");

            await transaction.commit();
            console.log("🎉 ¡Tabla Clientes reparada con éxito!");
        } catch (err) {
            console.error("❌ Error al modificar tabla:", err.message);
            await transaction.rollback();
        }
    } catch (err) {
        console.error("❌ Error de conexión:", err.message);
    }
    process.exit();
}
fixConstraints();
