import 'dotenv/config';
import { queryRaspRows } from './src/config/rasp-pool';

(async () => {
  try {
    const countSql = `
      SELECT COUNT(*) AS total
      FROM   cliente c
      WHERE 1=1
    `;
    const countResult = await queryRaspRows(countSql, []);
    console.log('Count:', countResult);
  } catch (err) {
    console.error('ERROR:', err);
  }
  process.exit(0);
})();
