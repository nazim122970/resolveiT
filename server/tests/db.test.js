import test from 'node:test';
import assert from 'node:assert/strict';
import Database from 'better-sqlite3';

test('ticket database supports ownership, assignment and status history',()=>{
  const db=new Database(':memory:');
  db.exec(`
    PRAGMA foreign_keys=ON;
    CREATE TABLE users(id INTEGER PRIMARY KEY,name TEXT,role TEXT);
    CREATE TABLE tickets(id INTEGER PRIMARY KEY,title TEXT,status TEXT DEFAULT 'Open',requester_id INTEGER REFERENCES users(id),technician_id INTEGER REFERENCES users(id));
    CREATE TABLE ticket_history(id INTEGER PRIMARY KEY,ticket_id INTEGER REFERENCES tickets(id),event TEXT,details TEXT);
    INSERT INTO users VALUES(1,'Student','student'),(2,'Tech','technician');
  `);
  const ticket=db.prepare('INSERT INTO tickets(title,requester_id) VALUES(?,?)').run('Test issue',1);
  db.prepare('UPDATE tickets SET technician_id=?,status=? WHERE id=?').run(2,'In Progress',ticket.lastInsertRowid);
  db.prepare('INSERT INTO ticket_history(ticket_id,event,details) VALUES(?,?,?)').run(ticket.lastInsertRowid,'status','Open -> In Progress');
  const row=db.prepare('SELECT * FROM tickets WHERE id=?').get(ticket.lastInsertRowid);
  assert.equal(row.requester_id,1);assert.equal(row.technician_id,2);assert.equal(row.status,'In Progress');
  assert.equal(db.prepare('SELECT COUNT(*) n FROM ticket_history').get().n,1);
  db.close();
});
