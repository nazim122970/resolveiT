import express from 'express';
import session from 'express-session';
import SQLiteStoreFactory from 'connect-sqlite3';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { db, initDb } from './db/database.js';
import { loginSchema, ticketSchema, commentSchema, statusSchema, assignmentSchema, assetSchema, userSchema, verifyPassword, hashPassword } from './security.js';
import { requireAuth, requireRole, validate, originGuard } from './middleware.js';

initDb();
const app=express();
const SQLiteStore=SQLiteStoreFactory(session);
app.disable('x-powered-by');
app.set('trust proxy', config.production ? 1 : false);
app.use(helmet({contentSecurityPolicy:{directives:{
  defaultSrc:["'self'"], scriptSrc:["'self'"], styleSrc:["'self'","'unsafe-inline'"],
  imgSrc:["'self'","data:"], connectSrc:["'self'"], objectSrc:["'none'"], frameAncestors:["'none'"]
}}}));
app.use(express.json({limit:'30kb'}));
app.use(originGuard);
app.use(session({
  name:'resolveit.sid', secret:config.sessionSecret, resave:false, saveUninitialized:false,
  store:new SQLiteStore({db:'sessions.sqlite',dir:path.resolve('data')}),
  cookie:{httpOnly:true,sameSite:'strict',secure:config.cookieSecure,maxAge:config.sessionTtlHours*3600000}
}));
app.use('/api/auth/login',rateLimit({windowMs:15*60*1000,limit:12,standardHeaders:true,legacyHeaders:false}));
const api=express.Router();
const userSafe=u=>({id:u.id,name:u.name,email:u.email,role:u.role});
const ticketSelect=`SELECT t.*, r.name requester_name,r.email requester_email,
  tech.name technician_name FROM tickets t JOIN users r ON r.id=t.requester_id
  LEFT JOIN users tech ON tech.id=t.technician_id`;
function canReadTicket(user,ticket) {
  return user.role==='admin'||(user.role==='student'&&ticket.requester_id===user.id)||(user.role==='technician'&&ticket.technician_id===user.id);
}
function audit(ticketId,actor,event,details) {
  db.prepare('INSERT INTO ticket_history(ticket_id,actor_id,event,details) VALUES(?,?,?,?)').run(ticketId,actor.id,event,details);
}
function notify(userId,message) {
  if(userId) db.prepare('INSERT INTO notifications(user_id,message) VALUES(?,?)').run(userId,message);
}
api.get('/health',(req,res)=>res.json({status:'ok'}));
api.post('/auth/login',validate(loginSchema),async(req,res)=>{
  const user=db.prepare('SELECT * FROM users WHERE email=? AND active=1').get(req.body.email);
  if(!user||!(await verifyPassword(req.body.password,user.password_hash))) return res.status(401).json({error:'Invalid email or password.'});
  req.session.regenerate(err=>{
    if(err) return res.status(500).json({error:'Could not start session.'});
    req.session.user=userSafe(user);
    res.json({user:req.session.user});
  });
});
api.get('/auth/me',requireAuth,(req,res)=>res.json({user:req.session.user}));
api.post('/auth/logout',requireAuth,(req,res)=>req.session.destroy(err=>{
  res.clearCookie('resolveit.sid',{httpOnly:true,sameSite:'strict',secure:config.cookieSecure});
  if(err) return res.status(500).json({error:'Could not sign out.'});
  res.json({ok:true});
}));
api.get('/dashboard',requireAuth,(req,res)=>{
  const u=req.session.user;
  const where=u.role==='student'?'WHERE requester_id=?':u.role==='technician'?'WHERE technician_id=?':'';
  const args=u.role==='admin'?[]:[u.id];
  const rows=db.prepare(`SELECT status,COUNT(*) count FROM tickets ${where} GROUP BY status`).all(...args);
  const total=db.prepare(`SELECT COUNT(*) count FROM tickets ${where}`).get(...args).count;
  const counts={Open:0,'In Progress':0,Solved:0};rows.forEach(r=>counts[r.status]=r.count);
  const recent=db.prepare(`${ticketSelect} ${where} ORDER BY t.created_at DESC LIMIT 5`).all(...args);
  const unassigned=u.role==='admin'?db.prepare("SELECT COUNT(*) count FROM tickets WHERE technician_id IS NULL AND status!='Solved'").get().count:0;
  const assets=u.role==='admin'?db.prepare('SELECT COUNT(*) count FROM assets').get().count:0;
  res.json({total,...counts,unassigned,assets,recent});
});
api.get('/tickets',requireAuth,(req,res)=>{
  const u=req.session.user, page=Math.max(1,Number(req.query.page)||1),limit=Math.min(100,Math.max(1,Number(req.query.limit)||25));
  let clauses=[],args=[];
  if(u.role==='student'){clauses.push('t.requester_id=?');args.push(u.id)}
  if(u.role==='technician'){clauses.push('t.technician_id=?');args.push(u.id)}
  if(req.query.status&&['Open','In Progress','Solved'].includes(req.query.status)){clauses.push('t.status=?');args.push(req.query.status)}
  if(req.query.search){clauses.push('(t.title LIKE ? OR t.location LIKE ? OR t.category LIKE ?)');const q=`%${String(req.query.search).slice(0,100)}%`;args.push(q,q,q)}
  const where=clauses.length?'WHERE '+clauses.join(' AND '):'';
  const total=db.prepare(`SELECT COUNT(*) count FROM tickets t ${where}`).get(...args).count;
  const rows=db.prepare(`${ticketSelect} ${where} ORDER BY t.updated_at DESC LIMIT ? OFFSET ?`).all(...args,limit,(page-1)*limit);
  res.json({tickets:rows,total,page,limit,pages:Math.ceil(total/limit)});
});
api.post('/tickets',requireRole('student'),validate(ticketSchema), (req,res)=>{
  const d=req.body,u=req.session.user;
  const info=db.prepare('INSERT INTO tickets(title,category,priority,location,description,requester_id) VALUES(?,?,?,?,?,?)').run(d.title,d.category,d.priority,d.location,d.description,u.id);
  const id=Number(info.lastInsertRowid);audit(id,u,'created','Ticket created');notify(db.prepare("SELECT id FROM users WHERE role='admin' LIMIT 1").get()?.id,`New ticket #${id}: ${d.title}`);
  res.status(201).json({ticket:db.prepare(`${ticketSelect} WHERE t.id=?`).get(id)});
});
api.get('/tickets/:id',requireAuth,(req,res)=>{
  const t=db.prepare(`${ticketSelect} WHERE t.id=?`).get(Number(req.params.id));
  if(!t)return res.status(404).json({error:'Ticket not found.'});
  if(!canReadTicket(req.session.user,t))return res.status(403).json({error:'You cannot access this ticket.'});
  const comments=db.prepare('SELECT c.id,c.body,c.created_at,u.name author,u.role FROM comments c JOIN users u ON u.id=c.user_id WHERE c.ticket_id=? ORDER BY c.created_at').all(t.id);
  const history=db.prepare('SELECT h.event,h.details,h.created_at,u.name actor FROM ticket_history h JOIN users u ON u.id=h.actor_id WHERE h.ticket_id=? ORDER BY h.created_at').all(t.id);
  res.json({ticket:t,comments,history});
});
api.patch('/tickets/:id/status',requireAuth,validate(statusSchema), (req,res)=>{
  const u=req.session.user,id=Number(req.params.id),t=db.prepare('SELECT * FROM tickets WHERE id=?').get(id);
  if(!t)return res.status(404).json({error:'Ticket not found.'});
  if(u.role==='student')return res.status(403).json({error:'Students cannot change ticket status.'});
  if(u.role==='technician'&&t.technician_id!==u.id)return res.status(403).json({error:'Only assigned technicians can update this ticket.'});
  const next=req.body.status;
  const allowed=u.role==='admin'?true:(t.status==='Open'&&next==='In Progress')||(t.status==='In Progress'&&next==='Solved');
  if(!allowed)return res.status(409).json({error:`Invalid status transition: ${t.status} to ${next}.`});
  db.prepare('UPDATE tickets SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').run(next,id);
  audit(id,u,'status',`${t.status} -> ${next}`);notify(t.requester_id,`Ticket #${id} status changed to ${next}.`);
  res.json({ticket:db.prepare(`${ticketSelect} WHERE t.id=?`).get(id)});
});
api.patch('/tickets/:id/assignment',requireRole('admin'),validate(assignmentSchema), (req,res)=>{
  const id=Number(req.params.id),t=db.prepare('SELECT * FROM tickets WHERE id=?').get(id);
  if(!t)return res.status(404).json({error:'Ticket not found.'});
  const techId=req.body.technicianId;
  const tech=techId===null?null:db.prepare("SELECT * FROM users WHERE id=? AND role='technician' AND active=1").get(techId);
  if(techId!==null&&!tech)return res.status(400).json({error:'Select an active technician account.'});
  db.prepare('UPDATE tickets SET technician_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').run(techId,id);
  audit(id,req.session.user,'assignment',`Assigned to ${tech?.name||'unassigned'}`);
  if(tech)notify(tech.id,`Ticket #${id} assigned to you.`);
  res.json({ticket:db.prepare(`${ticketSelect} WHERE t.id=?`).get(id)});
});
api.post('/tickets/:id/comments',requireAuth,validate(commentSchema),(req,res)=>{
  const id=Number(req.params.id),t=db.prepare('SELECT * FROM tickets WHERE id=?').get(id),u=req.session.user;
  if(!t)return res.status(404).json({error:'Ticket not found.'});
  if(!canReadTicket(u,t))return res.status(403).json({error:'You cannot comment on this ticket.'});
  const info=db.prepare('INSERT INTO comments(ticket_id,user_id,body) VALUES(?,?,?)').run(id,u.id,req.body.body);
  audit(id,u,'comment','Comment added');
  res.status(201).json({comment:db.prepare('SELECT c.*,u.name author FROM comments c JOIN users u ON u.id=c.user_id WHERE c.id=?').get(info.lastInsertRowid)});
});
api.get('/assets',requireAuth,requireRole('admin'),(req,res)=>res.json({assets:db.prepare('SELECT * FROM assets ORDER BY id DESC').all()}));
api.post('/assets',requireAuth,requireRole('admin'),validate(assetSchema),(req,res)=>{
  const d=req.body,info=db.prepare('INSERT INTO assets(name,type,location,status) VALUES(?,?,?,?)').run(d.name,d.type,d.location,d.status);
  res.status(201).json({asset:db.prepare('SELECT * FROM assets WHERE id=?').get(info.lastInsertRowid)});
});
api.get('/users',requireAuth,requireRole('admin'),(req,res)=>res.json({users:db.prepare('SELECT id,name,email,role,active,created_at FROM users ORDER BY name').all()}));
api.post('/users',requireAuth,requireRole('admin'),validate(userSchema),async(req,res)=>{
  const d=req.body;if(db.prepare('SELECT id FROM users WHERE email=?').get(d.email))return res.status(409).json({error:'Email already exists.'});
  const info=db.prepare('INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,?)').run(d.name,d.email,await hashPassword(d.password),d.role);
  res.status(201).json({user:userSafe(db.prepare('SELECT * FROM users WHERE id=?').get(info.lastInsertRowid))});
});
api.get('/reports',requireAuth,requireRole('admin'),(req,res)=>{
  const categories=db.prepare('SELECT category label,COUNT(*) count FROM tickets GROUP BY category ORDER BY count DESC').all();
  const technicians=db.prepare(`SELECT u.name label,COUNT(t.id) assigned,SUM(CASE WHEN t.status='Solved' THEN 1 ELSE 0 END) solved FROM users u LEFT JOIN tickets t ON t.technician_id=u.id WHERE u.role='technician' GROUP BY u.id ORDER BY solved DESC`).all();
  res.json({categories,technicians});
});
api.get('/audit',requireAuth,requireRole('admin'),(req,res)=>res.json({events:db.prepare('SELECT h.*,u.name actor FROM ticket_history h JOIN users u ON u.id=h.actor_id ORDER BY h.created_at DESC LIMIT 250').all()}));
api.get('/notifications',requireAuth,(req,res)=>res.json({notifications:db.prepare('SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 50').all(req.session.user.id)}));
api.patch('/notifications/:id/read',requireAuth,(req,res)=>{
  db.prepare('UPDATE notifications SET read_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?').run(Number(req.params.id),req.session.user.id);
  res.json({ok:true});
});
app.use('/api',api);
const here=path.dirname(fileURLToPath(import.meta.url));
app.use(express.static(path.resolve(here,'../../client'),{extensions:['html']}));
app.get('*',(req,res)=>res.sendFile(path.resolve(here,'../../client/index.html')));
app.use((err,req,res,next)=>{
  console.error(err);
  if(res.headersSent)return next(err);
  res.status(500).json({error:config.production?'An unexpected server error occurred.':'Server error: '+err.message});
});
export default app;
