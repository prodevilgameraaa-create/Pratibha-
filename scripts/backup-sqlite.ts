import 'dotenv/config';
import { createVerifiedSqliteBackup } from '../server/services/dbBackup.ts';

try {
  const result = createVerifiedSqliteBackup(process.argv[2]);
  console.log(JSON.stringify(result, null, 2));
} catch (err) {
  console.error('SQLite backup failed:', err instanceof Error ? err.message : err);
  process.exit(1);
}
