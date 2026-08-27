import 'dotenv/config';
import { listClients } from './src/controllers/clients.controller';

(async () => {
  const req = { query: {} } as any;
  const res = {
    status: (code: number) => ({
      json: (data: any) => {
        console.log('Status:', code);
        console.log('JSON:', data);
      }
    })
  } as any;

  await listClients(req, res);
  process.exit(0);
})();
