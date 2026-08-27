import 'dotenv/config';
import { queryRaspRows } from './src/config/rasp-pool';
(async () => {
  try {
    const res = await queryRaspRows('SELECT * FROM terreno.cliente LIMIT 1');
    console.log('Success:', res);
  } catch (err) {
    console.error('Error:', err.message);
  }
  process.exit(0);
})();
