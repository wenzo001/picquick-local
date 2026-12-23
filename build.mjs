import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write,existsSync,mkdirSync} from 'node:fs'
import {randomBytes,webcrypto} from 'node:crypto'
import {encode} from './src/core.mjs'
import {zipSync} from 'fflate'
const {subtle} = webcrypto
const get = path => read(path,'utf8')
for(const path of ['private','dist']) mkdirSync(path,{recursive:true})
const config = 'private/owner.json'
if(process.env.PICQUICK_CONFIG) {
  write(config,process.env.PICQUICK_CONFIG,{flag:'wx',mode:0o600})
} else if(process.env.GITHUB_ACTIONS) {
  throw Error('Missing PICQUICK_CONFIG')
} else if(!existsSync(config)){
  const password = randomBytes(18).toString('base64url')
  const salt=randomBytes(16), iv=randomBytes(12)
  const pair=await subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify'])
  const raw=await subtle.importKey('raw',Buffer.from(password),'PBKDF2',false,['deriveKey'])
  const aes=await subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},raw,{name:'AES-GCM',length:256},false,['encrypt'])
  const sealed=await subtle.encrypt({name:'AES-GCM',iv},aes,await subtle.exportKey('pkcs8',pair.privateKey))
  const owner={route:randomBytes(18).toString('hex')+'.html',pub:encode(await subtle.exportKey('spki',pair.publicKey)),vault:{iv:encode(iv),salt:encode(salt),data:encode(sealed)}}
  write('private/password.txt',password,{flag:'wx',mode:0o600})
  write(config,JSON.stringify(owner),{flag:'wx',mode:0o600})
}
const {route,pub,vault}=JSON.parse(get(config))
if(!/^[0-9a-f]{36}\.html$/.test(route)||!pub||!vault)throw Error('Invalid config')
const svg=get('src/art.svg')
const layout=get('src/base.html').replace('/*style*/',get('src/style.css'))
async function page(name,definitions) {
  const js=await build({entryPoints:['src/'+name+'.js'],bundle:true,write:false,minify:true,target:'es2020',define:Object.fromEntries(Object.entries(definitions).map(([key,value])=>[key,JSON.stringify(value)]))})
  return layout.replace('<!--body-->',()=>get('src/'+name+'.html').replace('<!--art-->',()=>svg))
    .replace('/*app*/',()=>js.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
    .replace('<!--license-->',()=> '<!-- '+get('node_modules/fflate/LICENSE')+' -->')
}
const customer=await page('client',{PUBLIC_KEY:pub})
const admin=await page('admin',{VAULT:vault,TEMPLATE:Buffer.from(customer).toString('base64')})
for (const [name,body] of Object.entries({'index.html':customer,[route]:admin})) write('dist/'+name,body)
write('picquick.zip',zipSync({'index.html':Buffer.from(customer),[route]:Buffer.from(admin)}))
write('private/customer-only.zip',zipSync({'index.html':Buffer.from(customer)}))
console.log('已生成 dist、picquick.zip 和 private/customer-only.zip')
