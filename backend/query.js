const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
prisma.usuario.findMany({ include: { perfil: true } }).then(console.log).catch(console.error).finally(() => prisma.$disconnect());
