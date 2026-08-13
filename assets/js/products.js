const state = { products: [], category: new URLSearchParams(location.search).get('category') || '全部产品', keyword: '', categoryOrder: {} };

function sortByCategoryOrder(a, b) {
  const orderA = state.categoryOrder[a.category] ?? 999999;
  const orderB = state.categoryOrder[b.category] ?? 999999;
  if (orderA !== orderB) return orderA - orderB;
  return (a.sortOrder ?? 999999) - (b.sortOrder ?? 999999);
}

function renderFilters() {
  const fromProducts = new Set(state.products.map(item => item.category));
  const all = [...new Set([...(window.TENDA_CATEGORIES || []), ...fromProducts])];
  all.sort((a, b) => (state.categoryOrder[a] ?? 999999) - (state.categoryOrder[b] ?? 999999));
  const categories = ['全部产品', ...all];
  document.querySelector('#filters').innerHTML = categories.map(category => `<button class="filter-btn ${category === state.category ? 'active' : ''}" data-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`).join('');
  document.querySelectorAll('[data-category]').forEach(button => button.addEventListener('click', () => {
    state.category = button.dataset.category;
    // 把筛选状态写进地址栏：返回/刷新/分享时能恢复当前分类
    const url = new URL(location.href);
    if (state.category === '全部产品') url.searchParams.delete('category');
    else url.searchParams.set('category', state.category);
    history.replaceState(null, '', url.pathname + url.search);
    renderFilters();
    renderProducts();
  }));
}

function renderProducts() {
  const keyword = state.keyword.toLowerCase();
  const filtered = state.products.filter(item => {
    const matchCategory = state.category === '全部产品' || item.category === state.category;
    const matchKeyword = !keyword || `${item.title} ${item.model} ${item.category}`.toLowerCase().includes(keyword);
    return matchCategory && matchKeyword;
  });
  document.querySelector('#product-grid').innerHTML = filtered.map(window.productCard).join('') || '<div class="empty-state">没有找到符合条件的产品</div>';
  document.querySelector('#result-count').textContent = `共 ${filtered.length} 款产品`;
}

document.querySelector('#product-search').addEventListener('input', event => {
  state.keyword = event.target.value.trim();
  renderProducts();
});

Promise.all([
  loadProducts(),
  fetch('/api/products/category-order', { cache: 'no-store' })
    .then(r => r.ok ? r.json() : {})
    .catch(() => ({}))
])
  .then(([products, categoryOrder]) => {
    state.categoryOrder = categoryOrder || {};
    state.products = products.sort(sortByCategoryOrder);
    if (state.category !== '全部产品' && !products.some(item => item.category === state.category)) state.category = '全部产品';
    renderFilters();
    renderProducts();
  })
  .catch(() => document.querySelector('#product-grid').innerHTML = '<div class="empty-state">产品数据暂时无法加载</div>');
