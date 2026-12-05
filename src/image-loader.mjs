// Compact runtime: bounded RGB/gzip recovery, pinned SHA-256, classic script launch.
export async function imageLoader(u,k){
 if(location.origin!=='https://x.com'){alert('Open X (x.com).');return}
 let s='fetch';
 try{
 const r=await fetch(u,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(15000)});
 const read=async(t,m)=>{let q=t.getReader(),a=[],n=0;try{for(;;){let{done,value:v}=await q.read();if(done)break;if((n+=v.length)>m)throw Error();a.push(v)}}finally{await q.cancel();q.releaseLock()}return new Uint8Array(await new Blob(a).arrayBuffer())};
 if(!r.ok)throw Error();
 let p=await read(r.body,4194304),d=new DataView(p.buffer);
 s='decode';
 if(d.getUint32(0)!==0x89504e47||d.getUint32(4)!==0x0d0a1a0a||p[24]!==8||p[25]!==2)throw Error();
 let w=d.getUint32(16),h=d.getUint32(20);if(!w||!h||w*h>2097152)throw Error();
 let i=await createImageBitmap(new Blob([p]),{colorSpaceConversion:'none'}),c=document.createElement('canvas');c.width=w;c.height=h;let x=c.getContext('2d');x.drawImage(i,0,0);i.close();p=x.getImageData(0,0,w,h).data;let a=new Uint8Array(w*h*3);for(let j=0,l=0;j<p.length;j+=4)a.set(p.subarray(j,j+3),l),l+=3;
 d=new DataView(a.buffer);let n=d.getUint32(8),z=d.getUint32(12);if(d.getUint32(0)!==0x5443494d||d.getUint32(4)!==0x01010000||!n||n>4194304||!z||z>a.length-48)throw Error();
 p=await read(new Blob([a.subarray(48,48+z)]).stream().pipeThrough(new DecompressionStream('gzip')),n);
 s='verify';let f=new Uint8Array(await crypto.subtle.digest('SHA-256',p));if(p.length!==n||f.some((v,j)=>v!==a[j+16])||Array.from(f,v=>v.toString(16).padStart(2,'0')).join('')!==k)throw Error();
 s='execute';let y=Array.from(document.scripts).find(t=>t.nonce)?.nonce;if(!y)throw Error('Script nonce unavailable');
 let v=await new Promise((r,j)=>{let t=new FileReader;t.onload=()=>r(t.result);t.onerror=t.onabort=()=>j(Error('Source encoding failed'));t.readAsDataURL(new Blob([p],{type:'text/javascript'}))});
 await new Promise((r,j)=>{let t=document.createElement('script');t.nonce=y;t.src=v;let done=e=>{clearTimeout(o);t.remove();e?j(e):r()},o=setTimeout(()=>done(Error('Script load timeout')),15000);t.onload=()=>done();t.onerror=()=>done(Error('Script blocked'));document.head.append(t)});
 }catch(e){console.warn(e);alert('Tweet Cleaner: '+s+' failed. Check the registration code or use the extension. ('+s+')')}
}
