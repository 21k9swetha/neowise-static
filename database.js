import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import pg from 'pg';

function statements(execute) {
  return {
    get: async (sql, ...args) => (await execute(sql, args, 'all')).rows[0],
    all: async (sql, ...args) => (await execute(sql, args, 'all')).rows,
    run: async (sql, ...args) => (await execute(sql, args, 'run')).changes
  };
}

export function openDatabase() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (url) {
    const pool = new pg.Pool({ connectionString: url, max: 4, connectionTimeoutMillis: 10000 });
    pool.on('error', error => console.error('Idle database connection failed:', error.code));
    const query = connection => async (sql, args) => {
      let index = 0;
      const result = await connection.query(sql.replace(/\?/g, () => '$' + ++index), args);
      return { rows: result.rows, changes: result.rowCount };
    };
    async function write(work) {
      const connection = await pool.connect();
      try {
        await connection.query('BEGIN');
        await connection.query('SELECT pg_advisory_xact_lock(1701119241)');
        const result = await work(connection);
        await connection.query('COMMIT');
        return result;
      } catch (error) {
        await connection.query('ROLLBACK').catch(() => {});
        throw error;
      } finally {
        connection.release();
      }
    }
    return {
      postgres: true,
      ...statements(query(pool)),
      exec: sql => write(connection => connection.query(sql)),
      write: work => write(connection => work(statements(query(connection))))
    };
  }

  if (process.env.VERCEL) throw new Error('A Neon DATABASE_URL is required on Vercel.');
  const file = resolve(process.env.NEOWISE_DATA_DIR || 'data', 'neowise.sqlite');
  mkdirSync(dirname(file), { recursive: true });
  const connection = new DatabaseSync(file);
  connection.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');

  // A single SQLite connection must not serve other requests mid-transaction.
  let pending = Promise.resolve();
  function enqueue(work) {
    const result = pending.then(work);
    pending = result.catch(() => {});
    return result;
  }
  const execute = (sql, args, method) => {
    const statement = connection.prepare(sql);
    return method === 'run' ? statement.run(...args) : { rows: statement.all(...args) };
  };
  return {
    postgres: false,
    ...statements((...args) => enqueue(() => execute(...args))),
    exec: sql => enqueue(() => connection.exec(sql)),
    async write(work) {
      return enqueue(async () => {
        connection.exec('BEGIN IMMEDIATE');
        try {
          const result = await work(statements(execute));
          connection.exec('COMMIT');
          return result;
        } catch (error) {
          connection.exec('ROLLBACK');
          throw error;
        }
      });
    }
  };
}
