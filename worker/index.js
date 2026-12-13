const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,X-Admin-Password",
  "Access-Control-Max-Age": "86400"
};
function reply(data,status=200){return new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}})}
async function github(env,method,body){
  const url=`https://api.github.com/repos/${env.GH_OWNER}/${env.GH_REPO}/contents/products.json`;
  const headers={"Authorization":`Bearer ${env.GH_TOKEN}`,"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"CAYA-STORE"};
  const get=await fetch(url,{headers});
  let sha=null;
  if(get.ok){const old=await get.json();sha=old.sha;}
  else if(get.status!==404)throw new Error(`GitHub membaca file gagal (${get.status})`);
  const encoded=btoa(unescape(encodeURIComponent(JSON.stringify(body,null,2)+"\n")));
  const put=await fetch(url,{method:"PUT",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({message:"Update CAYA STORE products",content:encoded,branch:env.GH_BRANCH||"main",...(sha?{sha}:{})})});
  const result=await put.json().catch(()=>({}));
  if(!put.ok)throw new Error(result.message||`GitHub menyimpan file gagal (${put.status})`);
  return result;
}
export default {
 async fetch(request,env){
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
  const url=new URL(request.url);
  try{
   if(url.pathname==="/api/products"&&request.method==="GET"){
    const r=await fetch(`https://raw.githubusercontent.com/${env.GH_OWNER}/${env.GH_REPO}/${env.GH_BRANCH||"main"}/products.json`,{headers:{"Cache-Control":"no-cache"}});
    if(!r.ok)return reply({ok:true,products:[]});
    const data=await r.json();return reply({ok:true,products:Array.isArray(data.products)?data.products:[]});
   }
   if(url.pathname==="/api/admin/check"&&request.method==="POST"){
    if(!env.ADMIN_PASSWORD||request.headers.get("X-Admin-Password")!==env.ADMIN_PASSWORD)return reply({ok:false,error:"Password admin salah."},401);
    return reply({ok:true});
   }
   if(url.pathname==="/api/products"&&request.method==="PUT"){
    if(!env.ADMIN_PASSWORD||request.headers.get("X-Admin-Password")!==env.ADMIN_PASSWORD)return reply({ok:false,error:"Password admin salah."},401);
    const body=await request.json();
    if(!Array.isArray(body.products)||body.products.length>1000)return reply({ok:false,error:"Format produk tidak valid atau melebihi 1000."},400);
    const clean=body.products.map(p=>({name:String(p.name||"").trim().slice(0,100),price:Number(p.price),description:String(p.description||"").slice(0,300)}));
    if(clean.some(p=>!p.name||!Number.isFinite(p.price)||p.price<0))return reply({ok:false,error:"Nama atau harga produk tidak valid."},400);
    await github(env,"PUT",{products:clean});
    return reply({ok:true,message:"Produk tersimpan. GitHub Actions akan menerbitkan perubahan."});
   }
   return reply({ok:false,error:"Endpoint tidak ditemukan."},404);
  }catch(e){return reply({ok:false,error:e.message||"Kesalahan server."},500);}
 }
};
