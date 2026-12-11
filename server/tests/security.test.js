import test from 'node:test';
import assert from 'node:assert/strict';
import { loginSchema,ticketSchema,commentSchema,hashPassword,verifyPassword } from '../src/security.js';

test('login validates email and accepts normalized case',()=>{
  assert.equal(loginSchema.parse({email:'TEST@Example.com',password:'secret'}).email,'test@example.com');
  assert.throws(()=>loginSchema.parse({email:'bad',password:'x'}));
});
test('ticket requires useful bounded fields',()=>{
  const good={title:'Wi-Fi issue',category:'Network',priority:'High',location:'Library',description:'Connection repeatedly disconnects.'};
  assert.equal(ticketSchema.parse(good).title,'Wi-Fi issue');
  assert.throws(()=>ticketSchema.parse({...good,title:'x'}));
  assert.throws(()=>ticketSchema.parse({...good,priority:'Urgent'}));
});
test('comment cannot be empty',()=>assert.throws(()=>commentSchema.parse({body:'  '})));
test('passwords are hashed and verified',async()=>{
  const hash=await hashPassword('strong password');
  assert.notEqual(hash,'strong password');
  assert.equal(await verifyPassword('strong password',hash),true);
  assert.equal(await verifyPassword('wrong',hash),false);
});
