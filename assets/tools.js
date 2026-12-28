/* Standalone, client-side utilities. No form submission or remote API. */
(() => {
  const get = id => document.getElementById(id)
  const status = message => { get('status').textContent = message }
  const copy = get('copy')
  if (copy) copy.onclick = async () => {
    const field = get('result')
    try {
      await navigator.clipboard.writeText(field.value)
      status('已复制到剪贴板')
    } catch {
      field.select()
      status('已选中，请手动复制')
    }
  }

  if (get('json')) {
    // Validate with JSON.parse but format the original tokens, preserving large IDs and duplicate keys.
    function format(compact) {
      const source = get('json').value
      get('result').value = ''
      copy.disabled = true
      if (!source.trim()) return status('请先输入 JSON。')
      if (source.length > 500000) return status('请将输入缩短到 50 万字符以内。')
      try { JSON.parse(source) } catch (err) { return status('JSON 格式有误：' + err.message) }
      const tokens = source.match(/"(?:[^"\\]|\\.)*"|[^\s"{}\[\],:]+|[{}\[\],:]/g)
      let text = '', depth = 0
      const line = () => compact ? '' : '\n' + '  '.repeat(depth)
      for (let i = 0; i < tokens.length; i++) {
        const t = tokens[i]
        if (t === '[' || t === '{') {
          text += t
          if (tokens[i+1] === (t === '[' ? ']' : '}')) text += tokens[++i]
          else {
            if (++depth > 128) return status('嵌套超过 128 层，请分段处理。')
            text += line()
          }
        } else if (t === ']' || t === '}') { depth--; text += line() + t }
        else if (t === ',') text += ',' + line()
        else if (t === ':') text += compact ? ':' : ': '
        else text += t
        if (text.length > 3000000) return status('输出过长，请改用压缩或分段处理。')
      }
      get('result').value = text
      copy.disabled = false
      status('校验通过 · ' + source.length + ' → ' + text.length + ' 字符')
    }
    get('pretty').onclick = () => format(false)
    get('minify').onclick = () => format(true)
    get('json').oninput = () => { copy.disabled = true; get('result').value = ''; status('等待校验') }
    format(false)
  }

  if (get('qr')) {
    const source = get('qr'), canvas = get('code'), link = get('save')
    qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8']
    function render() {
      const bytes = new TextEncoder().encode(source.value).length
      canvas.hidden = link.hidden = true
      link.removeAttribute('href')
      if (!source.value.trim() || bytes > 800) return status('请输入 1 至 800 字节的文本。')
      const qr = qrcode(0, 'M')
      qr.addData(source.value, 'Byte')
      qr.make()
      const n = qr.getModuleCount(), scale = Math.ceil(540 / (n + 8))
      canvas.width = canvas.height = (n + 8) * scale
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = 'white'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.fillStyle = 'black'
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++)
        if (qr.isDark(r,c)) ctx.fillRect((c+4)*scale,(r+4)*scale,scale,scale)
      link.href = canvas.toDataURL()
      canvas.hidden = link.hidden = false
      status(bytes + ' 字节 · PNG · ' + canvas.width + ' × ' + canvas.height)
    }
    source.oninput = render
    render()
  }

  if (get('photo')) {
    const file = get('photo'), preview = get('preview'), link = get('save')
    let version = 0
    function clear() {
      version++
      if (link.hasAttribute('href')) URL.revokeObjectURL(link.href)
      link.removeAttribute('href')
      preview.removeAttribute('src')
      preview.hidden = link.hidden = true
    }
    file.onchange = () => { clear(); status(file.files.length ? '已选择文件，请开始压缩。' : '请选择图片。') }
    get('quality').oninput = () => { clear(); get('percent').textContent = get('quality').value + '%'; status('请重新压缩。') }
    get('width').onchange = () => { clear(); status('请重新压缩。') }
    get('compress').onclick = async () => {
      clear()
      const ticket = version, f = file.files[0]
      if (!f || !['image/png','image/jpeg','image/webp'].includes(f.type) || f.size > 20*1024*1024)
        return status('请选择 20 MB 以内的 PNG、JPEG 或 WebP。')
      status('正在本机处理…')
      let image
      try {
        image = await createImageBitmap(f)
        if (ticket !== version) return
        const ratio = Math.min(1, Number(get('width').value) / Math.max(image.width,image.height))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1,Math.round(image.width*ratio))
        canvas.height = Math.max(1,Math.round(image.height*ratio))
        canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
        const blob = await new Promise(resolve => canvas.toBlob(resolve,'image/webp',get('quality').value/100))
        if (ticket !== version) return
        if (blob?.type !== 'image/webp') return status('此浏览器不支持导出 WebP，请换用新版 Edge 或 Chrome。')
        link.href = preview.src = URL.createObjectURL(blob)
        link.download = f.name.replace(/\.[^.]+$/,'')+'-small.webp'
        link.hidden = preview.hidden = false
        const size = b => (b/1024).toFixed(1)+' KB'
        status(canvas.width+' × '+canvas.height+' · '+size(f.size)+' → '+size(blob.size)+(blob.size>=f.size?' · 原图更小，建议保留原图。':''))
      } catch { if (ticket === version) status('无法读取图片，请检查文件格式或缩小原图。') }
      finally { image?.close() }
    }
  }

  if (get('handoff')) {
    const fields = [...get('handoff').querySelectorAll('textarea[data-label]')]
    function build() {
      const missing = fields.filter(f=>!f.value.trim())
      copy.disabled = get('export').disabled = !!missing.length
      get('result').value = missing.length ? '' : '# 任务交接\n\n' + fields.map(f=>'## '+f.dataset.label+'\n\n'+f.value.trim()).join('\n\n')+'\n'
      status(missing.length ? '待填写：'+missing.map(f=>f.dataset.label).join('、') : '交接单已生成，导出前请检查是否含有敏感信息。')
    }
    fields.forEach(f => f.oninput = build)
    get('reset').onclick = () => { fields.forEach(f=>f.value=''); build(); fields[0].focus() }
    get('export').onclick = () => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([get('result').value],{type:'text/markdown;charset=utf-8'}))
      a.download = 'HANDOFF.md'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),2000)
    }
    build()
  }
})()
