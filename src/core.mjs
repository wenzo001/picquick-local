const encoder = new TextEncoder()
const signAlgo = {name:'ECDSA',hash:'SHA-256'}
const bad = '密钥无效，请完整复制卖家发来的密钥。'
export const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
export const decode = str => Uint8Array.from(atob(str.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
export function duration(n,unit) {
  const h = unit==='h' ? n : unit==='d' ? n*24 : 0
  if (!Number.isInteger(n) || h<1 || h>87600) throw Error('时长请输入正整数，最长 3650 天。')
  return h*3600000
}
export function parseCode(input) {
  return input.match(/TK1\.[0-9a-z]+\.\d+\.[\w-]{11}\.[\w-]{86}(?![\w-])/)?.[0] || ''
}
export async function issue(key,n,unit,now=Date.now()){
  const hours = duration(n,unit)/3600000
  const data = ['TK1',now.toString(36),hours,encode(crypto.getRandomValues(new Uint8Array(8)))].join('.')
  return data+'.'+encode(await crypto.subtle.sign(signAlgo,key,encoder.encode(data)))
}
export async function verify(key,code,now=Date.now()){
  if (!code || parseCode(code)!==code) throw Error(bad)
  const [,time,hours,,sig] = code.split('.')
  const raw = decode(sig)
  const data = encoder.encode(code.slice(0,code.lastIndexOf('.')))
  if (encode(raw)!==sig || !await crypto.subtle.verify(signAlgo,key,raw,data)) throw Error(bad)
  const start = parseInt(time,36)
  const end = start + duration(Number(hours),'h')
  if (now<start-300000) throw Error('设备时间不准，请开启自动校时后重试。')
  if (now>=end) throw Error('密钥已到期，请联系卖家获取新密钥。')
  return end
}
export function geometry(w,h,width,height,mode){
  if(mode==='original') {width=w; height=h}
  if(mode==='width') height=Math.max(1,Math.round(h*width/w))
  if (![width,height].every(v=>Number.isInteger(v) && v>0 && v<=8192) || width*height>16000000)
    throw Error('请把宽高设在 1–8192 像素内，总像素不超过 1600 万。')
  const scale = (mode==='crop'?Math.max:Math.min)(width/w,height/h)
  const dw = mode==='width'?width:Math.round(w*scale)
  const dh = mode==='width'?height:Math.round(h*scale)
  return [width,height,Math.floor((width-dw)/2),Math.floor((height-dh)/2),dw,dh]
}
export function filename(original,prefix,i,ext,seen) {
  const label = prefix.trim() ? prefix.trim()+'-'+String(i).padStart(3,'0') : original.replace(/\.[^.]*$/,'')
  const base = label.replace(/[<>:"/\\|?*\u0000-\u001f\u202e]/g,'_').replace(/^\.+|\s+$/g,'').slice(0,120) || '图片'
  let name = base+'.'+ext
  for(let j=2;seen.has(name.toLowerCase());j++) name = base+'-'+j+'.'+ext
  seen.add(name.toLowerCase())
  return name
}
