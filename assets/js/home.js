Promise.all([
  loadProducts(),
  fetch('/api/products/category-order', { cache: 'no-store' })
    .then(r => r.ok ? r.json() : {})
    .catch(() => ({}))
])
  .then(([products, categoryOrder]) => {
    const order = categoryOrder || {};
    const sorted = products.sort((a, b) => {
      const orderA = order[a.category] ?? 999999;
      const orderB = order[b.category] ?? 999999;
      if (orderA !== orderB) return orderA - orderB;
      return (a.sortOrder ?? 999999) - (b.sortOrder ?? 999999);
    });
    const grid = document.querySelector('#home-products');
    grid.innerHTML = sorted.slice(0, 4).map(window.productCard).join('') || '<div class="empty-state">暂无已上架产品</div>';
  })
  .catch(() => {
    document.querySelector('#home-products').innerHTML = '<div class="empty-state">产品数据暂时无法加载</div>';
  });
