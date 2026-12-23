import {verify,decode,parseCode,geometry,filename} from './core.mjs'
import {$,download} from './common.js'
import {zipSync} from 'fflate'

let epoch=0,busy=false,items=[],current
let active=()=>true
const sizeText=n=> n>=1048576?(n/1048576).toFixed(2)+' MB':Math.max(1,Math.round(n/1024))+' KB'
const okItems=()=>items.filter(i=>i.blob)
$('nav').append($('helpButton').content.cloneNode(true))
$('nav').firstElementChild.onclick=()=>$('help').showModal()
$('closeHelp').onclick=()=>$('help').close()
$('closePreview').onclick=()=>$('preview').close()
$('preview').onclose=()=>{$('big').removeAttribute('src');current=null}
$('saveOne').onclick=()=>{if(current && active())download(current.blob,current.name)}
$('later').onclick=()=>$('finished').close()
$('downloadNow').onclick=()=>{
  $('finished').close()
  $('saveAll').click()
}
if(!PERMANENT){
let end=0,timer
const session='pq-'+PUBLIC_KEY.slice(-14)
$('getKey').onclick=()=>$('help').showModal()
$('paste').onclick=async()=>{
  try{
    const str=await navigator.clipboard.readText()
    if(!str)throw Error()
    $('code').value=parseCode(str)||str
    $('notice').textContent=''
  }catch{
    $('code').focus()
    $('notice').textContent='请长按输入框粘贴，或按 Ctrl+V。'
  }
}
$('code').oninput=()=>{
  $('notice').textContent=''
  const code=parseCode($('code').value)
  if(code)$('code').value=code
}
$('unlock').onsubmit=e=>{e.preventDefault(); unlock($('code').value)}
async function unlock(input){
  if(!crypto.subtle){$('notice').textContent='请使用系统浏览器打开 HTTPS 链接，或用电脑浏览器打开离线版。';return}
  $('enter').disabled=true
  try {
    const key=await crypto.subtle.importKey('spki',decode(PUBLIC_KEY),{name:'ECDSA',namedCurve:'P-256'},false,['verify'])
    const code=parseCode(input)
    end=await verify(key,code)
    try{sessionStorage.setItem(session,code)}catch{}
    $('gate').hidden=true
    $('desk').hidden=false
    $('code').value=''
    $('until').textContent='到期 '+new Date(end).toLocaleString('zh-CN',{hour12:false})
    clearInterval(timer)
    timer=setInterval(active,1000)
    active()
    window.scrollTo(0,0)
  } catch(err){
    $('notice').textContent=input.trim()?err.message:'请先输入访问密钥。'
    try{sessionStorage.removeItem(session)}catch{}
  }finally{$('enter').disabled=false}
}
active=()=>{
  if(!end)return false
  let s=Math.ceil((end-Date.now())/1000)
  if(s<=0){lock('密钥已到期，请联系卖家获取新密钥。');return false}
  const days=Math.floor(s/86400)
  const hms=[Math.floor(s/3600)%24,Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':')
  $('left').textContent='剩余 '+(days?days+' 天 ':'')+hms
  return true
}
function lock(msg){
  $('finished').close()
  end=0
  clearInterval(timer)
  try{sessionStorage.removeItem(session)}catch{}
  $('preview').close()
  $('help').close()
  clear()
  $('desk').hidden=true
  $('gate').hidden=false
  $('notice').textContent=msg
  window.scrollTo(0,0)
}
$('exit').onclick=()=>{if(!items.length||confirm('退出将清空本页图片和结果，确定退出？'))lock('')}
document.addEventListener('visibilitychange',active)
addEventListener('pageshow',active)
addEventListener('focus',active)
function openLink(initial=false){
  const url=new URL(location.href)
  let link=url.hash.slice(1)||url.searchParams.get('k')||''
  if(link){
    for(let i=0;i<2;i++)try{link=decodeURIComponent(link)}catch{break}
    const code=parseCode(link.replace(/[\s\u200b-\u200d\ufeff]/g,''))
    if(code){
      url.hash=''
      url.searchParams.delete('k')
      try{history.replaceState(null,'',url)}catch{}
      return unlock(code)
    }
    if(/TK1\.|^k=/.test(link)){
      $('notice').textContent='链接中的密钥不完整，请复制整段发货消息粘贴到这里。'
      return
    }
  }
  if(!initial)return
  let code=$('gate').dataset.access
  if(!code)try{code=sessionStorage.getItem(session)}catch{}
  if(code)unlock(code)
}
addEventListener('hashchange',()=>openLink())
openLink(true)
}

function dispose(item){
  URL.revokeObjectURL(item.url)
  if(item.output)URL.revokeObjectURL(item.output)
  item.row.remove()
}
function clear(){
  epoch++
  items.forEach(dispose)
  items=[]
  $('fileTip').textContent=$('state').textContent=''
  setBusy(false)
}
$('clear').onclick=clear
function refresh(){
  showSizes()
  const n=items.length, done=okItems().length
  $('drop').classList.toggle('compact',!!n)
  $('actions').classList.toggle('pinned',!!n)
  $('addText').textContent=n?'＋ 继续添加':'选择图片'
  $('count').textContent=n?'('+n+')':''
  $('clear').hidden=!n
  $('process').disabled=!n||busy
  $('process').hidden=!busy&&done>0
  $('saveAll').hidden=!done||busy
  $('saveAll').textContent=done===1?'保存图片':'打包下载 '+done+' 张图片'
  if(!busy)$('process').textContent=n?'开始处理 '+n+' 张图片':'开始处理'
}
function setBusy(value){
  busy=value
  for(const id of ['options','drop','clear','saveAll'])$(id).disabled=value
  for(const item of items)item.row.querySelector('.remove').disabled=value
  refresh()
}
function resetResults(){
  for(const i of items){
    if(i.output) URL.revokeObjectURL(i.output)
    i.blob=i.output=null
    i.row.querySelector('.save').hidden=true
    i.row.querySelector('img').src=i.url
    i.row.querySelector('b').textContent=i.file.name
    i.row.querySelector('small').className=''
    i.row.querySelector('small').style.whiteSpace=''
    i.row.querySelector('small').textContent=''
  }
  $('state').textContent=''
  refresh()
}
const presets={
  tiny:['original',1080,1080,50,'','每张不超过 50 KB，适合小尺寸照片。'],
  form:['original',1080,1080,100,'','每张不超过 100 KB。'],
  two:['crop',413,579,'','','二寸参考尺寸，居中裁切。'],
  travel:['crop',390,567,'','','仅调整像素，不含回执、换底或人像校验。'],
  visa:['crop',413,531,'','','仅调整像素，请核对申请要求。'],
  share:['width',1080,0,'','','统一宽度 1080 px，逐张计算高度。'],
  blog:['crop',1080,1440,'','','居中裁切为 3:4 竖图。'],
  banner:['crop',1920,1080,'','','居中裁切为 16:9 横图。'],
  jpg:['original',1080,1080,'','','批量转 JPG，透明区域填白。'],
  album:['width',1600,0,'','','统一宽度并自动编号，如 照片-001。'],
  small:['original',1080,1080,'200','','可改为 20、50、100 KB 等上限。'],
  id:['crop',295,413,'','', '居中裁切至 295 × 413 像素，请核对报名要求和人脸位置。'],
  avatar:['crop',640,640,'','','居中裁切为 640 × 640 像素。'],
  shop:['pad',800,800,'','','完整保留商品，补白至 800 × 800 像素。'],
  mark:['original',1080,1080,'','仅供本次核验使用','请按实际用途修改水印，保存前预览。'],
  reset:['original',1080,1080,'','','已恢复默认设置。']
}
$('tabs').onclick=e=>{
  if(!e.target.dataset.group)return
  for(const tab of $('tabs').children)tab.setAttribute('aria-pressed',tab===e.target)
  for(const b of $('quick').children)b.hidden=!b.dataset.groups.includes(e.target.dataset.group)&&b.dataset.p!=='reset'
}
$('tabs').firstElementChild.click()
$('quick').onclick=e=>{
  const preset=presets[e.target.dataset.p]
  if(!preset)return
  const [mode,w,h,limit,mark,hint]=preset
  for(const [k,v] of Object.entries({mode,w,h,limit,mark,angle:0,position:'tile',format:'jpeg',quality:82,prefix:''}))$(k).value=v
  $('options').oninput()
  if(e.target.dataset.p==='album'){$('prefix').value='照片';$('options').oninput()}
  e.target.setAttribute('aria-pressed','true')
  $('hint').textContent=hint
}
$('options').oninput=()=>{
  for(const b of $('quick').children)b.removeAttribute('aria-pressed')
  $('hint').textContent=''
  $('position').hidden=!$('mark').value.trim()
  $('limitBox').hidden=!['jpeg','webp'].includes($('format').value)
  if($('limitBox').hidden)$('limit').value=''
  $('qualityBox').hidden=$('format').value==='png'||!!$('limit').value
  $('percent').textContent=$('quality').value+'%'
  $('size').hidden=$('mode').value==='original'
  $('height').hidden=$('mode').value==='width'
  $('autoHeight').hidden=!$('height').hidden
  $('example').hidden=!$('prefix').value.trim()
  $('example').textContent='示例：'+$('prefix').value.trim()+'-001'
  if(okItems().length)resetResults()
  showSizes()
}
function showSizes(){
  const heights=[]
  for(const i of items){
    if(!i.width)continue
    let target
    try{
      const swap=Math.abs(+$('angle').value)===90
      const [w,h]=geometry(swap?i.height:i.width,swap?i.width:i.height,+$('w').value,+$('h').value,$('mode').value)
      heights.push(h)
      target=w+' × '+h+' px'
    }catch{target='请调整尺寸'}
    i.dim.textContent='原图 '+i.width+' × '+i.height+' px · '+sizeText(i.file.size)+'\n'+(i.blob?'输出 ':'预计 ')+target
  }
  const unique=[...new Set(heights)]
  $('autoHeight').textContent='高度 (px)\n'+(unique.length===1?unique[0]:unique.length?Math.min(...unique)+'–'+Math.max(...unique):'自动计算')
}
$('files').onchange=()=>{addFiles([...$('files').files]);$('files').value=''}
$('drop').onclick=()=>{if(active())$('files').click()}
for(const type of ['dragover','dragleave','drop'])window.addEventListener(type,e=>{
  e.preventDefault()
  $('drop').classList.toggle('drag',type==='dragover')
  if(type==='drop')addFiles([...e.dataTransfer.files])
})
document.addEventListener('paste',e=>{if(e.clipboardData.files.length)addFiles([...e.clipboardData.files])})
function addFiles(files){
  if(!active()||busy)return
  let total=items.reduce((s,i)=>s+i.file.size,0),skipped=0
  for(const file of files){
    if(!/^image\/(jpeg|png|webp)$/.test(file.type)||items.length>=50||file.size>30*1048576||total+file.size>200*1048576){skipped++;continue}
    total+=file.size
    const row=$('row').content.firstElementChild.cloneNode(true)
    const item={file,url:URL.createObjectURL(file),row}
    item.dim=document.createElement('span')
    item.dim.className='dimensions'
    row.querySelector('b').after(item.dim)
    const thumb=row.querySelector('img')
    thumb.onload=()=>{
      if(item.output||item.width)return
      item.width=thumb.naturalWidth
      item.height=thumb.naturalHeight
      showSizes()
    }
    thumb.src=item.url
    row.querySelector('.thumb').onclick=()=>preview(item)
    row.querySelector('.save').onclick=()=>{if(active()&&item.blob)download(item.blob,item.name)}
    row.querySelector('.remove').onclick=()=>{
      dispose(item)
      items=items.filter(i=>i!==item)
      $('state').textContent=''
      refresh()
    }
    items.push(item)
    $('list').append(row)
  }
  $('fileTip').textContent=skipped?'跳过 '+skipped+' 个文件。仅支持 JPG、PNG、WebP，限 50 张、每张 30 MB、合计 200 MB。':''
  if(skipped<files.length)resetResults()
}
function preview(i){
  if(!active()||busy)return
  current=i
  $('big').src=i.output||i.url
  $('previewTitle').textContent=i.blob?'处理结果':'原图预览'
  $('info').textContent=i.dim.textContent+' · 手机可长按图片保存'
  $('saveOne').hidden=!i.blob
  $('preview').showModal()
}
async function render(item){
  const img=new Image()
  img.src=item.url
  try{await img.decode()}catch{throw Error('无法读取，请换一张图片')}
  const mode=$('mode').value
  const angle=$('angle').value, swap=Math.abs(+angle)===90
  const [w,h,x,y,dw,dh]=geometry(swap?img.naturalHeight:img.naturalWidth,swap?img.naturalWidth:img.naturalHeight,+$('w').value,+$('h').value,mode)
  const format=$('format').value
  const type=format==='keep'?item.file.type:'image/'+format
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  try {
    const ctx=canvas.getContext('2d')
    if(!ctx)throw Error('内存不足，请缩小尺寸')
    if(type==='image/jpeg'||mode==='pad'){ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h)}
    ctx.imageSmoothingQuality='high'
    ctx.save()
    ctx.translate(x+dw/2,y+dh/2)
    if(angle==='flip')ctx.scale(-1,1)
    else ctx.rotate(+angle*Math.PI/180)
    const a=swap?dh:dw,b=swap?dw:dh
    ctx.drawImage(img,-a/2,-b/2,a,b)
    ctx.restore()
    const text=$('mark').value.trim()
    if(text){
      const s=Math.max(1,Math.min(w,h)/22)
      ctx.font='bold '+s+'px sans-serif'
      ctx.fillStyle='white'
      ctx.strokeStyle='#111827'
      ctx.lineWidth=s/14
      const draw=(u,v,max)=>{ctx.strokeText(text,u,v,max);ctx.fillText(text,u,v,max)}
      if($('position').value==='corner'){
        ctx.textAlign='right'
        draw(w-s,h-s,w*.85)
      }else{
        ctx.globalAlpha=.46
        ctx.textAlign='center'
        for(let u=w/6;u<w;u+=w/3)for(let v=h/8;v<h;v+=h/4){
          ctx.save();ctx.translate(u,v);ctx.rotate(-.36);draw(0,s*.32,w*.29);ctx.restore()
        }
      }
    }
    const encode=q=>new Promise(resolve=>canvas.toBlob(resolve,type,q))
    const kb=+$('limit').value
    if(!$('limit').validity.valid)throw Error('大小上限请输入 1–30000 的整数')
    let blob=await encode(kb ? .98 : +$('quality').value/100)
    if(kb&&blob?.size>kb*1024){
      let low=.04,high=.98
      blob=await encode(low)
      if(!blob||blob.size>kb*1024)throw Error('超过上限，请减小图片尺寸或提高 KB 上限')
      for(let j=0;j<7;j++){
        if(!PERMANENT&&!active())throw Error('已到期')
        const mid=(low+high)/2, candidate=await encode(mid)
        if(candidate&&candidate.size<=kb*1024){blob=candidate;low=mid}
        else high=mid
      }
    }
    if(!blob||blob.type!==type)throw Error('浏览器不支持此格式，请换用 JPG 或 PNG')
    return {blob,w,h}
  } finally{canvas.width=canvas.height=0;img.removeAttribute('src')}
}
$('process').onclick=async()=>{
  if(!active()||busy||!items.length)return
  resetResults()
  const job=++epoch, seen=new Set()
  let total=0
  setBusy(true)
  for(const [k,i] of items.entries()){
    $('process').textContent='处理中 '+(k+1)+' / '+items.length
    const meta=i.row.querySelector('small')
    try{
      const {blob,w,h}=await render(i)
      if(job!==epoch||!active())return
      if(total+blob.size>200*1048576)throw Error('结果超过 200 MB，请分批处理')
      total+=blob.size
      const ext=blob.type.split('/')[1].replace('jpeg','jpg')
      i.name=filename(i.file.name,$('prefix').value,k+1,ext,seen)
      i.blob=blob
      i.output=URL.createObjectURL(blob)
      i.row.querySelector('img').src=i.output
      i.row.querySelector('b').textContent=i.name
      i.row.querySelector('.save').hidden=false
      meta.textContent='输出大小 '+sizeText(blob.size)
    } catch(err) {
      if(job!==epoch||!active())return
      meta.textContent=err.message
      meta.style.whiteSpace='normal'
      meta.className='warning'
    }
  }
  const done=okItems().length
  $('state').textContent=done+' 张处理成功，合计 '+sizeText(total)+(done<items.length?'。请查看列表中的失败原因。':'。点击缩略图可预览。')
  setBusy(false)
  if(done&&active()){
    $('summary').textContent=done+' 张处理完成 · '+sizeText(total)+(done<items.length?'，另有 '+(items.length-done)+' 张失败':'')
    $('downloadNow').textContent=done===1?'下载图片':'下载 ZIP（'+done+' 张）'
    $('finished').showModal()
  }
}
$('saveAll').onclick=async()=>{
  if(!active()||busy)return
  const ready=okItems()
  if(ready.length===1){download(ready[0].blob,ready[0].name);return}
  const job=epoch
  setBusy(true)
  $('process').textContent='正在打包…'
  $('state').textContent='正在打包…'
  try{
    const entries=Object.create(null)
    for(const i of ready){
      entries[i.name]=new Uint8Array(await i.blob.arrayBuffer())
      if(job!==epoch||!active())return
    }
    const result=new Blob([zipSync(entries,{level:0})],{type:'application/zip'})
    if(active()){
      download(result,'图片快工-'+ready.length+'张.zip')
      $('state').textContent='已生成 ZIP，请在浏览器下载记录里查看。'
    }
  } catch{$('state').textContent='打包失败，请单张保存或分批处理。'}
  finally{if(job===epoch)setBusy(false)}
}
