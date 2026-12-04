// RC21.12 · Đọc file .zip trong trình duyệt (dùng cho gói kho).
// Đọc zip: mục lưu thẳng (0) và nén deflate (8), để vẫn mở được nếu file đã bị nén lại.
export async function readZip(buf){
  const u8=new Uint8Array(buf),dv=new DataView(u8.buffer,u8.byteOffset,u8.byteLength),dec=new TextDecoder();
  let e=-1;for(let i=u8.length-22;i>=Math.max(0,u8.length-65557);i--)if(dv.getUint32(i,true)===0x06054b50){e=i;break}
  if(e<0)throw Error('File không phải zip');
  const count=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true);const out=new Map();
  for(let k=0;k<count;k++){
    if(dv.getUint32(p,true)!==0x02014b50)throw Error('Zip hỏng (mục lục)');
    const method=dv.getUint16(p+10,true),csize=dv.getUint32(p+20,true),nlen=dv.getUint16(p+28,true),xlen=dv.getUint16(p+30,true),clen=dv.getUint16(p+32,true),off=dv.getUint32(p+42,true);
    const name=dec.decode(u8.subarray(p+46,p+46+nlen));p+=46+nlen+xlen+clen;
    if(dv.getUint32(off,true)!==0x04034b50)throw Error('Zip hỏng ('+name+')');
    const start=off+30+dv.getUint16(off+26,true)+dv.getUint16(off+28,true),raw=u8.subarray(start,start+csize);
    if(name.endsWith('/'))continue;
    if(method===0)out.set(name,raw);
    else if(method===8)out.set(name,new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()));
    else throw Error('Zip dùng kiểu nén chưa hỗ trợ ('+name+')');
  }
  return out;
}

