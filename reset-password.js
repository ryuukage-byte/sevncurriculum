// Pemakaian: npm run reset-password -- guru@contoh.id
import { normalEmail, openAccounts } from './lib/accounts.js';
import { fileURLToPath } from 'node:url';
const accounts = await openAccounts(fileURLToPath(new URL('./data/app.db', import.meta.url)));
const password = await accounts.resetPassword(normalEmail(process.argv[2]));
console.log(password ? `Kata sandi sementara: ${password}` : 'Akun tidak ditemukan.');
accounts.close();
