import {issue,decode,duration} from './core.mjs'
import {$,download,copy} from './common.js'
document.title='图片快工 · 密钥管理'
let signer
const vault=VAULT
$('login').onsubmit=async e=>{
  e.preventDefault()
  if(!crypto.subtle){$('wrong').textContent='请使用 HTTPS 或电脑浏览器直接打开文件。';return}
  $('loginBtn').disabled=true
  try {
    const raw=await crypto.subtle.importKey('raw',new TextEncoder().encode($('password').value),'PBKDF2',false,['deriveKey'])
    const aes=await crypto.subtle.deriveKey({name:'PBKDF2',salt:decode(vault.salt),iterations:600000,hash:'SHA-256'},raw,{name:'AES-GCM',length:256},false,['decrypt'])
    const key=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(vault.iv)},aes,decode(vault.data))
    signer=await crypto.subtle.importKey('pkcs8',key,{name:'ECDSA',namedCurve:'P-256'},false,['sign'])
    $('login').hidden=true
    $('create').hidden=false
    const lock=document.createElement('button')
    lock.textContent='锁定后台'
    lock.onclick=()=>location.reload()
    $('nav').append(lock)
    if(location.protocol==='https:' || location.hostname==='localhost' || location.hostname==='127.0.0.1') $('base').value=new URL('./',location.href).href
    try { $('base').value=localStorage.getItem('picquick-base')||$('base').value } catch {}
  } catch { $('wrong').textContent='密码不正确，请重新输入。' }
  finally { $('password').value=''; $('loginBtn').disabled=false }
}
for (const b of document.querySelectorAll('[data-h],[data-d]')) b.onclick=()=>{
  $('number').value=b.dataset.d||b.dataset.h
  $('unit').value=b.dataset.d?'d':'h'
  $('result').hidden=true
}
$('create').oninput=()=>{$('result').hidden=true}
$('create').onsubmit=async e=>{
  e.preventDefault()
  $('problem').textContent=''
  $('result').hidden=true
  $('make').disabled=true
  try{
    const base=$('base').value.trim()
    if (base) {
      const url=new URL(base)
      if((url.protocol!=='https:' && !['localhost','127.0.0.1'].includes(url.hostname)) || url.username || url.password || url.search || url.hash || url.pathname.endsWith(location.pathname.split('/').pop()))
        throw Error('请填写买家首页的 HTTPS 地址，不含参数、密钥或后台路径。')
    }
    try {localStorage.setItem('picquick-base',base)} catch {}
    const n=Number($('number').value),unit=$('unit').value,now=Date.now()
    const token=await issue(signer,n,unit,now)
    const end=new Date(now+duration(n,unit)).toLocaleString('zh-CN',{hour12:false,timeZone:'Asia/Shanghai'})
    $('deadline').textContent='到期时间（北京时间）'+end
    $('token').value=token
    $('message').value='图片快工 · '+n+(unit==='h'?' 小时':' 天')+'使用权\n'+(base?'请用浏览器打开：\n'+base+'#k='+token+'\n备用密钥：'+token+'\n打不开时请复制整段消息粘贴到首页。':'访问密钥：'+token+'\n复制整段消息，粘贴到图片快工首页。')+'\n已开始计时，北京时间 '+end+' 到期。图片在本机处理，请及时保存结果。'
    $('result').hidden=false
    $('result').scrollIntoView({block:'nearest'})
  }catch(err){$('problem').textContent=err.message}
  finally{$('make').disabled=false}
}
$('copy').onclick=()=>copy($('message'),$('copy'))
$('copyCode').onclick=()=>copy($('token'),$('copyCode'))
$('offline').onclick=()=>{
  const html=new TextDecoder().decode(decode(TEMPLATE)).replace('data-access=""','data-access="'+$('token').value+'"')
  download(new Blob([html],{type:'text/html;charset=utf-8'}),'图片快工-'+$('token').value.split('.')[3]+'.html')
}
addEventListener('pagehide',()=>{signer=null})
addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
