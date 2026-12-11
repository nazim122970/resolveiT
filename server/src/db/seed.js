import bcrypt from 'bcryptjs';
import { initDb, db } from './database.js';
import { config } from '../config.js';
if (config.production || !config.allowDemoSeed) {
  console.error('Demo seed is disabled in production or by configuration.');
  process.exit(1);
}
initDb();
const users = [
  ['Demo Student','251-35-058@diu.edu.bd','demo123','student'],
  ['Karim','karim.tech@gmail.com','tech123','technician'],
  ['Salma','salma@outlook.com','tech123','technician'],
  ['IT Admin','admin@resolveit.com','admin123','admin']
];
const add = db.prepare('INSERT OR IGNORE INTO users(name,email,password_hash,role) VALUES(?,?,?,?)');
for (const u of users) add.run(u[0],u[1],bcrypt.hashSync(u[2],12),u[3]);
const count = db.prepare('SELECT COUNT(*) n FROM tickets').get().n;
if (!count) {
  const ids = Object.fromEntries(db.prepare('SELECT id,email FROM users').all().map(u=>[u.email,u.id]));
  const addTicket = db.prepare('INSERT INTO tickets(title,category,priority,status,location,description,requester_id,technician_id) VALUES(?,?,?,?,?,?,?,?)');
  const data = [
    ['Projector not working','Hardware','High','Open','Lab 2','Projector does not turn on.',ids['251-35-058@diu.edu.bd'],null],
    ['Wi-Fi very slow','Network','Medium','In Progress','Library','Connection drops and speeds are low.',ids['251-35-058@diu.edu.bd'],ids['karim.tech@gmail.com']],
    ['Lab PC 12 will not boot','Hardware','High','In Progress','Lab 3','Computer fails during startup.',ids['251-35-049@diu.edu.bd']||ids['251-35-058@diu.edu.bd'],ids['karim.tech@gmail.com']],
    ['Printer out of toner','Printer','Low','Solved','Office 204','Printer reports low toner.',ids['251-35-058@diu.edu.bd'],ids['salma@outlook.com']],
    ['Cannot install MATLAB','Software','Medium','Solved','Lab 1','Need assistance installing MATLAB.',ids['251-35-049@diu.edu.bd']||ids['251-35-058@diu.edu.bd'],ids['salma@outlook.com']],
    ['Router keeps restarting','Network','High','Open','Block B','Router repeatedly reboots.',ids['251-35-049@diu.edu.bd']||ids['251-35-058@diu.edu.bd'],null]
  ];
  for(const t of data) addTicket.run(...t);
}
const assetCount = db.prepare('SELECT COUNT(*) n FROM assets').get().n;
if(!assetCount) {
  const addAsset=db.prepare('INSERT INTO assets(name,type,location,status) VALUES(?,?,?,?)');
  [['Epson Projector EB-X06','Projector','Lab 2','Faulty'],['Dell OptiPlex 12','Computer','Lab 3','Under repair'],['TP-Link Router','Network','Block B','Active'],['HP LaserJet','Printer','Office 204','Active']].forEach(a=>addAsset.run(...a));
}
console.log('Demo data seeded. Change demo passwords before any shared deployment.');
db.close();
