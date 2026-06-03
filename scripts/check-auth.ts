import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const user = await prisma.user.findUnique({
    where: { email: 'demo@lexai.com' },
    select: { id: true, email: true, password: true, firmId: true, role: true },
  });

  if (!user) {
    console.log('USER NOT FOUND — reseeding...');
    return;
  }

  console.log('User found:', user.email, '| firmId:', user.firmId, '| role:', user.role);

  const match = await bcrypt.compare('Demo@1234', user.password);
  console.log('Password match:', match);

  if (!match) {
    console.log('Fixing password hash...');
    const newHash = await bcrypt.hash('Demo@1234', 10);
    await prisma.user.update({
      where: { email: 'demo@lexai.com' },
      data: { password: newHash },
    });
    // Fix all users
    await prisma.user.updateMany({
      where: { email: { in: ['james.mitchell@lexai.com', 'sarah.johnson@lexai.com'] } },
      data: { password: newHash },
    });
    console.log('All passwords reset to Demo@1234');
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
