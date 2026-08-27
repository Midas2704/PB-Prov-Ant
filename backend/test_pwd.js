const bcrypt = require('bcrypt');
const hashes = [
  '$2b$10$DSXdbek66QNuJyFpd7MxN.lpDm5iPth0UYQ8CqkEZ8n357/uI/lpS',
  '$2b$12$N0SHBhEuJaIQO3WfwvZyFuNEG/JXIEdOjfIFIjrH.Laqxe7C5t5xq'
];
const pwds = ['admin', 'admin123', 'password', '123456', '12345678'];
(async () => {
  for (let hash of hashes) {
    for (let pwd of pwds) {
      if (await bcrypt.compare(pwd, hash)) {
        console.log(`Hash ${hash} matches password: ${pwd}`);
      }
    }
  }
})();
