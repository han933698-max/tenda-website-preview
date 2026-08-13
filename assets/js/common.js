(() => {
  const config = window.TENDA_SITE_CONFIG || {};
  const safe = value => String(value || '').replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
  const page = document.body.dataset.page || '';
  const nav = [
    ['home', '/', '首页'],
    ['products', '/products', '产品中心'],
    ['services', '/services', '仪器服务'],
    ['cases', '/cases', '成功案例'],
    ['about', '/about', '关于我们'],
    ['contact', '/contact', '联系我们']
  ];

  const header = `
    <header class="site-header">
      <div class="container header-inner">
        <a class="brand" href="/" aria-label="恒睿达首页">
          <span class="brand-mark"><img src="/assets/images/tenda-logo.png" alt="" aria-hidden="true"></span><span class="brand-name">恒睿达</span>
        </a>
        <nav class="main-nav" id="main-nav" aria-label="主导航">
          ${nav.map(([key, href, label]) => `<a class="${page === key ? 'active' : ''}" href="${href}">${label}</a>`).join('')}
        </nav>
        <div class="header-right">
          <div class="header-company">
            <strong class="header-company-name">成都恒睿达科学仪器有限公司</strong>
            <span class="header-company-sub">原厂授权 · 西南代理</span>
          </div>
          <span class="header-phone"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6A19.79 19.79 0 012.12 4.27 2 2 0 014.11 2h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z"/></svg>${safe(config.phone || '18682656690')}</span>
          <a class="btn btn--primary btn--small" href="/contact">立即询价</a>
        </div>
        <button class="menu-toggle" aria-label="打开导航" aria-controls="main-nav" aria-expanded="false"><span></span><span></span><span></span></button>
      </div>
    </header>`;

  const footer = `
    <footer class="site-footer">
      <div class="container footer-main">
        <div class="footer-brand">
          <a class="brand" href="/"><span class="brand-mark"><img src="/assets/images/tenda-logo.png" alt="" aria-hidden="true"></span><span class="brand-name">恒睿达</span></a>
          <p>连接先进仪器与科研价值，扎根西南，做您身边可靠的仪器技术伙伴。</p>
        </div>
        <div class="footer-col"><h4>产品系列</h4><a href="/products?category=电子显微镜及其配件">电子显微镜及其配件</a><a href="/products?category=光谱类">光谱类</a><a href="/products?category=色谱质谱类">色谱质谱类</a><a href="/products">全部产品</a></div>
        <div class="footer-col"><h4>支持与服务</h4><a href="/contact">安装调试</a><a href="/contact">应用培训</a><a href="/services">仪器服务</a></div>
        <div class="footer-col"><h4>联系我们</h4><a href="tel:${safe(config.phone || '18682656690').replace(/[^0-9+]/g, '')}">${safe(config.phone || '18682656690')}</a><a href="mailto:${safe(config.email || '642697718@qq.com')}">${safe(config.email || '642697718@qq.com')}</a></div>
      </div>
      <div class="container footer-bottom"><span>© 2026 恒睿达 Hengruida Tech. All rights reserved.</span><span>${safe(config.icp || '蜀ICP备XXXXXXXX号')}</span></div>
    </footer>`;

  document.querySelector('[data-site-header]')?.insertAdjacentHTML('afterbegin', header);
  document.querySelector('[data-site-footer]')?.insertAdjacentHTML('afterbegin', footer);
  document.body.insertAdjacentHTML('beforeend', '<div class="toast" role="status" aria-live="polite"></div>');

  const toggle = document.querySelector('.menu-toggle');
  toggle?.addEventListener('click', () => {
    const open = document.body.classList.toggle('menu-open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  document.querySelectorAll('.main-nav a').forEach(link => link.addEventListener('click', () => document.body.classList.remove('menu-open')));

  window.showToast = message => {
    const toast = document.querySelector('.toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(window.__toastTimer);
    window.__toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  };

  window.escapeHtml = value => String(value || '').replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
  function renderBrandBadge(product) {
    const brand = product.brand || 'HITACHI';
    return `<span class="product-badge">${escapeHtml(brand)} <span class="brand-dot"></span></span>`;
  }
  window.productCard = product => `
    <article class="product-card">
      <a class="product-image" href="/product?id=${encodeURIComponent(product.id)}">
        <img src="${escapeHtml(product.image || '/assets/images/product-hitachi-3.png')}" alt="${escapeHtml(product.title)}" loading="lazy">
        ${renderBrandBadge(product)}
      </a>
      <div class="product-body">
        <div class="product-kicker">${escapeHtml(product.model || product.category)}</div>
        <h3><a href="/product?id=${encodeURIComponent(product.id)}">${escapeHtml(product.title)}</a></h3>
        ${product.summary ? `<p>${escapeHtml(product.summary)}</p>` : ''}
        <div class="card-actions"><a class="btn btn--primary btn--small" href="/product?id=${encodeURIComponent(product.id)}">了解详情</a><a class="btn btn--small" href="/contact?product=${encodeURIComponent(product.title)}">立即询价</a></div>
      </div>
    </article>`;

  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    }
  }), { threshold: .12 });
  document.querySelectorAll('.reveal').forEach(element => observer.observe(element));

  const slides = [...document.querySelectorAll('[data-hero-slide]')];
  const dots = [...document.querySelectorAll('[data-hero-dot]')];
  if (slides.length > 1) {
    let current = 0;
    let timer;
    const showSlide = index => {
      current = (index + slides.length) % slides.length;
      slides.forEach((slide, i) => slide.classList.toggle('active', i === current));
      dots.forEach((dot, i) => dot.classList.toggle('active', i === current));
    };
    const autoplay = () => { clearInterval(timer); timer = setInterval(() => showSlide(current + 1), 5500); };
    dots.forEach((dot, index) => dot.addEventListener('click', () => { showSlide(index); autoplay(); }));
    document.querySelector('[data-hero]')?.addEventListener('mouseenter', () => clearInterval(timer));
    document.querySelector('[data-hero]')?.addEventListener('mouseleave', autoplay);
    autoplay();
  }
})();
