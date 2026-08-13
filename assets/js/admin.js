const ui = id => document.getElementById(id);
const state = { products: [], currentId: null, mode: 'fixed', status: 'draft', keyword: '', category: '全部', categoryOrder: {} };
const drag = { el: null, didDrag: false, suppressClick: false };
const catDrag = { el: null, didDrag: false, suppressClick: false };
const CATEGORIES = ['全部', '电子显微镜及其配件', '热分析类', '光谱类', '电化学类', '色谱质谱类', '实验室通用设备类'];
const crmState = { inquiries: [], currentId: null, keyword: '', filter: 'all' };
const statusLabels = { draft: '草稿', published: '已上架', offline: '已下架' };
const modeLabels = { fixed: '固定模块', html: 'HTML', markdown: 'Markdown', url: '网页链接' };

function escapeHtml(value) {
  return String(value || '').replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
}

function showToast(message) {
  const toast = document.querySelector('.toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}

function splitRows(value) {
  return String(value || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => {
    const parts = line.split(/\s*[|｜]\s*/);
    return { title: parts.shift() || '', text: parts.join(' | ') || '' };
  });
}

function getApplications() {
  return [...document.querySelectorAll('.application-editor-item')].map(item => ({
    title: item.querySelector('[data-app-field="title"]').value.trim(),
    text: item.querySelector('[data-app-field="text"]').value.trim(),
    image: item.querySelector('[data-app-field="image"]').value.trim()
  })).filter(item => item.title || item.text || item.image);
}

function setApplicationLayout(layout = 'text') {
  const value = layout === 'image' ? 'image' : 'text';
  const radio = document.querySelector(`[name="application-layout"][value="${value}"]`);
  if (radio) radio.checked = true;
  ui('application-list').classList.toggle('with-images', value === 'image');
  renderPreview();
}

function renderApplicationEditor(items = []) {
  const applications = items.length ? items : [{ title: '', text: '', image: '' }];
  ui('application-list').innerHTML = applications.map((item, index) => `
    <div class="application-editor-item">
      <div class="application-editor-head"><strong>案例 ${index + 1}</strong><button class="btn btn--small btn--danger" type="button" data-remove-application>删除</button></div>
      <div class="admin-field"><label>案例标题</label><input data-app-field="title" value="${escapeHtml(item.title)}" placeholder="例如：高校材料实验室"></div>
      <div class="admin-field"><label>案例说明</label><textarea data-app-field="text" placeholder="填写应用场景、测试目标和成果">${escapeHtml(item.text)}</textarea></div>
      <div class="application-image-fields"><div class="application-thumb"><img src="${escapeHtml(item.image || '/assets/images/case-lab.png')}" alt="案例图片预览"></div><div class="admin-field"><label>案例图片</label><input data-app-field="image" value="${escapeHtml(item.image)}" placeholder="图片地址，或使用下方按钮上传"><label class="btn btn--small application-upload">上传图片<input type="file" accept="image/*" data-app-upload></label></div></div>
    </div>`).join('');

  ui('application-list').querySelectorAll('input, textarea').forEach(input => input.addEventListener('input', () => {
    if (input.dataset.appField === 'image') input.closest('.application-editor-item').querySelector('.application-thumb img').src = input.value || '/assets/images/case-lab.png';
    renderPreview();
  }));
  ui('application-list').querySelectorAll('[data-remove-application]').forEach(button => button.addEventListener('click', () => {
    button.closest('.application-editor-item').remove();
    if (!ui('application-list').children.length) renderApplicationEditor();
    renderPreview();
  }));
  ui('application-list').querySelectorAll('[data-app-upload]').forEach(input => input.addEventListener('change', event => {
    const file = event.target.files[0]; if (!file) return;
    if (file.size > 6 * 1024 * 1024) { showToast('案例图片不能超过 6MB'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const item = input.closest('.application-editor-item');
      item.querySelector('[data-app-field="image"]').value = reader.result;
      item.querySelector('.application-thumb img').src = reader.result;
      setApplicationLayout('image');
      renderPreview();
    };
    reader.readAsDataURL(file);
  }));
  setApplicationLayout(document.querySelector('[name="application-layout"]:checked')?.value || 'text');
}

function getFormProduct(status = state.status) {
  const existing = state.products.find(item => item.id === state.currentId);
  const title = ui('title').value.trim();
  const generatedId = title.toLowerCase().replace(/[\s_/]+/g, '-').replace(/[^a-z0-9\u4e00-\u9fff-]/g, '').slice(0, 60) || `product-${Date.now()}`;
  return {
    id: existing?.id || generatedId,
    title,
    model: ui('model').value.trim(),
    category: ui('category').value.trim() || '其他仪器',
    summary: ui('summary').value.trim(),
    image: ui('image-url').value.trim() || '/assets/images/product-hitachi-3.png',
    brand: ui('brand').value.trim() || 'HITACHI',
    tags: ui('tags').value.split(/[,，]/).map(item => item.trim()).filter(Boolean),
    highlights: splitRows(ui('highlights').value),
    specs: splitRows(ui('specs').value).map(item => ({ name: item.title, value: item.text })),
    applications: getApplications(),
    applicationLayout: document.querySelector('[name="application-layout"]:checked')?.value || 'text',
    contentMode: state.mode,
    layout: document.querySelector('[name="layout"]:checked').value,
    rawContent: ui('raw-content').value,
    sourceUrl: ui('source-url').value.trim(),
    status
  };
}

function setStatus(status) {
  state.status = status;
  const pill = ui('status-pill');
  pill.className = `status-pill ${status}`;
  pill.textContent = statusLabels[status];
}

function setMode(mode) {
  state.mode = mode;
  document.querySelectorAll('[data-mode]').forEach(button => button.classList.toggle('active', button.dataset.mode === mode));
  ui('preview-mode').textContent = modeLabels[mode];
  ui('raw-content').placeholder = mode === 'markdown' ? '粘贴 Markdown 内容，或上传 .md 文件。' : mode === 'html' ? '粘贴完整 HTML 代码，或上传 .html 文件。' : mode === 'url' ? '点击“读取并识别”后，网页内容会自动填入此处。' : '固定模块模式可不填写源内容。';
  renderPreview();
}

function renderCategoryFilter() {
  const container = ui('admin-category-filter');
  if (!container) return;
  const realCategories = CATEGORIES.slice(1).sort((a, b) => (state.categoryOrder[a] ?? 999999) - (state.categoryOrder[b] ?? 999999));
  const categories = ['全部', ...realCategories];
  container.innerHTML = categories.map(category => {
    const isAll = category === '全部';
    return `<button class="category-pill ${category === state.category ? 'active' : ''}" data-category="${escapeHtml(category)}" ${isAll ? '' : 'draggable="true" title="按住拖动可调整分类顺序"'}>${escapeHtml(category)}</button>`;
  }).join('');
  container.querySelectorAll('[data-category]').forEach(button => {
    button.addEventListener('click', () => {
      if (catDrag.suppressClick) { catDrag.suppressClick = false; return; }
      state.category = button.dataset.category;
      renderCategoryFilter();
      renderList();
    });
    if (button.dataset.category === '全部') return;
    button.addEventListener('dragstart', event => {
      catDrag.el = button;
      catDrag.didDrag = false;
      button.classList.add('dragging');
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', button.dataset.category);
    });
    button.addEventListener('dragend', () => {
      button.classList.remove('dragging');
      container.querySelectorAll('.category-pill').forEach(el => el.classList.remove('drag-over'));
      if (catDrag.el && catDrag.didDrag) saveCategoryOrder();
      catDrag.suppressClick = catDrag.didDrag;
      catDrag.el = null; catDrag.didDrag = false;
    });
    button.addEventListener('dragover', event => {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      if (!catDrag.el || button === catDrag.el || button.dataset.category === '全部') return;
      catDrag.didDrag = true;
      const rect = button.getBoundingClientRect();
      const after = (event.clientX - rect.left) / rect.width > 0.5;
      container.insertBefore(catDrag.el, after ? button.nextSibling : button);
    });
    button.addEventListener('dragenter', event => event.preventDefault());
    button.addEventListener('drop', event => event.preventDefault());
  });
}

async function saveCategoryOrder() {
  const container = ui('admin-category-filter');
  const categories = [...container.querySelectorAll('.category-pill[data-category]:not([data-category="全部"])')].map(el => el.dataset.category);
  const order = {};
  categories.forEach((category, index) => { order[category] = index + 1; });
  try {
    const response = await fetch('/api/products/category-order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ order })});
    if (!response.ok) throw new Error('分类顺序保存失败');
    state.categoryOrder = order;
    renderCategoryFilter();
    renderList();
    showToast('分类顺序已保存');
  } catch (error) {
    showToast(error.message || '分类顺序保存失败');
    renderCategoryFilter();
    renderList();
  }
}

function getVisibleProducts() {
  const keyword = state.keyword.toLowerCase();
  return state.products
    .filter(item => (state.category === '全部' || item.category === state.category) && `${item.title} ${item.model} ${item.category}`.toLowerCase().includes(keyword))
    .sort((a, b) => {
      const orderA = state.categoryOrder[a.category] ?? 999999;
      const orderB = state.categoryOrder[b.category] ?? 999999;
      if (orderA !== orderB) return orderA - orderB;
      return (a.sortOrder ?? 999999) - (b.sortOrder ?? 999999);
    });
}

function renderList() {
  const products = getVisibleProducts();
  ui('admin-list').innerHTML = products.map((item, index) => `<div class="admin-product ${item.id === state.currentId ? 'active' : ''}" draggable="true" data-id="${escapeHtml(item.id)}" data-index="${index}" title="按住拖动可排序"><img src="${escapeHtml(item.image)}" alt="" draggable="false"><span><strong>${escapeHtml(item.title)}</strong><small><i class="status-dot ${item.status}"></i>${statusLabels[item.status] || '草稿'} · ${escapeHtml(item.model)}</small></span><span class="drag-handle" aria-hidden="true">⋮⋮</span></div>`).join('') || '<p class="helper">没有匹配的产品</p>';
  bindListEvents();
}

function bindListEvents() {
  const list = ui('admin-list');
  list.querySelectorAll('.admin-product').forEach(item => {
    item.addEventListener('click', () => {
      if (drag.suppressClick) { drag.suppressClick = false; return; }
      selectProduct(item.dataset.id);
    });
    item.addEventListener('dragstart', event => {
      drag.el = item;
      drag.didDrag = false;
      item.classList.add('dragging');
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', item.dataset.id);
    });
    item.addEventListener('dragend', () => {
      item.classList.remove('dragging');
      list.querySelectorAll('.admin-product').forEach(el => el.classList.remove('drag-over'));
      if (drag.el && drag.didDrag) saveOrder();
      drag.suppressClick = drag.didDrag;
      drag.el = null; drag.didDrag = false;
    });
    item.addEventListener('dragover', event => {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      if (!drag.el || item === drag.el) return;
      drag.didDrag = true;
      const rect = item.getBoundingClientRect();
      const after = (event.clientY - rect.top) / rect.height > 0.5;
      list.insertBefore(drag.el, after ? item.nextSibling : item);
    });
    item.addEventListener('dragenter', event => event.preventDefault());
    item.addEventListener('drop', event => event.preventDefault());
  });
}

async function saveOrder() {
  const ids = [...ui('admin-list').querySelectorAll('.admin-product')].map(el => el.dataset.id);
  if (ids.length < 2) return;
  let base = 1;
  if (state.category !== '全部') {
    const categoryProducts = state.products.filter(p => p.category === state.category);
    const orders = categoryProducts.map(p => p.sortOrder ?? 999999);
    base = Math.min(...orders);
  }
  const items = ids.map((id, index) => ({ id, sortOrder: base + index }));
  try {
    const response = await fetch('/api/products/reorder', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items })});
    if (!response.ok) throw new Error('排序保存失败');
    items.forEach(({ id, sortOrder }) => { const product = state.products.find(p => p.id === id); if (product) product.sortOrder = sortOrder; });
    renderList();
    showToast('排序已保存');
  } catch (error) {
    showToast(error.message || '排序保存失败');
    renderList();
  }
}

function selectProduct(id) {
  const product = state.products.find(item => item.id === id);
  if (!product) return;
  state.currentId = id;
  ui('product-id').textContent = `产品 ID：${product.id}`;
  ui('title').value = product.title || '';
  ui('model').value = product.model || '';
  ui('category').value = product.category || '';
  ui('summary').value = product.summary || '';
  ui('brand').value = product.brand || 'HITACHI';
  ui('tags').value = (product.tags || []).join(', ');
  ui('highlights').value = (product.highlights || []).map(item => `${item.title} | ${item.text}`).join('\n');
  ui('specs').value = (product.specs || []).map(item => `${item.name} | ${item.value}`).join('\n');
  ui('raw-content').value = product.rawContent || '';
  ui('source-url').value = product.sourceUrl || '';
  ui('image-url').value = product.image || '';
  ui('image-preview').src = product.image || '/assets/images/product-hitachi-3.png';
  document.querySelector(`[name="layout"][value="${product.layout || 'standard'}"]`).checked = true;
  renderApplicationEditor(product.applications || []);
  setApplicationLayout(product.applicationLayout || 'text');
  setMode(product.contentMode || 'fixed');
  setStatus(product.status || 'draft');
  renderList();
  renderPreview();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function newProduct() {
  state.currentId = null;
  ui('product-form').reset();
  ui('product-id').textContent = '新产品（保存后生成 ID）';
  ui('image-url').value = '/assets/images/product-hitachi-3.png';
  ui('image-preview').src = '/assets/images/product-hitachi-3.png';
  ui('brand').value = 'HITACHI';
  renderApplicationEditor();
  setApplicationLayout('text');
  setMode('fixed'); setStatus('draft'); renderList(); renderPreview();
}

function renderPreview() {
  const title = ui('title').value.trim() || '产品标题';
  const category = ui('category').value.trim() || '产品分类';
  const summary = ui('summary').value.trim() || '产品摘要会显示在这里。';
  const image = ui('image-url').value.trim() || '/assets/images/product-hitachi-3.png';
  ui('preview-title').textContent = title;
  ui('preview-category').textContent = category;
  ui('preview-summary').textContent = summary;
  ui('preview-image').src = image;
  const specs = splitRows(ui('specs').value).slice(0, 3);
  ui('preview-specs').innerHTML = specs.map(item => `<div class="preview-spec"><span>${escapeHtml(item.title)}</span><strong>${escapeHtml(item.text)}</strong></div>`).join('');
  const applications = getApplications().slice(0, 2);
  const withImages = document.querySelector('[name="application-layout"]:checked')?.value === 'image';
  ui('preview-applications').innerHTML = applications.length ? `<div class="preview-app-title">应用案例</div>${applications.map(item => `<div class="preview-app ${withImages ? 'with-image' : ''}">${withImages && item.image ? `<img src="${escapeHtml(item.image)}" alt="">` : ''}<span><strong>${escapeHtml(item.title || '应用案例')}</strong><small>${escapeHtml(item.text)}</small></span></div>`).join('')}` : '';
}

async function saveProduct(status) {
  const product = getFormProduct(status);
  if (!product.title) { showToast('请先填写产品标题'); ui('title').focus(); return; }
  const buttonText = ui('save-message').textContent;
  ui('save-message').textContent = '正在保存…';
  try {
    const response = await fetch('/api/products', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(product) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || '保存失败');
    const index = state.products.findIndex(item => item.id === result.id);
    if (index >= 0) state.products[index] = result; else state.products.unshift(result);
    state.currentId = result.id; setStatus(result.status); renderList();
    ui('product-id').textContent = `产品 ID：${result.id}`;
    ui('save-message').textContent = `保存成功 · ${new Date().toLocaleTimeString('zh-CN')}`;
    showToast(result.status === 'published' ? '产品已发布到前台' : result.status === 'offline' ? '产品已下架' : '草稿已保存');
  } catch (error) {
    ui('save-message').textContent = buttonText;
    showToast(error.message);
    if (/登录/.test(error.message)) showLogin();
  }
}

function recognizeHtml(html, sourceUrl = '') {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const text = node => node?.textContent?.replace(/\s+/g, ' ').trim() || '';
  const title = text(doc.querySelector('h1')) || text(doc.querySelector('title'));
  const summary = doc.querySelector('meta[name="description"]')?.content || text(doc.querySelector('main p, article p, p'));
  const imageCandidates = [...doc.querySelectorAll('main img, article img, [class*="product"] img, img')]
    .map(node => node.getAttribute('src') || node.getAttribute('data-src') || '')
    .filter(src => src && !/logo|icon|sprite|avatar|qr|defaultog/i.test(src));
  let image = imageCandidates.find(src => /\/media\/|product|upload|resource/i.test(src)) || imageCandidates[0] || '';
  if (image && sourceUrl) { try { image = new URL(image, sourceUrl).href; } catch {} }
  const specs = [...doc.querySelectorAll('table tr')].map(row => [...row.querySelectorAll('th,td')].map(text)).filter(row => row.length >= 2).slice(0, 30);
  const headings = [...doc.querySelectorAll('h2,h3,h4')];
  const sectionNodes = heading => {
    const level = Number(heading.tagName.slice(1));
    const nodes = [];
    for (let node = heading.nextElementSibling; node; node = node.nextElementSibling) {
      if (/^H[1-6]$/.test(node.tagName) && Number(node.tagName.slice(1)) <= level) break;
      nodes.push(node);
    }
    return nodes;
  };
  const advantageHeading = headings.find(heading => /核心优势|产品优势|主要特点|产品特点|特性/.test(text(heading)));
  const advantageNodes = advantageHeading ? sectionNodes(advantageHeading) : [];
  let highlights = advantageNodes.filter(node => /^H[3-6]$/.test(node.tagName)).map(heading => ({ title: text(heading), text: text(heading.nextElementSibling) })).filter(item => item.title).slice(0, 8);
  if (!highlights.length && advantageHeading) highlights = advantageNodes.flatMap(node => [...node.querySelectorAll?.('li') || []]).map(item => ({ title: text(item).split(/[：:]/)[0], text: text(item) })).slice(0, 8);
  if (!highlights.length) highlights = headings.filter(heading => !/参数|规格|应用|案例|目录|联系/.test(text(heading))).slice(0, 6).map(heading => ({ title: text(heading), text: text(heading.nextElementSibling) })).filter(item => item.title && item.title !== title);
  const applicationHeading = headings.find(heading => /应用案例|应用领域|应用场景|典型应用|客户案例/.test(text(heading)));
  const applications = [];
  if (applicationHeading) {
    const nodes = sectionNodes(applicationHeading);
    let current = null;
    nodes.forEach(node => {
      if (/^H[3-6]$/.test(node.tagName)) {
        current = { title: text(node), text: '', image: '' };
        applications.push(current);
      } else {
        if (!current && text(node)) { current = { title: text(applicationHeading), text: '', image: '' }; applications.push(current); }
        if (current && !current.text && /^(P|LI|DIV)$/.test(node.tagName)) current.text = text(node);
        const src = node.matches?.('img') ? node.getAttribute('src') : node.querySelector?.('img')?.getAttribute('src');
        if (current && src && !current.image) { try { current.image = new URL(src, sourceUrl).href; } catch { current.image = src; } }
      }
    });
  }
  return { title, summary, image, specs, highlights, applications: applications.slice(0, 12) };
}

function recognizeMarkdown(markdown) {
  const lines = markdown.split(/\r?\n/);
  const title = (lines.find(line => /^#\s+/.test(line)) || '').replace(/^#\s+/, '').trim();
  const summary = lines.find(line => line.trim() && !/^#|^[-*]|^\|/.test(line.trim()))?.trim() || '';
  const image = markdown.match(/!\[[^\]]*\]\(([^)]+)\)/)?.[1] || '';
  const section = pattern => {
    const start = lines.findIndex(line => /^##\s+/.test(line) && pattern.test(line.replace(/^##\s+/, '').trim()));
    if (start < 0) return [];
    const endOffset = lines.slice(start + 1).findIndex(line => /^##\s+/.test(line));
    return lines.slice(start + 1, endOffset < 0 ? lines.length : start + 1 + endOffset);
  };
  const advantageLines = section(/核心优势|产品优势|主要特点|产品特点|特性/);
  let highlights = advantageLines.filter(line => /^###\s+/.test(line)).map((line, index, source) => {
    const lineIndex = advantageLines.indexOf(line);
    const nextText = advantageLines.slice(lineIndex + 1).find(item => item.trim() && !/^#/.test(item));
    return { title: line.replace(/^###\s+/, '').trim(), text: nextText?.trim() || '' };
  }).slice(0, 8);
  if (!highlights.length) highlights = advantageLines.filter(line => /^[-*]\s+/.test(line)).map(line => { const value = line.replace(/^[-*]\s+/, '').trim(); const parts = value.split(/[：:|｜]/); return { title: parts.shift(), text: parts.join(' ').trim() }; }).slice(0, 8);
  const specs = lines.filter(line => /^\|.+\|$/.test(line.trim()) && !/^\|\s*[-:]+/.test(line.trim())).map(line => line.split('|').map(item => item.trim()).filter(Boolean)).filter(row => row.length >= 2).slice(1, 31);
  const applicationLines = section(/应用案例|应用领域|应用场景|典型应用|客户案例/);
  const applications = [];
  applicationLines.forEach((line, index) => {
    if (/^###\s+/.test(line)) {
      const nextLines = applicationLines.slice(index + 1);
      const description = nextLines.find(item => item.trim() && !/^#|^!\[/.test(item.trim()))?.trim() || '';
      const appImage = nextLines.find(item => /^!\[/.test(item.trim()))?.match(/!\[[^\]]*\]\(([^)]+)\)/)?.[1] || '';
      applications.push({ title: line.replace(/^###\s+/, '').trim(), text: description, image: appImage });
    }
  });
  if (!applications.length) applicationLines.filter(line => /^[-*]\s+/.test(line)).forEach(line => { const value = line.replace(/^[-*]\s+/, '').trim(); const parts = value.split(/[：:|｜]/); applications.push({ title: parts.shift(), text: parts.join(' ').trim(), image: '' }); });
  return { title, summary, image, highlights, specs, applications: applications.slice(0, 12) };
}

function applyRecognized(result) {
  if (result.title) ui('title').value = result.title;
  if (result.summary) ui('summary').value = result.summary;
  if (result.image) { ui('image-url').value = result.image; ui('image-preview').src = result.image; }
  if (result.highlights?.length) ui('highlights').value = result.highlights.map(item => `${item.title} | ${item.text}`).join('\n');
  if (result.specs?.length) ui('specs').value = result.specs.map(row => `${row[0]} | ${row.slice(1).join(' / ')}`).join('\n');
  if (result.applications?.length) {
    renderApplicationEditor(result.applications);
    setApplicationLayout(result.applications.some(item => item.image) ? 'image' : 'text');
  }
  renderPreview();
}

function recognizeCurrent() {
  const content = ui('raw-content').value.trim();
  if (!content) { showToast('请先粘贴或上传内容'); return; }
  const looksHtml = /<(!doctype|html|body|main|article|h1|table)\b/i.test(content);
  if (looksHtml) applyRecognized(recognizeHtml(content, ui('source-url').value));
  else applyRecognized(recognizeMarkdown(content));
  setMode('fixed');
  showToast('内容已识别到固定模块，可继续修改');
}

async function importUrl() {
  const url = ui('source-url').value.trim();
  if (!url) { showToast('请先粘贴产品网页 URL'); return; }
  const button = ui('import-url'); button.disabled = true; button.textContent = '正在读取…';
  try {
    const response = await fetch('/api/import-url', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ url }) });
    const result = await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.error || `网页读取失败（HTTP ${response.status}）`);
    if (!result?.content) throw new Error('目标网页未返回可识别内容');
    const sourceMode = result.contentType.includes('html') ? 'html' : 'markdown';
    ui('raw-content').value = result.content;
    applyRecognized(sourceMode === 'html' ? recognizeHtml(result.content, result.finalUrl) : recognizeMarkdown(result.content));
    setMode('fixed');
    showToast('网页内容已识别到固定模块');
  } catch (error) {
    const message = /fetch failed|failed to fetch/i.test(error.message || '')
      ? '无法连接网页读取服务，请检查服务器网络后重试'
      : (error.message || '网页读取失败');
    showToast(message);
  }
  finally { button.disabled = false; button.textContent = '读取并识别'; }
}

async function deleteProduct() {
  if (!state.currentId) { newProduct(); return; }
  const product = state.products.find(item => item.id === state.currentId);
  if (!confirm(`确认删除“${product.title}”？删除后无法恢复。`)) return;
  const response = await fetch(`/api/products/${encodeURIComponent(state.currentId)}`, { method: 'DELETE' });
  const result = await response.json();
  if (!response.ok) { showToast(result.error || '删除失败'); return; }
  state.products = state.products.filter(item => item.id !== state.currentId);
  state.currentId = null; renderList(); state.products[0] ? selectProduct(state.products[0].id) : newProduct(); showToast('产品已删除');
}

async function loadProducts() {
  const [productsResponse, orderResponse] = await Promise.all([
    fetch('/api/products?all=1'),
    fetch('/api/products/category-order')
  ]);
  if (!productsResponse.ok) throw new Error('未登录');
  state.products = await productsResponse.json();
  state.categoryOrder = orderResponse.ok ? (await orderResponse.json()) : {};
  const needsInit = state.products.some(item => typeof item.sortOrder !== 'number');
  state.products.forEach((item, index) => { if (typeof item.sortOrder !== 'number') item.sortOrder = index + 1; });
  renderCategoryFilter();
  renderList();
  if (needsInit) await saveOrder();
  state.products.length ? selectProduct(state.products[0].id) : newProduct();
}

function showLogin() { ui('login-overlay').classList.remove('hidden'); ui('password').focus(); }
function hideLogin() { ui('login-overlay').classList.add('hidden'); }

async function decodeContentFile(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const head = new TextDecoder('latin1').decode(bytes.slice(0, 4096));
  const declared = head.match(/charset\s*=\s*["']?([^\s;"'/>]+)/i)?.[1]?.toLowerCase() || '';
  if (/gbk|gb2312|gb18030/.test(declared)) return new TextDecoder('gb18030').decode(bytes);
  if (/big5/.test(declared)) return new TextDecoder('big5').decode(bytes);
  if (/utf-16|unicode/.test(declared) || (bytes[0] === 0xff && bytes[1] === 0xfe)) return new TextDecoder('utf-16le').decode(bytes);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { return new TextDecoder('gb18030').decode(bytes); }
}

const crmStatusLabels = { new: '待跟进', contacted: '已联系', qualified: '意向客户', closed: '已完成' };

function setAdminView(view) {
  const isCRM = view === 'crm';
  ui('product-view').classList.toggle('hidden', isCRM);
  ui('crm-view').classList.toggle('hidden', !isCRM);
  document.querySelectorAll('[data-admin-view]').forEach(button => button.classList.toggle('active', button.dataset.adminView === view));
  window.scrollTo({ top: 0, behavior: 'auto' });
  requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'auto' }));
  if (isCRM) loadInquiries();
}

function formatCrmDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('zh-CN', { hour12: false });
}

function renderCrm() {
  const keyword = crmState.keyword.toLowerCase();
  const visible = crmState.inquiries.filter(item => {
    const matchesText = `${item.name} ${item.phone} ${item.company} ${item.product} ${item.message}`.toLowerCase().includes(keyword);
    return matchesText && (crmState.filter === 'all' || (item.status || 'new') === crmState.filter);
  });
  ui('crm-list').innerHTML = visible.map(item => `<tr data-crm-id="${escapeHtml(item.id)}" class="${item.id === crmState.currentId ? 'active' : ''}" tabindex="0"><td><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.company || '未填写单位')}</small></td><td>${escapeHtml(item.phone)}</td><td>${escapeHtml(item.product || '未指定')}</td><td>${escapeHtml(formatCrmDate(item.createdAt))}</td><td><span class="crm-status ${escapeHtml(item.status || 'new')}">${crmStatusLabels[item.status || 'new']}</span></td></tr>`).join('') || '<tr><td colspan="5"><div class="empty-state">暂无匹配的咨询记录</div></td></tr>';
  ui('crm-stat-total').textContent = crmState.inquiries.length;
  ui('crm-stat-new').textContent = crmState.inquiries.filter(item => !item.status || item.status === 'new').length;
  ui('crm-stat-active').textContent = crmState.inquiries.filter(item => ['contacted', 'qualified'].includes(item.status)).length;
  ui('crm-stat-closed').textContent = crmState.inquiries.filter(item => item.status === 'closed').length;
  ui('crm-unread-badge').textContent = ui('crm-stat-new').textContent;
  ui('crm-list').querySelectorAll('[data-crm-id]').forEach(row => {
    row.addEventListener('click', () => selectInquiry(row.dataset.crmId));
    row.addEventListener('keydown', event => { if (event.key === 'Enter') selectInquiry(row.dataset.crmId); });
  });
}

function selectInquiry(id) {
  const item = crmState.inquiries.find(inquiry => inquiry.id === id);
  if (!item) return;
  crmState.currentId = id;
  renderCrm();
  ui('crm-detail').innerHTML = `<div class="crm-detail-head"><div><span class="crm-status ${escapeHtml(item.status || 'new')}">${crmStatusLabels[item.status || 'new']}</span><h2>${escapeHtml(item.name)}</h2></div><a class="btn btn--primary btn--small" href="tel:${escapeHtml(item.phone).replace(/[^0-9+]/g, '')}">拨打电话</a></div><dl class="crm-info"><div><dt>联系电话</dt><dd>${escapeHtml(item.phone)}</dd></div><div><dt>单位 / 公司</dt><dd>${escapeHtml(item.company || '未填写')}</dd></div><div><dt>咨询产品</dt><dd>${escapeHtml(item.product || '未指定')}</dd></div><div><dt>提交时间</dt><dd>${escapeHtml(formatCrmDate(item.createdAt))}</dd></div></dl><div class="crm-message"><span>客户留言</span><p>${escapeHtml(item.message || '未填写留言')}</p></div><div class="admin-field"><label for="crm-status-select">跟进状态</label><select id="crm-status-select"><option value="new">待跟进</option><option value="contacted">已联系</option><option value="qualified">意向客户</option><option value="closed">已完成</option></select></div><div class="admin-field"><label for="crm-notes">内部跟进备注</label><textarea id="crm-notes" placeholder="记录沟通结果、下次跟进时间等">${escapeHtml(item.notes || '')}</textarea></div><div class="crm-detail-actions"><button class="btn btn--danger btn--small" type="button" id="crm-delete">删除记录</button><button class="btn btn--dark btn--small" type="button" id="crm-save">保存跟进</button></div>`;
  ui('crm-status-select').value = item.status || 'new';
  ui('crm-save').addEventListener('click', saveInquiry);
  ui('crm-delete').addEventListener('click', deleteInquiry);
}

async function loadInquiries(silent = false) {
  try {
    const response = await fetch('/api/inquiries');
    if (!response.ok) throw new Error('咨询数据加载失败');
    crmState.inquiries = await response.json();
    renderCrm();
    if (!silent && crmState.currentId) selectInquiry(crmState.currentId);
  } catch (error) { if (!silent) showToast(error.message); }
}

async function saveInquiry() {
  if (!crmState.currentId) return;
  const response = await fetch(`/api/inquiries/${encodeURIComponent(crmState.currentId)}`, { method: 'PATCH', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ status: ui('crm-status-select').value, notes: ui('crm-notes').value }) });
  const result = await response.json();
  if (!response.ok) { showToast(result.error || '保存失败'); return; }
  const index = crmState.inquiries.findIndex(item => item.id === result.id);
  crmState.inquiries[index] = result; renderCrm(); selectInquiry(result.id); showToast('跟进信息已保存');
}

async function deleteInquiry() {
  const item = crmState.inquiries.find(inquiry => inquiry.id === crmState.currentId);
  if (!item || !confirm(`确认删除“${item.name}”的咨询记录？`)) return;
  const response = await fetch(`/api/inquiries/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
  if (!response.ok) { showToast('删除失败'); return; }
  crmState.inquiries = crmState.inquiries.filter(inquiry => inquiry.id !== item.id);
  crmState.currentId = null; renderCrm(); ui('crm-detail').innerHTML = '<div class="empty-state">选择一条咨询记录查看详情</div>'; showToast('咨询记录已删除');
}

async function initializeAdmin() {
  hideLogin();
  await Promise.all([loadProducts(), loadInquiries(true)]);
}

ui('login-form').addEventListener('submit', async event => {
  event.preventDefault();
  const response = await fetch('/api/admin/login', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ password: ui('password').value }) });
  const result = await response.json();
  if (!response.ok) { ui('login-message').textContent = result.error; return; }
  ui('password').value = ''; ui('login-message').textContent = ''; await initializeAdmin();
});

ui('logout-button').addEventListener('click', async () => { await fetch('/api/admin/logout', { method: 'POST' }); showLogin(); });
ui('new-product').addEventListener('click', newProduct);
ui('admin-search').addEventListener('input', event => { state.keyword = event.target.value.trim(); renderList(); });
document.querySelectorAll('#product-form input, #product-form textarea, #product-form select').forEach(input => input.addEventListener('input', renderPreview));
document.querySelectorAll('[data-mode]').forEach(button => button.addEventListener('click', () => setMode(button.dataset.mode)));
document.querySelectorAll('[data-admin-view]').forEach(button => button.addEventListener('click', () => setAdminView(button.dataset.adminView)));
document.querySelectorAll('[name="application-layout"]').forEach(radio => radio.addEventListener('change', event => setApplicationLayout(event.target.value)));
ui('add-application').addEventListener('click', () => renderApplicationEditor([...getApplications(), { title: '', text: '', image: '' }]));
ui('image-url').addEventListener('change', () => ui('image-preview').src = ui('image-url').value || '/assets/images/product-hitachi-3.png');
ui('image-file').addEventListener('change', event => {
  const file = event.target.files[0]; if (!file) return;
  if (file.size > 6 * 1024 * 1024) { showToast('图片不能超过 6MB'); return; }
  const reader = new FileReader(); reader.onload = () => { ui('image-url').value = reader.result; ui('image-preview').src = reader.result; renderPreview(); }; reader.readAsDataURL(file);
});
ui('remove-image').addEventListener('click', () => { ui('image-url').value = ''; ui('image-preview').src = '/assets/images/product-hitachi-3.png'; renderPreview(); });
ui('content-file').addEventListener('change', async event => {
  const file = event.target.files[0]; if (!file) return;
  if (file.size > 5 * 1024 * 1024) { showToast('内容文件不能超过 5MB'); return; }
  try { ui('raw-content').value = await decodeContentFile(file); recognizeCurrent(); }
  catch { showToast('文件解码失败，请检查文件编码'); }
});
ui('recognize-content').addEventListener('click', recognizeCurrent);
ui('clear-content').addEventListener('click', () => { ui('raw-content').value = ''; setMode('fixed'); });
ui('import-url').addEventListener('click', importUrl);
ui('save-draft').addEventListener('click', () => saveProduct('draft'));
ui('publish-product').addEventListener('click', () => saveProduct('published'));
ui('set-offline').addEventListener('click', () => saveProduct('offline'));
ui('delete-product').addEventListener('click', deleteProduct);
ui('crm-search').addEventListener('input', event => { crmState.keyword = event.target.value.trim(); renderCrm(); });
ui('crm-filter').addEventListener('change', event => { crmState.filter = event.target.value; renderCrm(); });
ui('crm-refresh').addEventListener('click', () => loadInquiries());

renderApplicationEditor();
fetch('/api/admin/session').then(response => response.json()).then(result => result.authenticated ? initializeAdmin() : showLogin()).catch(showLogin);
