async function store<T>(mode: IDBTransactionMode, action:(s:IDBObjectStore)=>IDBRequest<T>){
 return new Promise<T>((resolve,reject)=>{
  const open=indexedDB.open('avitta-proof-v1',1);
  open.onupgradeneeded=()=>open.result.createObjectStore('photos');
  open.onerror=()=>reject(open.error);
  open.onsuccess=()=>{
    const db=open.result, tx=db.transaction('photos',mode);
    const request=action(tx.objectStore('photos'));
    tx.oncomplete=()=>{db.close();resolve(request.result)};
    tx.onabort=()=>{db.close();reject(tx.error)};
  }
 })
}
export async function savePhoto(id:string, file:File){
 if(!file.size || !file.type.startsWith('image/')) throw Error();
 const url=await new Promise<string>((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result));r.onerror=()=>reject(r.error);r.readAsDataURL(file)});
 try{
  const img=new Image(); img.src=url; await img.decode();
  const canvas=document.createElement('canvas');
  const ratio=Math.min(1,1440/Math.max(img.width,img.height));
  canvas.width=Math.max(1,Math.round(img.width*ratio));canvas.height=Math.max(1,Math.round(img.height*ratio));
  canvas.getContext('2d')!.drawImage(img,0,0,canvas.width,canvas.height);
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?.size?resolve(b):reject(Error()),'image/jpeg',.82));
  const bytes=await blob.arrayBuffer(); await store('readwrite',s=>s.put(bytes,id));
 }finally{URL.revokeObjectURL(url)}
}
export async function readPhoto(id:string){const b=await store<ArrayBuffer>("readonly",s=>s.get(id));if(!b)throw Error();return new Blob([b],{type:"image/jpeg"})}
export const deletePhoto=(id:string)=>store('readwrite',s=>s.delete(id));
export const clearPhotos=()=>store('readwrite',s=>s.clear());
