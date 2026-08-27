const jwt = require('jsonwebtoken');
const token = jwt.sign({id_usuario:1, username:'11111111-1', id_perfil:1, permisos:['finanzas:leer']}, 'REEMPLAZAR-con-clave-aleatoria-de-minimo-32-caracteres');
fetch('http://localhost:3000/api/v1/finance/sales-orders', {
  headers: { 'Authorization': 'Bearer ' + token }
}).then(res => res.json()).then(console.log).catch(console.error);
