export async function api(path,options={}) {
  const response=await fetch(`/api${path}`,{credentials:'same-origin',headers:{'Content-Type':'application/json',...(options.headers||{})},...options});
  const data=await response.json().catch(()=>({error:'Unexpected server response.'}));
  if(!response.ok)throw new Error(data.error||`Request failed (${response.status})`);
  return data;
}
