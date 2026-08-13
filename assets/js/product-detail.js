function markdownToHtml(markdown) {
  const escaped = escapeHtml(markdown);
  return escaped
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g, '<img alt="$1" src="$2">')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>')
    .replace(/\n{2,}/g, '</p><p>')
    .replace(/\n/g, '<br>');
}

// 从来源页（产品中心）提取分类，返回/面包屑能回到原筛选状态
let backHref = '/products';
try {
  const refUrl = new URL(document.referrer);
  if (refUrl.pathname.replace(/\/+$/, '') === '/products') {
    const cat = refUrl.searchParams.get('category');
    if (cat) backHref = refUrl.pathname + '?category=' + encodeURIComponent(cat);
  }
} catch (e) { /* referrer 为空或非法时保持默认 */ }

function renderProduct(product) {
  document.title = `${product.title} - 恒睿达`;
  document.querySelector('#detail-root').innerHTML = `
    <div class="breadcrumb"><a href="/">首页</a>　›　<a href="${escapeHtml(backHref)}">产品中心</a>　›　${escapeHtml(product.title)}</div>
    <section class="detail-hero">
      <div class="detail-media"><img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.title)}"></div>
      <div class="detail-copy">
        <span class="eyebrow">${escapeHtml(product.category)}</span>
        <h1>${escapeHtml(product.title)}</h1>
        <div class="product-kicker">型号：${escapeHtml(product.model)}</div>
        <p class="summary">${escapeHtml(product.summary)}</p>
        <div class="tag-list">${(product.tags || []).map(tag => `<span class="tag">${escapeHtml(tag)}</span>`).join('')}</div>
        <div class="detail-actions"><a class="btn btn--dark" href="/contact?product=${encodeURIComponent(product.title)}">立即询价</a><a class="btn" href="/contact">联系我们</a></div>
      </div>
    </section>
    ${product.layout === 'raw' ? renderRawContent(product) : ''}
    ${renderFixedContent(product)}
    ${product.layout !== 'raw' ? renderRawContent(product) : ''}
    <section class="detail-section"><div class="cta"><div><h2>准备好提升您的研究精度了吗？</h2><p>恒睿达技术团队可为您提供选型、演示、安装与应用支持。</p></div><a class="btn btn--primary" href="/contact?product=${encodeURIComponent(product.title)}">申请在线演示</a></div></section>`;
}

function renderFixedContent(product) {
  const highlights = (product.highlights || []).length ? `<div class="highlight-grid">${product.highlights.map((item, index) => `<article class="highlight-card"><div class="number">0${index + 1}</div><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.text)}</p></article>`).join('')}</div>` : '';
  const specs = (product.specs || []).length ? `<div class="spec-wrap"><table class="spec-table"><tbody>${product.specs.map(row => `<tr><th>${escapeHtml(row.name)}</th><td>${escapeHtml(row.value)}</td></tr>`).join('')}</tbody></table></div>` : '';
  const applications = (product.applications || []).length ? `<div class="application-grid ${product.applicationLayout === 'image' ? 'application-grid--image' : 'application-grid--text'}">${product.applications.map(item => `<article class="application-case-card">${product.applicationLayout === 'image' && item.image ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title || '应用案例')}">` : ''}<div><h3>${escapeHtml(item.title || '应用案例')}</h3><p>${escapeHtml(item.text)}</p></div></article>`).join('')}</div>` : '';
  if (!highlights && !specs && !applications) return '';
  if (product.layout === 'split') {
    return `<section class="detail-section"><div class="detail-module-split">${highlights ? `<div><h2>核心技术与优势</h2>${highlights}</div>` : ''}${specs ? `<div><h2>主要规格参数</h2>${specs}</div>` : ''}</div></section>${applications ? `<section class="detail-section"><h2>应用案例</h2>${applications}</section>` : ''}`;
  }
  return `${highlights ? `<section class="detail-section"><h2>核心技术与优势</h2>${highlights}</section>` : ''}${specs ? `<section class="detail-section"><h2>主要规格参数</h2>${specs}</section>` : ''}${applications ? `<section class="detail-section"><h2>应用案例</h2>${applications}</section>` : ''}`;
}

function renderRawContent(product) {
  if (product.contentMode === 'fixed') return '';
  if (!product.rawContent) return '';
  if (product.contentMode === 'markdown') {
    return `<section class="detail-section"><h2>产品详细内容</h2><div class="raw-content markdown-content"><p>${markdownToHtml(product.rawContent)}</p></div></section>`;
  }
  const content = product.rawContent.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/on\w+\s*=\s*["'][^"']*["']/gi, '');
  const srcdoc = content.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  return `<section class="detail-section"><h2>产品详细内容</h2><div class="raw-content"><iframe class="raw-frame" sandbox="allow-forms allow-popups" srcdoc="${srcdoc}" title="${escapeHtml(product.title)}详细内容"></iframe></div></section>`;
}

const id = new URLSearchParams(location.search).get('id');
if (!id) {
  document.querySelector('#detail-root').innerHTML = '<div class="empty-state">未指定产品，请返回产品中心选择产品。</div>';
} else {
  loadProduct(id)
    .then(product => product ? renderProduct(product) : Promise.reject())
    .catch(() => document.querySelector('#detail-root').innerHTML = '<div class="empty-state">该产品不存在或已被删除。<br><a class="btn btn--primary" href="/products">返回产品中心</a></div>');
}
