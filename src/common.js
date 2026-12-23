export const $ = id => document.getElementById(id)
export function download(blob,name) {
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download=name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
export async function copy(input,button){
  try {
    await navigator.clipboard.writeText(input.value)
    const old=button.textContent
    button.textContent='已复制'
    button.disabled=true
    setTimeout(()=>{button.textContent=old; button.disabled=false},1400)
  } catch {
    input.select()
    if(!document.execCommand('copy')) alert('请长按或按 Ctrl+C 复制选中的内容。')
  }
}
