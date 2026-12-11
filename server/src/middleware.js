export function requireAuth(req,res,next) {
  if (!req.session.user) return res.status(401).json({error:'Please sign in.'});
  next();
}
export function requireRole(...roles) {
  return (req,res,next) => {
    if (!req.session.user) return res.status(401).json({error:'Please sign in.'});
    if (!roles.includes(req.session.user.role)) return res.status(403).json({error:'You do not have permission for this action.'});
    next();
  };
}
export function validate(schema, source='body') {
  return (req,res,next) => {
    const result=schema.safeParse(req[source]);
    if(!result.success) return res.status(400).json({error:'Please check the submitted fields.',details:result.error.issues.map(i=>({field:i.path.join('.'),message:i.message}))});
    req[source]=result.data;
    next();
  };
}
export function originGuard(req,res,next) {
  if (!['POST','PUT','PATCH','DELETE'].includes(req.method)) return next();
  const origin=req.get('origin');
  if(origin && origin !== `${req.protocol}://${req.get('host')}`) {
    return res.status(403).json({error:'Request origin is not allowed.'});
  }
  next();
}
