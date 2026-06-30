// Run migration 003: Excel Import & Product/Pricing Synchronization
// Executes the whole SQL file in a single call so DO $$...$$ blocks stay intact.
const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

function loadEnv() {
  for (const name of ['.env', '.env.local']) {
    const envPath = path.join(__dirname, name);
    if (!fs.existsSync(envPath)) continue;
    for (const raw of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const idx = line.indexOf('=');
      if (idx === -1) continue;
      const key = line.slice(0, idx).trim();
      const value = line.slice(idx + 1).trim();
      if (process.env[key] === undefined) process.env[key] = value;
    }
  }
}

loadEnv();

async function runMigration() {
  const pool = new Pool({
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
  });

  try {
    console.log('🔌 Connecting to database...');
    console.log(`   Database: ${process.env.DB_NAME} @ ${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || '5432'}`);
    await pool.query('SELECT NOW()');
    console.log('✅ Database connected!\n');

    const sqlPath = path.join(__dirname, 'migrations', '003_excel_import_pricing_sync.sql');
    const sqlContent = fs.readFileSync(sqlPath, 'utf8');

    console.log('📝 Applying migration 003 (idempotent)...');
    await pool.query(sqlContent);
    console.log('✅ Migration applied.\n');

    // Verify
    const verify = await pool.query(`
      SELECT table_name, column_name
      FROM information_schema.columns
      WHERE (table_name = 'dealer_products' AND column_name IN
              ('product_code','hsn_code','sale_to_dealer_ex_gst','sale_to_dealer_with_gst',
               'pur_from_dealer_ex_gst','pur_from_dealer_with_gst'))
         OR (table_name = 'hd_camera_products' AND column_name IN
              ('product_code','description','sale_price_ex_gst'))
      ORDER BY table_name, column_name
    `);
    console.log('📊 New columns present:');
    console.table(verify.rows);

    const logTable = await pool.query("SELECT to_regclass('public.product_import_log') AS tbl");
    console.log(`📋 product_import_log table: ${logTable.rows[0].tbl ? 'created ✅' : 'MISSING ❌'}`);

    console.log('\n🎉 Migration 003 completed successfully!');
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    console.error('\nFull error:', error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

runMigration();
