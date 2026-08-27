const { queryRaspRows } = require('./src/config/rasp-pool');
(async () => {
  try {
    const res = await queryRaspRows('SELECT * FROM cliente LIMIT 1');
    console.log('Success:', res);
  } catch (err) {
    console.error('Error:', err);
  }
  process.exit(0);
})();
