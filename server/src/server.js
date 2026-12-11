import app from './app.js';
import { config } from './config.js';
const server=app.listen(config.port,()=>console.log(`ResolveIT running at http://localhost:${config.port}`));
process.on('SIGTERM',()=>server.close(()=>process.exit(0)));
process.on('SIGINT',()=>server.close(()=>process.exit(0)));
